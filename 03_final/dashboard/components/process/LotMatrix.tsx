import LotLink from "@/components/lot/LotLink";
import Panel from "@/components/Panel";
import type { ProcessDetail, SimulationDetail } from "@/lib/queries";
import { lotState, STEPS } from "@/lib/sim/steps";

type LotMatrixProps = {
  processes: ProcessDetail[];
  lots: SimulationDetail["lots"];
  className?: string;
};
type Lot = LotMatrixProps["lots"][number];

const SHOWN = 12;

// 로트가 어느 단계까지 갔고 어디서 이상이 났는지, 모든 공정을 이어서 한눈에 보는 표
export default function LotMatrix({ processes, lots, className }: LotMatrixProps) {
  const columns = STEPS.flatMap((step, index) => {
    const process = processes.find((p) => p.slug === step.process);
    return process ? [{ step, index, process }] : [];
  });
  const first = (c: number) => c === 0 || columns[c - 1].process !== columns[c].process;

  return (
    <Panel title="로트 진행" note={`최근 ${SHOWN}개 로트`} className={className}>
      {lots.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted">
          아직 투입한 재료가 없어요. 위의 “건식 투입”이나 “습식 투입”을 눌러 시작하세요.
        </p>
      ) : (
        <table className="w-full whitespace-nowrap text-center text-xs">
          <thead className="sticky top-0 bg-panel text-muted">
            <tr>
              <th rowSpan={2} className="px-3 text-left">
                로트
              </th>
              <th rowSpan={2} className="px-2 text-left">
                지금
              </th>
              {processes.map((p) => (
                <th key={p.id} colSpan={columns.filter((c) => c.process === p).length} className="border-l border-line pt-1">
                  {p.order}. {p.name}
                </th>
              ))}
            </tr>
            <tr>
              {columns.map(({ step, index }, c) => (
                <th key={index} className={`min-w-7 whitespace-normal break-keep px-px pb-1 align-bottom font-normal leading-tight ${first(c) ? "border-l border-line" : ""}`}>
                  {step.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...lots]
              .reverse()
              .slice(0, SHOWN)
              .map((lot) => (
                <tr key={lot.id} className="border-t border-line">
                  <th className="py-1 pr-1 pl-3 text-left">
                    <LotLink lotNo={lot.lotNo} />
                  </th>
                  <td
                    className={`pr-1 pl-2 text-left font-bold ${lot.defect ? "text-warn" : lot.status === "DONE" ? "text-accent" : ""}`}
                  >
                    {lot.defect ?? lotState(lot)}
                  </td>
                  {columns.map((column, c) => {
                    const { text, name, tone } = cellOf(column, lot);
                    return (
                      <td
                        key={column.index}
                        title={`${column.step.name}: ${name}`}
                        className={`${first(c) ? "border-l border-line" : ""} ${tone}`}
                      >
                        <span aria-hidden>{text}</span>
                        <span className="sr-only">{name}</span>
                      </td>
                    );
                  })}
                </tr>
              ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

// 단계가 많아서 칸에는 짧은 표시만 적고, 뜻은 title로 알려 준다. 재작업했으면 마지막 시도를 본다
function cellOf({ step, index, process }: { step: { name: string }; index: number; process: ProcessDetail }, lot: Lot) {
  const run = process.runs.findLast((r) => r.lotNo === lot.lotNo && r.equipment.step === step.name);
  if (run && run.current) {
    if (process.alerts.some((a) => a.runId === run.id)) {
      return { text: "⚠", name: "이상", tone: "bg-warn/15 font-bold text-warn" };
    }
    return run.endedAt
      ? { text: "●", name: "완료", tone: "text-accent" }
      : { text: "▶", name: "진행 중", tone: "font-bold text-foreground" };
  }
  if (lot.step > index) return { text: "●", name: "완료", tone: "text-accent" };
  if (lot.status === "DONE") return { text: "", name: "거치지 않음", tone: "" };
  return { text: "·", name: "대기", tone: "text-muted" };
}
