import LotLink from "@/components/lot/LotLink";
import Panel from "@/components/Panel";
import type { ProcessDetail } from "@/lib/queries";
import { MAX_REWORK, WAFERS_PER_LOT } from "@/lib/sim/steps";
import { isAbnormal, rangeText } from "@/lib/status";

const WAFERS = Array.from({ length: WAFERS_PER_LOT }, (_, i) => i + 1);

// 검사 한 번이 한 줄. 재작업한 로트는 시도마다 줄이 생겨서 다시 한 뒤 나아졌는지 견줄 수 있다
export default function PhotoTable({ process, className }: { process: ProcessDetail; className?: string }) {
  const results = process.parameters.filter((p) => p.kind === "RESULT");
  const rows = [...process.runs]
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    .flatMap((run) => {
      const cells = run.readings.filter((r) => results.some((p) => p.id === r.parameterId));
      return cells.length > 0 ? [{ run, cells }] : [];
    });

  return (
    <Panel title="무늬 검사 결과" note="최근 검사부터 · 숫자 1~5는 웨이퍼 번호" className={className}>
      {rows.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted">아직 무늬를 검사한 웨이퍼가 없어요.</p>
      ) : (
        <table className="w-full whitespace-nowrap text-center text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              <th rowSpan={2} className="px-3 text-left">
                로트
              </th>
              <th rowSpan={2} className="px-2">
                시도
              </th>
              <th rowSpan={2} className="border-l border-line px-2">
                결과
              </th>
              {results.map((p) => (
                <th key={p.id} colSpan={WAFERS.length} className="border-l border-line px-2 pt-1">
                  <span className="text-foreground">{p.name}</span>{" "}
                  <span className="font-normal">{rangeText(p, p.unit)}</span>
                </th>
              ))}
            </tr>
            <tr>
              {results.flatMap((p) =>
                WAFERS.map((n) => (
                  <th key={`${p.id}-${n}`} className={`font-normal ${n === 1 ? "border-l border-line" : ""}`}>
                    {n}
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ run, cells }) => {
              const bad = cells.some((c) => results.some((p) => p.id === c.parameterId && isAbnormal(p, c)));
              return (
                <tr key={run.id} className="border-t border-line">
                  <th className="px-3 py-1.5 text-left">
                    <LotLink lotNo={run.lotNo} />
                  </th>
                  <td>{run.attempt + 1}차</td>
                  <td className={`border-l border-line px-2 font-bold ${bad ? "text-warn" : "text-accent"}`}>
                    {!bad ? "양품" : run.attempt < MAX_REWORK ? "재작업" : "폐기"}
                  </td>
                  {results.flatMap((p) =>
                    WAFERS.map((n) => {
                      const cell = cells.find((c) => c.parameterId === p.id && c.waferNo === n);
                      const abnormal = cell && isAbnormal(p, cell);
                      return (
                        <td
                          key={`${p.id}-${n}`}
                          className={`px-1.5 ${n === 1 ? "border-l border-line" : ""} ${abnormal ? "bg-warn font-bold text-background" : ""}`}
                        >
                          {cell ? cell.value.toFixed(0) : "-"}
                        </td>
                      );
                    }),
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
