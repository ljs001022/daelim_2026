import type { ProcessDetail } from "@/lib/queries";
import { rangeText } from "@/lib/status";

// 고른 불량과 측정 항목이 어떻게 이어지는지, 기준의 근거가 무엇인지 보여 준다
export default function SpecTable({ parameters }: { parameters: ProcessDetail["parameters"] }) {
  return (
    <section className="overflow-x-auto rounded-xl border border-line bg-panel px-6 py-5">
      <h2 className="mb-4 text-lg font-bold">측정 항목과 정상 범위</h2>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line text-muted">
            <th className="py-2 pr-4">구분</th>
            <th className="pr-4">항목</th>
            <th className="pr-4">정상 범위</th>
            <th className="pr-4">관련 불량</th>
            <th>기준의 근거</th>
          </tr>
        </thead>
        <tbody>
          {parameters.map((p) => (
            <tr key={p.id} className="border-b border-line">
              <td className="py-2 pr-4 text-muted">{p.kind === "SIGNAL" ? "사전 신호" : "결과"}</td>
              <td className="pr-4 font-bold">{p.name}</td>
              <td className="pr-4 tabular-nums">{rangeText(p, p.unit)}</td>
              <td className="pr-4">{p.defect ?? "-"}</td>
              <td className="text-muted">{p.source}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
