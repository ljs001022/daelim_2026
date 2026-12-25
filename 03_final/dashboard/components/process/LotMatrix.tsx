import LotLink from "@/components/lot/LotLink";
import Panel from "@/components/Panel";
import type { ProcessDetail } from "@/lib/queries";

type LotMatrixProps = { process: ProcessDetail; className?: string };

// 로트가 어느 단계까지 갔고 어디서 이상이 났는지 한눈에 보는 표
export default function LotMatrix({ process, className }: LotMatrixProps) {
  const lots = [
    ...new Set(
      [...process.runs]
        .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
        .map((r) => r.lotNo),
    ),
  ];
  const steps = [...new Set(process.equipment.map((e) => e.step))];

  return (
    <Panel title={`${process.order}. ${process.name} 로트 진행`} note="최근 로트부터" className={className}>
      {lots.length === 0 && (
        <p className="px-3 py-2 text-xs text-muted">
          {process.order === 1
            ? "아직 투입한 재료가 없어요. 위의 “건식 투입”이나 “습식 투입”을 눌러 시작하세요."
            : "아직 이 공정에 들어온 로트가 없어요."}
        </p>
      )}
      <table className="w-full whitespace-nowrap text-center text-xs">
        <thead className="text-muted">
          <tr>
            <th className="px-3 py-1.5 text-left">로트</th>
            {steps.map((s) => (
              <th key={s} className="px-2">
                {s}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lots.map((lotNo) => (
            <tr key={lotNo} className="border-t border-line">
              <th className="px-3 py-1.5 text-left">
                <LotLink lotNo={lotNo} />
              </th>
              {steps.map((step) => {
                const run = process.runs.find((r) => r.lotNo === lotNo && r.equipment.step === step);
                if (!run) {
                  return (
                    <td key={step} className="text-muted">
                      대기
                    </td>
                  );
                }
                const abnormal = process.alerts.some((a) => a.runId === run.id);
                return (
                  <td key={step} className={`font-bold ${abnormal ? "bg-warn/15 text-warn" : "text-accent"}`}>
                    {abnormal ? "⚠ 이상" : run.endedAt ? "완료" : "진행 중"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
