import LotLink from "@/components/lot/LotLink";
import Panel from "@/components/Panel";
import type { ProcessDetail } from "@/lib/queries";
import { RECIPE_NAMES, WAFERS_PER_LOT } from "@/lib/sim/steps";
import { isAbnormal, rangeText } from "@/lib/status";

const WAFERS = Array.from({ length: WAFERS_PER_LOT }, (_, i) => i + 1);
const RESULTS = [
  { code: "oxide_left", name: "남은 산화막", unit: "nm" },
  { code: "si_recess", name: "실리콘 파임", unit: "nm" },
  { code: "side_angle", name: "옆면 각도", unit: "°" },
];

type EtchTableProps = {
  process: ProcessDetail;
  oxide: Map<string, number>; // "로트-웨이퍼"마다 공정 2에서 잰 산화막 두께
  className?: string;
};

// 로트가 한 줄. 앞 공정의 산화막 두께를 맨 앞에 두어, 두께가 결과에 어떻게 이어졌는지 보여 준다
export default function EtchTable({ process, oxide, className }: EtchTableProps) {
  const rows = [...process.runs]
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    .flatMap((run) => {
      // 실리콘 파임은 산화막이 건식인지 습식인지에 따라 기준이 다르다
      const groups = RESULTS.flatMap((result) => {
        const spec = process.parameters.find(
          (p) => p.code === result.code && (p.recipe === null || p.recipe === run.recipe),
        );
        return spec ? [{ spec, cells: run.readings.filter((r) => r.parameterId === spec.id) }] : [];
      });
      return groups.some((g) => g.cells.length > 0) ? [{ run, groups }] : [];
    });
  const range = (code: string) =>
    process.parameters
      .filter((p) => p.code === code)
      .map((p) => (p.recipe ? `${RECIPE_NAMES[p.recipe]} ` : "") + (p.upper === 0 ? "없어야 함" : rangeText(p, p.unit)))
      .join(", ");

  return (
    <Panel title="깎기 검사 결과" note="최근 로트부터 · 불량은 재작업 없이 폐기" className={className}>
      {rows.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted">아직 깎기를 검사한 웨이퍼가 없어요.</p>
      ) : (
        <table className="w-full whitespace-nowrap text-center text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              <th rowSpan={2} className="pr-1 pl-3 text-left">
                로트
              </th>
              <th rowSpan={2} className="px-1">
                결과
              </th>
              <th colSpan={WAFERS.length} className="border-l border-line px-2 pt-1">
                <span className="text-foreground">산화막 두께</span> <span className="font-normal">nm · 공정 2</span>
              </th>
              {RESULTS.map((r) => (
                <th key={r.code} colSpan={WAFERS.length} title={`정상: ${range(r.code)}`} className="border-l border-line px-2 pt-1 text-foreground">
                  {r.name} <span className="font-normal text-muted">{r.unit}</span>
                </th>
              ))}
            </tr>
            <tr>
              {["oxide", ...RESULTS.map((r) => r.code)].flatMap((code) =>
                WAFERS.map((n) => (
                  <th key={`${code}-${n}`} className={`font-normal ${n === 1 ? "border-l border-line" : ""}`}>
                    {n}
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ run, groups }) => {
              const bad = groups.some((g) => g.cells.some((c) => isAbnormal(g.spec, c)));
              return (
                <tr key={run.id} className="border-t border-line">
                  <th className="py-1.5 pr-1 pl-3 text-left">
                    <LotLink lotNo={run.lotNo} />{" "}
                    <span className="font-normal text-muted">{run.recipe && RECIPE_NAMES[run.recipe]}</span>
                  </th>
                  <td className={`px-1 font-bold ${bad ? "text-warn" : "text-accent"}`}>{bad ? "폐기" : "양품"}</td>
                  {WAFERS.map((n) => (
                    <td key={n} className={`px-1 text-muted ${n === 1 ? "border-l border-line" : ""}`}>
                      {oxide.get(`${run.lotNo}-${n}`)?.toFixed(0) ?? "-"}
                    </td>
                  ))}
                  {groups.flatMap(({ spec, cells }) =>
                    WAFERS.map((n) => {
                      const cell = cells.find((c) => c.waferNo === n);
                      const abnormal = cell && isAbnormal(spec, cell);
                      return (
                        <td
                          key={`${spec.id}-${n}`}
                          className={`px-1 ${n === 1 ? "border-l border-line" : ""} ${abnormal ? "bg-warn font-bold text-background" : ""}`}
                        >
                          {cell ? Number(cell.value.toFixed(cell.value < 10 ? 1 : 0)) : "-"}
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
