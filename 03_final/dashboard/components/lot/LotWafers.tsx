import Panel from "@/components/Panel";
import type { LotTrace } from "@/lib/queries";
import { rangeText } from "@/lib/status";

// 웨이퍼 한 장이 한 줄. 공정마다 나뉘어 있던 검사 결과를 한데 모은다
export default function LotWafers({ trace, className }: { trace: LotTrace; className?: string }) {
  const { results, wafers } = trace;
  return (
    <Panel title="웨이퍼별 검사 결과" note="모든 공정" className={className}>
      {wafers.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted">아직 검사하지 않았어요.</p>
      ) : (
        <table className="w-full whitespace-nowrap text-center text-xs tabular-nums">
          <thead className="text-muted">
            <tr>
              <th className="px-3 py-1.5 text-left">웨이퍼</th>
              {results.map((p) => (
                <th key={p.id} className="px-2">
                  <span className="text-foreground">{p.name}</span>{" "}
                  <span className="font-normal">{rangeText(p, p.unit)}</span>
                </th>
              ))}
              <th className="px-3">판정</th>
            </tr>
          </thead>
          <tbody>
            {wafers.map((w) => (
              <tr key={w.no} className="border-t border-line">
                <th className="px-3 py-1.5 text-left">{w.no}번</th>
                {w.cells.map((c, i) => (
                  <td key={results[i].id} className={c?.abnormal ? "bg-warn font-bold text-background" : ""}>
                    {c?.value ?? "-"}
                  </td>
                ))}
                <td className={`px-3 font-bold ${w.bad ? "text-warn" : "text-accent"}`}>{w.bad ? "불량" : "정상"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
