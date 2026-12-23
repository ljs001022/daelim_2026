import Panel from "@/components/Panel";
import type { ProcessDetail } from "@/lib/queries";

type StepFlowProps = { process: ProcessDetail; className?: string };

// 설비를 쓰는 순서대로 놓고, 설비마다 가장 최근 작업의 상태를 보여 준다
export default function StepFlow({ process, className }: StepFlowProps) {
  return (
    <Panel title="설비 상태" note="최근 작업" className={className}>
      <table className="w-full text-left text-xs">
        <tbody>
          {process.equipment.map((e) => {
            const latest = e.runs.at(-1);
            const abnormal = process.alerts.some((a) => a.runId === latest?.id);
            const state = !latest ? "작업 없음" : latest.endedAt ? "완료" : "진행 중";
            return (
              <tr key={e.id} className="border-b border-line last:border-0">
                <td className="py-1.5 pl-3 text-muted">
                  {e.order}. {e.step}
                </td>
                <td className="font-bold">{e.name}</td>
                <td className="text-muted">{latest?.lotNo ?? "-"}</td>
                <td className={`pr-3 text-right font-bold ${abnormal ? "text-warn" : latest ? "text-accent" : "text-muted"}`}>
                  {abnormal ? "⚠ 이상" : state}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Panel>
  );
}
