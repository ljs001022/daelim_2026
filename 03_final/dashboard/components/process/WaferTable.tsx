import LotLink from "@/components/lot/LotLink";
import Panel from "@/components/Panel";
import type { ProcessDetail } from "@/lib/queries";
import { rangeText } from "@/lib/status";
import type { WaferResult } from "@/lib/wafers";

type WaferTableProps = {
  parameters: ProcessDetail["parameters"]; // 결과 항목만
  wafers: WaferResult[];
  className?: string;
};

// 로트가 한 줄, 웨이퍼 번호가 한 칸. 범위를 벗어난 칸만 색을 채운다
export default function WaferTable({ parameters, wafers, className }: WaferTableProps) {
  const lots = [...new Set(wafers.map((w) => w.lotNo))];
  const numbers = [...new Set(wafers.map((w) => w.waferNo))].sort((a, b) => a - b);

  return (
    <Panel title="웨이퍼 검사 결과" note="최근 로트부터 · 숫자 1~5는 웨이퍼 번호" className={className}>
      {wafers.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted">아직 검사한 웨이퍼가 없어요.</p>
      ) : (
        <table className="w-full whitespace-nowrap text-center text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              <th rowSpan={2} className="px-3 text-left">
                로트
              </th>
              {parameters.map((p) => (
                <th key={p.id} colSpan={numbers.length} className="border-l border-line px-2 pt-1">
                  <span className="text-foreground">{p.name}</span>{" "}
                  <span className="font-normal">{rangeText(p, p.unit)}</span>
                </th>
              ))}
              <th rowSpan={2} className="border-l border-line px-3">
                불량
              </th>
            </tr>
            <tr>
              {parameters.flatMap((p) =>
                numbers.map((n, i) => (
                  <th key={`${p.id}-${n}`} className={`font-normal ${i === 0 ? "border-l border-line" : ""}`}>
                    {n}
                  </th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            {lots.map((lotNo) => {
              const rows = wafers.filter((w) => w.lotNo === lotNo);
              const bad = rows.filter((w) => w.abnormal).length;
              return (
                <tr key={lotNo} className="border-t border-line">
                  <th className="px-3 py-1.5 text-left">
                    <LotLink lotNo={lotNo} />
                  </th>
                  {parameters.flatMap((p) =>
                    numbers.map((n, i) => {
                      const cell = rows
                        .find((w) => w.waferNo === n)
                        ?.cells.find((c) => c.parameterId === p.id);
                      return (
                        <td
                          key={`${p.id}-${n}`}
                          className={`px-1.5 ${i === 0 ? "border-l border-line" : ""} ${cell?.abnormal ? "bg-warn font-bold text-background" : ""}`}
                        >
                          {cell ? cell.value.toFixed(p.unit === "개" ? 0 : 1) : "-"}
                        </td>
                      );
                    }),
                  )}
                  <td className={`border-l border-line px-3 font-bold ${bad > 0 ? "text-warn" : "text-accent"}`}>
                    {bad} / {rows.length}장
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
