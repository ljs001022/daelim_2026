import type { WaferResult } from "@/lib/wafers";
import type { ProcessDetail } from "@/lib/queries";
import { rangeText } from "@/lib/status";

type WaferTableProps = {
  parameters: ProcessDetail["parameters"]; // 결과 항목만
  wafers: WaferResult[];
};

// 웨이퍼 한 장이 한 줄. 범위를 벗어난 칸만 강조한다
export default function WaferTable({ parameters, wafers }: WaferTableProps) {
  return (
    <section className="overflow-x-auto rounded-xl border border-line bg-panel px-6 py-5">
      <h2 className="mb-4 text-lg font-bold">
        웨이퍼별 검사 결과
        <span className="ml-2 text-sm font-normal text-muted">최근 로트부터</span>
      </h2>
      <table className="w-full text-left tabular-nums">
        <thead>
          <tr className="border-b border-line text-sm text-muted">
            <th className="py-3 pr-4">로트</th>
            <th className="pr-4">웨이퍼</th>
            {parameters.map((p) => (
              <th key={p.id} className="pr-4">
                {p.name} ({p.unit})
                <span className="block font-normal">정상 {rangeText(p, "")}</span>
              </th>
            ))}
            <th>판정</th>
          </tr>
        </thead>
        <tbody>
          {wafers.map((w) => (
            <tr key={w.key} className={`border-b border-line ${w.abnormal ? "bg-warn/10" : ""}`}>
              <td className="py-2 pr-4">{w.lotNo}</td>
              <td className="pr-4">{w.waferNo}번</td>
              {parameters.map((p) => {
                const cell = w.cells.find((c) => c.parameterId === p.id);
                return (
                  <td key={p.id} className={`pr-4 ${cell?.abnormal ? "font-bold text-warn" : ""}`}>
                    {cell ? cell.value.toFixed(1) : "-"}
                  </td>
                );
              })}
              <td className={`font-bold ${w.abnormal ? "text-warn" : "text-accent"}`}>
                {w.abnormal ? "⚠ 불량" : "정상"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {wafers.length === 0 && <p className="py-4 text-muted">아직 검사한 웨이퍼가 없어요.</p>}
    </section>
  );
}
