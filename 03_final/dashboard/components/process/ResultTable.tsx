import LotLink from "@/components/lot/LotLink";
import Panel from "@/components/Panel";
import type { ProcessDetail } from "@/lib/queries";
import { RECIPE_NAMES, WAFERS_PER_LOT } from "@/lib/sim/steps";
import { isAbnormal, rangeText } from "@/lib/status";

const WAFERS = Array.from({ length: WAFERS_PER_LOT }, (_, i) => i + 1);

type ResultTableProps = {
  process: ProcessDetail;
  title: string;
  before?: { title: string; values: Map<string, number> }; // 앞 공정에서 잰 값. 키는 "로트-웨이퍼"
  className?: string;
};

// 로트가 한 줄. 앞 공정의 값을 맨 앞에 두어, 그 값이 결과에 어떻게 이어졌는지 보여 준다
export default function ResultTable({ process, title, before, className }: ResultTableProps) {
  const specs = process.parameters.filter((p) => p.kind === "RESULT");
  const columns = specs.filter((p, i) => specs.findIndex((q) => q.code === p.code) === i);
  const rows = [...process.runs]
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
    .flatMap((run) => {
      const groups = columns.map(({ code }) => {
        // 실리콘 파임처럼 산화막이 건식인지 습식인지에 따라 기준이 다른 항목이 있다
        const spec = specs.find((p) => p.code === code && (p.recipe === null || p.recipe === run.recipe));
        return { code, spec, cells: run.readings.filter((r) => r.parameterId === spec?.id) };
      });
      return groups.some((g) => g.cells.length > 0) ? [{ run, groups }] : [];
    });
  const range = (code: string) =>
    specs
      .filter((p) => p.code === code)
      .map((p) => (p.recipe ? `${RECIPE_NAMES[p.recipe]} ` : "") + (p.upper === 0 ? "없어야 함" : rangeText(p, p.unit)))
      .join(", ");
  const short = (value: number) => Number(value.toFixed(value < 10 ? 1 : 0));

  return (
    <Panel title={title} note="최근 로트부터 · 불량은 재작업 없이 폐기" className={className}>
      {rows.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted">아직 검사한 웨이퍼가 없어요.</p>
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
              {before && (
                <th colSpan={WAFERS.length} className="border-l border-line px-2 pt-1 font-normal">
                  {before.title}
                </th>
              )}
              {columns.map((p) => (
                <th key={p.code} colSpan={WAFERS.length} title={`정상: ${range(p.code)}`} className="border-l border-line px-2 pt-1 text-foreground">
                  {p.name} <span className="font-normal text-muted">{p.unit}</span>
                </th>
              ))}
            </tr>
            <tr>
              {[...(before ? ["before"] : []), ...columns.map((p) => p.code)].flatMap((code) =>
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
              const bad = groups.some((g) => g.cells.some((c) => g.spec && isAbnormal(g.spec, c)));
              return (
                <tr key={run.id} className="border-t border-line">
                  <th className="py-1.5 pr-1 pl-3 text-left">
                    <LotLink lotNo={run.lotNo} />{" "}
                    <span className="font-normal text-muted">{run.recipe && RECIPE_NAMES[run.recipe]}</span>
                  </th>
                  <td className={`px-1 font-bold ${bad ? "text-warn" : "text-accent"}`}>{bad ? "폐기" : "양품"}</td>
                  {before &&
                    WAFERS.map((n) => {
                      const value = before.values.get(`${run.lotNo}-${n}`);
                      return (
                        <td key={n} className={`px-1 text-muted ${n === 1 ? "border-l border-line" : ""}`}>
                          {value === undefined ? "-" : short(value)}
                        </td>
                      );
                    })}
                  {groups.flatMap(({ code, spec, cells }) =>
                    WAFERS.map((n) => {
                      const cell = cells.find((c) => c.waferNo === n);
                      const abnormal = cell && spec && isAbnormal(spec, cell);
                      return (
                        <td
                          key={`${code}-${n}`}
                          className={`px-1 ${n === 1 ? "border-l border-line" : ""} ${abnormal ? "bg-warn font-bold text-background" : ""}`}
                        >
                          {cell ? short(cell.value) : "-"}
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
