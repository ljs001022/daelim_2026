import LotLink from "@/components/lot/LotLink";
import Panel from "@/components/Panel";
import type { ProcessDetail } from "@/lib/queries";
import { RECIPE_NAMES } from "@/lib/sim/steps";
import { isAbnormal, rangeText } from "@/lib/status";

const WAFERS = [
  { no: 1, place: "입구" },
  { no: 2, place: "" },
  { no: 3, place: "중앙" },
  { no: 4, place: "" },
  { no: 5, place: "출구" },
];

// 로트가 한 줄. 건식과 습식은 목표 두께가 달라서 줄마다 정상 범위를 적는다
export default function OxideTable({ process, className }: { process: ProcessDetail; className?: string }) {
  const uniform = process.parameters.find((p) => p.code === "ox_uniformity");
  const rows = [...process.runs]
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    .flatMap((run) => {
      const spec = process.parameters.find((p) => p.code === "ox_thickness" && p.recipe === run.recipe);
      const cells = run.readings.filter((r) => r.parameterId === spec?.id);
      if (!spec || cells.length === 0) return [];
      return [{ run, spec, cells, spread: run.readings.find((r) => r.parameterId === uniform?.id) }];
    });

  return (
    <Panel title="산화막 두께" note="최근 로트부터 · 확산로 입구에서 출구 순서" className={className}>
      {rows.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted">아직 두께를 잰 웨이퍼가 없어요.</p>
      ) : (
        <table className="w-full whitespace-nowrap text-center text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              <th className="px-3 py-1.5 text-left">로트</th>
              <th className="px-2">방식</th>
              <th className="px-2">정상 범위</th>
              {WAFERS.map((w) => (
                <th key={w.no} className="px-2">
                  {w.no} {w.place && <span className="font-normal">({w.place})</span>}
                </th>
              ))}
              <th className="border-l border-line px-2">균일도 {uniform && rangeText(uniform, uniform.unit)}</th>
              <th className="border-l border-line px-3">결과</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ run, spec, cells, spread }) => {
              const uneven = spread !== undefined && uniform !== undefined && isAbnormal(uniform, spread);
              const bad = uneven || cells.some((c) => isAbnormal(spec, c));
              return (
                <tr key={run.id} className="border-t border-line">
                  <th className="px-3 py-1.5 text-left">
                    <LotLink lotNo={run.lotNo} />
                  </th>
                  <td>{run.recipe && RECIPE_NAMES[run.recipe]}</td>
                  <td className="text-muted">{rangeText(spec, spec.unit)}</td>
                  {WAFERS.map((w) => {
                    const cell = cells.find((c) => c.waferNo === w.no);
                    const abnormal = cell && isAbnormal(spec, cell);
                    return (
                      <td key={w.no} className={abnormal ? "bg-warn font-bold text-background" : ""}>
                        {cell?.value.toFixed(1) ?? "-"}
                      </td>
                    );
                  })}
                  <td className={`border-l border-line ${uneven ? "bg-warn font-bold text-background" : ""}`}>
                    {spread ? `${spread.value.toFixed(2)}%` : "-"}
                  </td>
                  <td className={`border-l border-line px-3 font-bold ${bad ? "text-warn" : "text-accent"}`}>
                    {bad ? "불량" : "양품"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
