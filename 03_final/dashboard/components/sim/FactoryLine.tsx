import Link from "next/link";
import { lotHref } from "@/components/lot/LotLink";
import EquipmentActions from "@/components/sim/EquipmentActions";
import Machine from "@/components/sim/Machine";
import type { ProcessDetail, SimulationDetail } from "@/lib/queries";
import { PROCESSES } from "@/lib/processes";
import { outcome, phaseAt, RECIPE_NAMES, reworking, type Step, STEPS, totalMinutes } from "@/lib/sim/steps";

type FactoryLineProps = { processes: ProcessDetail[]; sim: SimulationDetail };
type Lot = SimulationDetail["lots"][number];

// 로트 상자의 자리를 계산하려고 크기를 정해 둔다 (px). 설비 한 줄의 높이는 창 높이에 맞춘다
const HEAD = 24;
const COLUMN = "6.25rem"; // 단계 한 칸의 최소 폭
const COLUMNS_PER_BAND = 8; // 단계가 이보다 많아지면 다음 공정부터 아랫줄에 놓는다
const TALL = "clamp(160px, 23vh, 226px)";
const SHORT = "clamp(128px, 15.5vh, 190px)"; // 줄이 둘 이상일 때
const EXIT = 84;
const BOX = 36;
const VISIBLE_WAITING = 4; // 더 많으면 겹쳐 두고 숫자로 보여 준다
const RECENT_GONE = 6; // 막 끝난 로트는 사라지는 움직임을 위해 잠시 남긴다

type Column = {
  process: ProcessDetail;
  step: Step;
  index: number;
  machines: ProcessDetail["equipment"];
};
type Band = {
  processes: ProcessDetail[];
  columns: Column[];
  rows: number; // 설비가 가장 많은 단계의 대수
  rowsAbove: number; // 윗줄들의 설비 줄 수. 세로 자리를 계산할 때 쓴다
};

// 공정을 순서대로 줄에 나눠 담는다. 한 공정이 두 줄로 갈라지지는 않는다
function toBands(processes: ProcessDetail[]) {
  const bands: Band[] = [];
  for (const process of processes) {
    const columns = STEPS.flatMap((step, index) =>
      step.process === process.slug
        ? [{ process, step, index, machines: process.equipment.filter((e) => e.step === step.name) }]
        : [],
    );
    if (columns.length === 0) continue;
    const last = bands.at(-1);
    if (last && last.columns.length + columns.length <= COLUMNS_PER_BAND) {
      last.processes.push(process);
      last.columns.push(...columns);
    } else {
      bands.push({ processes: [process], columns, rows: 1, rowsAbove: 0 });
    }
  }
  let above = 0;
  for (const band of bands) {
    band.rows = Math.max(1, ...band.columns.map((c) => c.machines.length));
    band.rowsAbove = above;
    above += band.rows;
  }
  return bands;
}

// 생산 라인. 설비가 돌아가고, 로트 상자가 컨베이어를 타고 다음 설비로 옮겨 간다.
// 공정을 여러 개 넘기면 이어서 보여 준다. 한 줄에 다 들어가지 않으면 아랫줄로 이어진다
export default function FactoryLine({ processes, sim }: FactoryLineProps) {
  const bands = toBands(processes);
  if (bands.length === 0) return null;

  const joined = processes.length > 1;
  const head = joined ? HEAD * 2 : HEAD; // 이어 붙인 라인은 공정 이름을 한 줄 더 쓴다
  const rowHeight = bands.length > 1 ? SHORT : TALL;
  const lots = new Map(sim.lots.map((l) => [l.lotNo, l]));
  const moving = sim.lots.some((l) => l.status !== "DONE");
  const widest = Math.max(...bands.map((b) => b.columns.length));

  // 공정 하나만 볼 때는 그 공정의 결과를, 이어서 볼 때는 최종 결과를 센다
  const results = sim.lots.map((l) => {
    if (!joined) return outcome(l, processes[0].slug);
    if (l.status !== "DONE") return null;
    return l.defect === null ? "GOOD" : "BAD";
  });
  const next = PROCESSES.find((p) => p.ready && p.order === processes.at(-1)!.order + 1);

  return (
    <section
      aria-label={`${processes.map((p) => p.name).join(", ")} 라인`}
      className={`shrink-0 overflow-x-auto overflow-y-hidden rounded border border-line bg-panel text-xs motion-reduce:[&_*]:animate-none ${sim.running ? "" : "[&_*]:[animation-play-state:paused]"}`}
    >
      <div className="relative" style={{ minWidth: `calc(${widest} * ${COLUMN} + ${EXIT}px)` }}>
        {bands.map((band, b) => (
          <div
            key={band.processes[0].id}
            className="grid"
            style={{
              gridTemplateColumns: `repeat(${band.columns.length}, minmax(${COLUMN}, 1fr)) ${EXIT}px`,
              gridTemplateRows: joined ? `${HEAD}px 1fr` : undefined,
              height: `calc(${head}px + ${band.rows} * ${rowHeight})`,
            }}
          >
            {joined &&
              band.processes.map((p, i) => (
                <strong
                  key={p.id}
                  className={`flex items-center border-b border-line px-2 text-sm ${b > 0 ? "border-t" : ""} ${i > 0 ? "border-l" : ""}`}
                  style={{ gridColumn: `span ${band.columns.filter((c) => c.process === p).length}` }}
                >
                  {p.order}. {p.name}
                </strong>
              ))}
            {joined && <span className={`border-b border-l border-line ${b > 0 ? "border-t" : ""}`} />}
            {band.columns.map((column, c) => (
              <StepColumn
                key={`${column.process.slug}-${column.step.name}`}
                column={column}
                divided={c > 0 && band.columns[c - 1].process !== column.process}
                rows={band.rows}
                rowHeight={rowHeight}
                lots={lots}
                moving={moving}
              />
            ))}
            {b < bands.length - 1 ? (
              <p className="flex items-center border-l border-line px-2 text-muted">
                {bands[b + 1].processes[0].name}로 ▾
              </p>
            ) : (
              <div className="flex flex-col justify-center gap-1 border-l border-line px-2">
                <p className="text-muted">{!joined && next ? `${next.name}로 ▸` : "완료"}</p>
                <p className="font-bold text-accent">양품 {results.filter((r) => r === "GOOD").length}</p>
                <p className={`font-bold ${results.includes("BAD") ? "text-warn" : "text-muted"}`}>
                  불량 {results.filter((r) => r === "BAD").length}
                </p>
              </div>
            )}
          </div>
        ))}

        {placeLots(bands, sim.lots, head, rowHeight).map(({ lot, left, top, gone }) => (
          <LotBox key={lot.lotNo} lot={lot} left={left} top={top} gone={gone} />
        ))}
      </div>
    </section>
  );
}

type StepColumnProps = {
  column: Column;
  divided: boolean; // 앞 칸과 다른 공정이면 선을 긋는다
  rows: number;
  rowHeight: string;
  lots: Map<string, Lot>;
  moving: boolean;
};

// 단계 하나: 위에 이름과 대기·재작업·폐기 수, 아래에 설비
function StepColumn({ column, divided, rows, rowHeight, lots, moving }: StepColumnProps) {
  const { process, step, index, machines } = column;
  const all = [...lots.values()];
  const waiting = all.filter((l) => l.status === "WAITING" && l.step === index);
  // 검사에서 불량이 나와 다음 단계로 가지 못한 로트
  const scrapped = step.inspect ? all.filter((l) => l.status === "DONE" && l.defect !== null && l.step === index) : [];
  const reworked = step.reworkTo ? all.filter((l) => l.rework > 0) : [];
  const names = (list: Lot[]) => list.map((l) => l.lotNo).join(", ");

  return (
    <div className={divided ? "border-l border-line" : ""}>
      <p className="flex items-center justify-between gap-2 px-2 text-muted" style={{ height: HEAD }}>
        <span className="whitespace-nowrap">
          {step.name}
          {scrapped.length === 0 && reworked.length === 0 && " ▸"}
        </span>
        <span className="flex min-w-0 gap-2 whitespace-nowrap">
          {reworked.length > 0 && (
            <strong className="text-foreground" title={`감광액을 벗기고 다시 한 로트: ${names(reworked)}`}>
              재작업 {reworked.length}
            </strong>
          )}
          {scrapped.length > 0 && (
            <strong className="text-warn" title={`폐기되어 다음 단계로 가지 않음: ${names(scrapped)}`}>
              폐기 {scrapped.length}
            </strong>
          )}
          {waiting.length > 0 && (
            <span className="truncate" title={names(waiting)}>
              대기 {waiting.length}
            </span>
          )}
        </span>
      </p>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="relative flex flex-col" style={{ height: rowHeight }}>
          {machines[row] && <Station equipment={machines[row]} process={process} step={step} lots={lots} />}
          {(machines[row] || row === 0) && <Belt moving={moving} />}
        </div>
      ))}
    </div>
  );
}

// 로트마다 지금 있어야 할 자리. 자리가 바뀌면 CSS transition이 그 사이를 움직인다
function placeLots(bands: Band[], lots: Lot[], head: number, rowHeight: string) {
  const at = (band: Band, column: number, px: number) =>
    `calc((100% - ${EXIT}px) * ${(column / band.columns.length).toFixed(4)} + ${px}px)`;
  const beltTop = (band: Band, row: number, drop = 0) =>
    `calc(${band.rowsAbove + row + 1} * ${rowHeight} + ${(bands.indexOf(band) + 1) * head - BOX - 9 + drop}px)`;
  const firstIndex = bands[0].columns[0].index;
  const end = bands.at(-1)!;
  const lastIndex = end.columns.at(-1)!.index;
  const locate = (step: number) => {
    const band = bands.find((b) => b.columns.some((c) => c.index === step));
    return band && { band, column: band.columns.findIndex((c) => c.index === step) };
  };

  const arrived = lots.filter((l) => l.step >= firstIndex);
  const isGone = (l: Lot) => l.status === "DONE" || l.step > lastIndex;
  const recentlyGone = new Set(
    arrived
      .filter(isGone)
      .sort((a, b) => b.step - a.step || b.id - a.id)
      .slice(0, RECENT_GONE),
  );

  return arrived.flatMap((lot) => {
    const spot = locate(lot.step);
    if (isGone(lot)) {
      if (!recentlyGone.has(lot)) return [];
      // 폐기는 검사한 자리에서 아래로 떨어지고, 통과한 로트는 오른쪽 끝으로 나간다
      if (lot.status === "DONE" && lot.defect !== null && spot) {
        return [{ lot, left: at(spot.band, spot.column + 0.58, -BOX / 2), top: beltTop(spot.band, 0, 30), gone: true }];
      }
      return [{ lot, left: at(end, end.columns.length, EXIT / 2 - BOX / 2), top: beltTop(end, 0), gone: true }];
    }

    if (!spot) return [];
    const { band, column } = spot;
    if (lot.status === "WAITING") {
      const queue = lots.filter((l) => l.status === "WAITING" && l.step === lot.step);
      const order = Math.min(queue.indexOf(lot), VISIBLE_WAITING - 1);
      return [{ lot, left: at(band, column, 2 + (VISIBLE_WAITING - 1 - order) * 9), top: beltTop(band, 0), gone: false }];
    }

    const { machines } = band.columns[column];
    const row = machines.findIndex((e) => e.runs.some((r) => r.lotNo === lot.lotNo && r.endedAt === null));
    const batch = machines[row]?.runs.filter((r) => r.endedAt === null).map((r) => r.lotNo) ?? [lot.lotNo];
    const offset = (batch.indexOf(lot.lotNo) - (batch.length - 1) / 2) * (BOX - 4);
    return [
      { lot, left: at(band, column + 0.58, offset - BOX / 2), top: beltTop(band, Math.max(0, row)), gone: false },
    ];
  });
}

function LotBox({ lot, left, top, gone }: { lot: Lot; left: string; top: string; gone: boolean }) {
  const bad = lot.defect !== null;
  const again = reworking(lot);
  return (
    <Link
      href={lotHref(lot.lotNo)}
      aria-hidden={gone}
      tabIndex={gone ? -1 : undefined}
      aria-label={`${lot.lotNo} 추적`}
      title={`${lot.lotNo} · ${RECIPE_NAMES[lot.recipe]}${bad ? ` · ${lot.defect}` : ""}${again ? ` · 재작업 ${lot.rework}` : ""}`}
      className={`absolute animate-arrive motion-reduce:transition-none ${gone ? "pointer-events-none" : ""}`}
      style={{
        left,
        top,
        width: BOX,
        height: BOX,
        opacity: gone ? 0 : 1,
        transition: "left 1.4s ease-in-out, top 1.4s ease-in-out, opacity 0.5s 1.2s",
      }}
    >
      <svg viewBox="0 0 36 36" className="h-full w-full">
        <path d="M13 6 V2 H23 V6" fill="none" strokeWidth={2} className="stroke-muted" />
        <rect x={2} y={6} width={32} height={28} rx={3} className={bad ? "fill-warn" : "fill-steel"} />
        <rect x={5} y={9} width={26} height={9} rx={1} className="fill-background/70" />
        {[9, 13.5, 18, 22.5, 27].map((x) => (
          <line key={x} x1={x} x2={x} y1={10} y2={17} className="stroke-foreground/80" />
        ))}
        <text x={18} y={30} textAnchor="middle" className="fill-background text-[10px] font-bold">
          {lot.lotNo.replace("LOT-", "")}
        </text>
        {/* 재작업한 횟수 */}
        {again && (
          <>
            <circle cx={30} cy={7} r={6} className="fill-warn" />
            <text x={30} y={10} textAnchor="middle" className="fill-background text-[8px] font-bold">
              ↺{lot.rework}
            </text>
          </>
        )}
      </svg>
    </Link>
  );
}

function Belt({ moving }: { moving: boolean }) {
  return (
    <div className="absolute inset-x-0 bottom-0.5 h-2 overflow-hidden bg-line">
      <div
        className={`h-full w-[calc(100%+16px)] bg-[repeating-linear-gradient(90deg,var(--color-background)_0_3px,transparent_3px_16px)] ${moving ? "animate-belt" : ""}`}
      />
    </div>
  );
}

type StationProps = {
  equipment: ProcessDetail["equipment"][number];
  process: ProcessDetail;
  step: Step;
  lots: Map<string, Lot>;
};

// 설비 한 대: 이름과 버튼, 지금 하는 일, 움직이는 그림
function Station({ equipment, process, step, lots }: StationProps) {
  const runs = equipment.runs.filter((r) => r.endedAt === null);
  const run = runs[0];
  const lot = run && lots.get(run.lotNo);
  const recipe = lot?.recipe ?? "DRY";
  const phase = phaseAt(step, recipe, run?.doneMinutes ?? 0);
  const total = run ? Math.min(1, run.doneMinutes / totalMinutes(step, recipe)) : 0;
  const inPhase = run ? Math.min(1, (run.doneMinutes - phase.from) / phase.minutes) : 0;
  const defect = runs.map((r) => lots.get(r.lotNo)?.defect).find(Boolean);

  // 가장 최근에 잰 값
  const readings = run?.readings ?? [];
  const latest = readings.at(-1);
  const unit = process.parameters.find((p) => p.id === latest?.parameterId)?.unit;
  const positions = [...new Set(readings.flatMap((r) => r.position ?? []))];
  const temps = positions.map((position) => ({
    position,
    value: readings.findLast((r) => r.position === position)!.value,
  }));

  const state =
    equipment.status === "REPAIR"
      ? "수리 중 · 멈춤"
      : run
        ? [
            `${phase.name} ${Math.round(total * 100)}%`,
            step.heat && RECIPE_NAMES[recipe],
            latest && positions.length === 0 && `${latest.value}${unit}`,
          ]
            .filter(Boolean)
            .join(" · ")
        : "비어 있음";

  return (
    <div
      className={`mx-1 flex min-h-0 flex-1 flex-col rounded border px-1.5 pt-0.5 ${
        { NORMAL: "border-line", FAULT: "border-warn bg-warn/15", REPAIR: "border-dashed border-muted" }[
          equipment.status
        ]
      }`}
      style={{ marginBottom: BOX + 12 }}
    >
      <p className="flex h-6 shrink-0 items-center justify-between gap-1">
        <strong className="truncate" title={equipment.name}>
          {equipment.status === "FAULT" && "⚠ "}
          {equipment.name}
        </strong>
        <EquipmentActions equipment={equipment} process={process.slug} compact />
      </p>
      <p className="flex shrink-0 justify-between gap-1 tabular-nums">
        <span className={`truncate ${run ? "" : "text-muted"}`}>
          <span className="sr-only">{runs.map((r) => r.lotNo).join(", ")} </span>
          {state}
        </span>
        {defect && <span className="shrink-0 font-bold text-warn">{defect}</span>}
      </p>
      <div
        className={`min-h-0 flex-1 py-1 ${equipment.status === "REPAIR" ? "[&_*]:[animation-play-state:paused]" : ""}`}
      >
        {/* 새 로트가 들어오면 그림을 처음 상태에서 다시 시작한다 */}
        <Machine
          key={run?.id ?? "empty"}
          id={equipment.id}
          step={step.name}
          active={run !== undefined}
          progress={step.heat ? inPhase : total}
          status={equipment.status}
          phase={phase.kind}
          recipe={run ? recipe : null}
          lotCount={runs.length}
          temps={temps}
        />
      </div>
    </div>
  );
}
