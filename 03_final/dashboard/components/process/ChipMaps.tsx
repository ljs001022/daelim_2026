import LotLink from "@/components/lot/LotLink";
import Panel from "@/components/Panel";
import { PROCESSES } from "@/lib/processes";
import type { ChipMap, ProcessDetail } from "@/lib/queries";
import { CHIP, CHIPS, type JudgedChip, PATTERNS, patternOf } from "@/lib/sim/eds";
import { isAbnormal } from "@/lib/status";

type ChipMapsProps = { process: ProcessDetail; maps: Map<string, ChipMap>; className?: string };

const LEGEND = [
  { code: 0, name: "양품" },
  { code: CHIP.REPAIRED, name: "살린 칩" },
  { code: CHIP.BAD, name: "불량" },
  { code: CHIP.OVERKILL, name: "과검(버림)" },
  { code: CHIP.ESCAPED, name: "미검(놓침)" },
];

// 웨이퍼 지도. 로트가 한 줄이고, 웨이퍼마다 불량 칩의 자리와 모양, 먼저 의심할 앞 공정을 보여 준다
export default function ChipMaps({ process, maps, className }: ChipMapsProps) {
  const results = process.parameters.filter((p) => p.kind === "RESULT");
  const rows = [...process.runs]
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    .flatMap((run) => {
      const cells = run.readings.filter((r) => results.some((p) => p.id === r.parameterId));
      const wafers = [...new Set(cells.flatMap((r) => r.waferNo ?? []))].sort((a, b) => a - b);
      return wafers.length > 0 ? [{ run, cells, wafers }] : [];
    });

  return (
    <Panel
      title="웨이퍼 지도"
      note={
        <span className="flex gap-x-2.5">
          {LEGEND.map(({ code, name }) => (
            <span key={code} className="flex items-center gap-1">
              <svg viewBox="0 0 1 1" className="size-3" aria-hidden>
                <ChipShape x={0} y={0} code={code} />
              </svg>
              {name}
            </span>
          ))}
        </span>
      }
      className={className}
    >
      {rows.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted">아직 판정한 웨이퍼가 없어요.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map(({ run, cells, wafers }) => (
            <li key={run.id} className="grid grid-cols-[4.5rem_repeat(5,minmax(0,1fr))] gap-x-2 px-3 py-1">
              <p className="text-xs">
                <strong>
                  <LotLink lotNo={run.lotNo} />
                </strong>
                <span className="mt-1 block break-keep text-[11px] leading-tight text-muted">수율, 불량 모양, 먼저 의심할 공정</span>
              </p>
              {wafers.map((no) => {
                const map = maps.get(`${run.lotNo}-${no}`);
                const values = results.flatMap((p) => {
                  const cell = cells.find((r) => r.parameterId === p.id && r.waferNo === no);
                  return cell ? [{ p, value: cell.value, bad: isAbnormal(p, cell) }] : [];
                });
                return <WaferCard key={no} no={no} chips={map?.chips ?? []} clues={map?.clues ?? {}} values={values} />;
              })}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

type WaferCardProps = {
  no: number;
  chips: JudgedChip[];
  clues: ChipMap["clues"];
  values: { p: ProcessDetail["parameters"][number]; value: number; bad: boolean }[];
};

function WaferCard({ no, chips, clues, values }: WaferCardProps) {
  const pattern = PATTERNS[patternOf(chips)];
  const suspect = PROCESSES.find((p) => p.slug === pattern.process);
  const clue = clues[pattern.clue];
  const yields = values.find((v) => v.p.code === "eds_yield");
  const wrong = values.filter((v) => v.bad && v.p.code !== "eds_yield");

  return (
    <div className="flex min-w-0 flex-col items-center gap-0.5 text-center text-[11px] leading-tight">
      <svg viewBox="-0.6 -0.6 11.2 11.2" className="w-full max-w-16" role="img" aria-label={`${no}번 웨이퍼 지도. 양품이 아닌 칩 ${chips.length}개, ${pattern.name}`}>
        <circle cx={5} cy={5} r={5.5} className="fill-background stroke-line" strokeWidth={0.15} />
        {CHIPS.map(({ x, y }) => (
          <ChipShape key={`${x},${y}`} x={x} y={y} code={chips.find((c) => c.x === x && c.y === y)?.code ?? 0} />
        ))}
      </svg>
      <p className="tabular-nums">
        <span className="text-muted">{no}번</span>{" "}
        <strong className={yields?.bad ? "text-warn" : "text-accent"}>{yields?.value ?? "-"}%</strong>
      </p>
      {wrong.length > 0 ? (
        wrong.map(({ p, value }) => (
          <strong key={p.id} className="text-warn">
            ⚠ {p.name} {value}
            {p.unit}
          </strong>
        ))
      ) : (
        <p className="break-keep" title={`불량이 모인 모양으로 보아 먼저 의심할 공정: ${suspect?.order}. ${suspect?.name}`}>
          {pattern.name}
          <span className="block text-muted">
            공정 {suspect?.order} {clue ? `${clue.name} ${clue.value}${clue.unit}` : suspect?.name}
          </span>
        </p>
      )}
    </div>
  );
}

// 색만으로 구분하지 않도록 모양도 다르게 그린다
function ChipShape({ x, y, code }: { x: number; y: number; code: number }) {
  const box = { x: x + 0.07, y: y + 0.07, width: 0.86, height: 0.86 };
  if (code === CHIP.BAD) return <rect {...box} className="fill-warn" />;
  if (code === CHIP.OVERKILL) return <rect {...box} x={x + 0.16} y={y + 0.16} width={0.68} height={0.68} fill="none" strokeWidth={0.18} className="stroke-warn" />;
  if (code === CHIP.ESCAPED) {
    return (
      <>
        <rect {...box} className="fill-foreground" />
        <path d={`M${x + 0.22} ${y + 0.22} l0.56 0.56 M${x + 0.78} ${y + 0.22} l-0.56 0.56`} strokeWidth={0.16} className="stroke-background" />
      </>
    );
  }
  return (
    <>
      <rect {...box} className="fill-accent/35" />
      {code === CHIP.REPAIRED && <circle cx={x + 0.5} cy={y + 0.5} r={0.24} className="fill-foreground" />}
    </>
  );
}
