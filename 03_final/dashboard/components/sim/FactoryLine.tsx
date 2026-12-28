import Link from "next/link";
import { lotHref } from "@/components/lot/LotLink";
import EquipmentActions from "@/components/sim/EquipmentActions";
import Machine from "@/components/sim/Machine";
import type { ProcessDetail, SimulationDetail } from "@/lib/queries";
import { PROCESSES } from "@/lib/processes";
import { outcome, phaseAt, RECIPE_NAMES, type Step, STEPS, totalMinutes } from "@/lib/sim/steps";

type FactoryLineProps = { processes: ProcessDetail[]; sim: SimulationDetail };
type Lot = SimulationDetail["lots"][number];

// 로트 상자의 자리를 계산하려고 크기를 정해 둔다 (px). 설비 한 줄의 높이는 창 높이에 맞춘다
const HEAD = 24;
const COLUMN = "6.5rem"; // 단계 한 칸의 최소 폭
const ROW = "clamp(160px, 23vh, 226px)";
const EXIT = 84;
const BOX = 36;
const VISIBLE_WAITING = 4; // 더 많으면 겹쳐 두고 숫자로 보여 준다
const RECENT_GONE = 6; // 막 끝난 로트는 사라지는 움직임을 위해 잠시 남긴다

// 생산 라인. 설비가 돌아가고, 로트 상자가 컨베이어를 타고 다음 설비로 옮겨 간다.
// 공정을 여러 개 넘기면 한 줄로 이어서, 다음 공정으로 넘어가는 모습까지 보여 준다
export default function FactoryLine({ processes, sim }: FactoryLineProps) {
  const columns = STEPS.flatMap((step, index) => {
    const process = processes.find((p) => p.slug === step.process);
    if (!process) return [];
    return [{ step, index, process, machines: process.equipment.filter((e) => e.step === step.name) }];
  });
  if (columns.length === 0) return null;

  const rows = Math.max(1, ...columns.map((c) => c.machines.length));
  const lots = new Map(sim.lots.map((l) => [l.lotNo, l]));
  const moving = sim.lots.some((l) => l.status !== "DONE");
  const paused = !sim.running;
  const joined = processes.length > 1;
  const top = joined ? HEAD * 2 : HEAD; // 이어 붙인 라인은 공정 이름을 한 줄 더 쓴다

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
      className={`shrink-0 overflow-x-auto overflow-y-hidden rounded border border-line bg-panel text-xs motion-reduce:[&_*]:animate-none ${paused ? "[&_*]:[animation-play-state:paused]" : ""}`}
    >
      <div
        className="relative grid"
        style={{
          gridTemplateColumns: `repeat(${columns.length}, minmax(${COLUMN}, 1fr)) ${EXIT}px`,
          minWidth: `calc(${columns.length} * ${COLUMN} + ${EXIT}px)`,
          gridTemplateRows: joined ? `${HEAD}px 1fr` : undefined,
          height: `calc(${top}px + ${rows} * ${ROW})`,
        }}
      >
        {joined &&
          processes.map((p, i) => (
            <strong
              key={p.id}
              className={`flex items-center border-b border-line px-2 text-sm ${i > 0 ? "border-l" : ""}`}
              style={{ gridColumn: `span ${columns.filter((c) => c.process === p).length}` }}
            >
              {p.order}. {p.name}
            </strong>
          ))}
        {joined && <span className="border-b border-l border-line" />}
        {columns.map(({ step, index, process, machines }, c) => {
          const waiting = sim.lots.filter((l) => l.status === "WAITING" && l.step === index);
          // 검사에서 불량이 나와 다음 단계로 가지 못한 로트
          const scrapped = step.inspect
            ? sim.lots.filter((l) => l.status === "DONE" && l.defect !== null && l.step === index)
            : [];
          const first = c === 0 || columns[c - 1].process !== process;
          return (
            <div key={`${process.slug}-${step.name}`} className={first && c > 0 ? "border-l border-line" : ""}>
              <p className="flex items-center justify-between gap-2 px-2 text-muted" style={{ height: HEAD }}>
                <span className="whitespace-nowrap">
                  {step.name}
                  {scrapped.length === 0 && " ▸"}
                </span>
                {scrapped.length > 0 && (
                  <strong
                    className="ml-auto whitespace-nowrap text-warn"
                    title={`폐기되어 다음 단계로 가지 않음: ${scrapped.map((l) => l.lotNo).join(", ")}`}
                  >
                    폐기 {scrapped.length}
                  </strong>
                )}
                {waiting.length > 0 && (
                  <span className="truncate" title={waiting.map((l) => l.lotNo).join(", ")}>
                    대기 {waiting.length}
                  </span>
                )}
              </p>
              {Array.from({ length: rows }, (_, row) => (
                <div key={row} className="relative flex flex-col" style={{ height: ROW }}>
                  {machines[row] && (
                    <Station equipment={machines[row]} process={process} step={step} lots={lots} />
                  )}
                  {(machines[row] || row === 0) && <Belt moving={moving} />}
                </div>
              ))}
            </div>
          );
        })}
        <div className="flex flex-col justify-center gap-1 border-l border-line px-2">
          <p className="text-muted">{!joined && next ? `${next.name}로 ▸` : "완료"}</p>
          <p className="font-bold text-accent">양품 {results.filter((r) => r === "GOOD").length}</p>
          <p className={`font-bold ${results.includes("BAD") ? "text-warn" : "text-muted"}`}>
            불량 {results.filter((r) => r === "BAD").length}
          </p>
        </div>

        {placeLots(columns, sim.lots, top).map(({ lot, left, top, gone }) => (
          <LotBox key={lot.lotNo} lot={lot} left={left} top={top} gone={gone} />
        ))}
      </div>
    </section>
  );
}

type Column = {
  process: ProcessDetail;
  step: Step;
  index: number;
  machines: ProcessDetail["equipment"];
};

// 로트마다 지금 있어야 할 자리. 자리가 바뀌면 CSS transition이 그 사이를 움직인다
function placeLots(columns: Column[], lots: Lot[], head: number) {
  const at = (column: number, px: number) =>
    `calc((100% - ${EXIT}px) * ${(column / columns.length).toFixed(4)} + ${px}px)`;
  const beltTop = (row: number, drop = 0) => `calc(${row + 1} * ${ROW} + ${head - BOX - 9 + drop}px)`;
  const firstIndex = columns[0].index;
  const lastIndex = columns.at(-1)!.index;

  const arrived = lots.filter((l) => l.step >= firstIndex);
  const isGone = (l: Lot) => l.status === "DONE" || l.step > lastIndex;
  const recentlyGone = new Set(
    arrived
      .filter(isGone)
      .sort((a, b) => b.step - a.step || b.id - a.id)
      .slice(0, RECENT_GONE),
  );

  return arrived.flatMap((lot) => {
    if (isGone(lot)) {
      if (!recentlyGone.has(lot)) return [];
      const column = columns.findIndex((c) => c.index === lot.step);
      // 폐기는 검사한 자리에서 아래로 떨어지고, 통과한 로트는 오른쪽 끝으로 나간다
      if (lot.status === "DONE" && lot.defect !== null && column !== -1) {
        return [{ lot, left: at(column + 0.58, -BOX / 2), top: beltTop(0, 30), gone: true }];
      }
      return [{ lot, left: at(columns.length, EXIT / 2 - BOX / 2), top: beltTop(0), gone: true }];
    }

    const column = columns.findIndex((c) => c.index === lot.step);
    if (column === -1) return [];
    if (lot.status === "WAITING") {
      const queue = lots.filter((l) => l.status === "WAITING" && l.step === lot.step);
      const order = Math.min(queue.indexOf(lot), VISIBLE_WAITING - 1);
      return [{ lot, left: at(column, 2 + (VISIBLE_WAITING - 1 - order) * 9), top: beltTop(0), gone: false }];
    }

    const { machines } = columns[column];
    const row = machines.findIndex((e) => e.runs.some((r) => r.lotNo === lot.lotNo && r.endedAt === null));
    const batch = machines[row]?.runs.filter((r) => r.endedAt === null).map((r) => r.lotNo) ?? [lot.lotNo];
    const offset = (batch.indexOf(lot.lotNo) - (batch.length - 1) / 2) * (BOX - 4);
    return [
      { lot, left: at(column + 0.58, offset - BOX / 2), top: beltTop(Math.max(0, row)), gone: false },
    ];
  });
}

function LotBox({ lot, left, top, gone }: { lot: Lot; left: string; top: string; gone: boolean }) {
  const bad = lot.defect !== null;
  return (
    <Link
      href={lotHref(lot.lotNo)}
      aria-hidden={gone}
      tabIndex={gone ? -1 : undefined}
      aria-label={`${lot.lotNo} 추적`}
      title={`${lot.lotNo} · ${RECIPE_NAMES[lot.recipe]}${bad ? ` · ${lot.defect}` : ""}`}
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
