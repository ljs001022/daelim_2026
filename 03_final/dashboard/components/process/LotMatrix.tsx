import LotLink from "@/components/lot/LotLink";
import Panel from "@/components/Panel";
import type { ProcessDetail, SimulationDetail } from "@/lib/queries";
import { lotState, outcome, STEPS } from "@/lib/sim/steps";

type LotMatrixProps = {
  processes: ProcessDetail[];
  lots: SimulationDetail["lots"];
  className?: string;
};
type Lot = LotMatrixProps["lots"][number];

const SHOWN = 12;

// 로트가 어느 공정까지 갔고 어디서 이상이 났는지 한눈에 보는 표. 단계가 많아서 공정마다 한 칸으로 줄인다
export default function LotMatrix({ processes, lots, className }: LotMatrixProps) {
  return (
    <Panel title="로트 진행" note={`최근 ${SHOWN}개 로트 · ⚠는 이상이 난 단계`} className={className}>
      {lots.length === 0 ? (
        <p className="px-3 py-2 text-xs text-muted">
          아직 투입한 재료가 없어요. 위의 “건식 투입”이나 “습식 투입”을 눌러 시작하세요.
        </p>
      ) : (
        <table className="w-full text-center text-xs">
          <thead className="sticky top-0 bg-panel text-muted">
            <tr>
              <th className="py-1 pr-1 pl-3 text-left">로트</th>
              <th className="px-2 text-left">지금</th>
              {processes.map((p) => (
                <th key={p.id} className="break-keep border-l border-line px-1 leading-tight">
                  {p.name}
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
                  <th className="whitespace-nowrap py-1 pr-1 pl-3 text-left">
                    <LotLink lotNo={lot.lotNo} />
                  </th>
                  <td
                    className={`whitespace-nowrap px-2 text-left font-bold ${lot.defect ? "text-warn" : lot.status === "DONE" ? "text-accent" : ""}`}
                  >
                    {lot.defect ?? lotState(lot)}
                  </td>
                  {processes.map((process) => {
                    const { mark, name, note, tone } = cellOf(process, lot);
                    return (
                      <td
                        key={process.id}
                        title={`${process.name}: ${name}`}
                        className={`break-keep border-l border-line px-1 leading-tight ${tone}`}
                      >
                        <span aria-hidden>
                          {mark} {note}
                        </span>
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

// 이상이 있으면 처음 난 단계를 적는다. 가공 중인 단계는 "지금" 칸에 있다. 재작업했으면 마지막 시도를 본다
function cellOf(process: ProcessDetail, lot: Lot) {
  const alerts = process.alerts.filter((a) => a.lotNo === lot.lotNo && a.current);
  const first = STEPS.find((s) => s.process === process.slug && alerts.some((a) => a.equipment.step === s.name));
  if (first) return { mark: "⚠", name: `${first.name}에서 이상`, note: first.name, tone: "bg-warn/15 font-bold text-warn" };

  const result = outcome(lot, process.slug);
  if (result === "GOOD") return { mark: "●", name: "완료", note: "", tone: "text-accent" };
  if (result === "BAD") return { mark: "⚠", name: "불량", note: "", tone: "bg-warn/15 font-bold text-warn" };
  const now = STEPS[lot.step];
  if (lot.status !== "DONE" && now?.process === process.slug) {
    return lot.status === "PROCESSING"
      ? { mark: "▶", name: `${now.name} 중`, note: "", tone: "font-bold text-foreground" }
      : { mark: "·", name: `${now.name} 대기`, note: "", tone: "text-muted" };
  }
  if (lot.status === "DONE") return { mark: "", name: "거치지 않음", note: "", tone: "" };
  return { mark: "·", name: "아직 도착하지 않음", note: "", tone: "text-muted" };
}
