import Panel from "@/components/Panel";
import { formatMinutes, formatTime } from "@/lib/format";
import type { LotTrace } from "@/lib/queries";
import { rangeText } from "@/lib/status";

// 투입부터 결과까지 시간순. 이상이 생긴 자리만 색을 채운다
export default function LotTimeline({ trace, className }: { trace: LotTrace; className?: string }) {
  const { lot, steps, causeKey } = trace;
  const bad = lot.defect !== null;

  return (
    <Panel title="거쳐 온 길" note="투입부터 시간순 · 공장 시각" className={className}>
      <table className="w-full whitespace-nowrap text-left text-xs tabular-nums">
        <thead className="sticky top-0 bg-panel text-muted">
          <tr>
            <th className="px-3 py-1.5">단계</th>
            <th className="pr-3">설비</th>
            <th className="pr-3">측정값과 고장</th>
            <th className="pr-3">대기</th>
            <th className="pr-3">시작 ~ 끝</th>
            <th className="pr-3">걸린 시간</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-t border-line">
            <th className="px-3 py-1.5">재료 투입</th>
            <td colSpan={3} />
            <td colSpan={2}>{formatTime(lot.createdAt)}</td>
          </tr>
          {steps.map((s) => {
            const name = (
              <th className="px-3 py-1.5 align-top">
                <span className="font-normal text-muted">{s.processName}</span> {s.name}
                {s.attempt !== null && <span className="text-muted"> {s.attempt}차</span>}
              </th>
            );
            if (!s.run) {
              return (
                <tr key={s.key} className="border-t border-line text-muted">
                  {name}
                  <td colSpan={5}>{lot.status === "DONE" ? "거치지 않음" : s.waiting ? "설비를 기다리는 중" : "아직 도착하지 않음"}</td>
                </tr>
              );
            }
            const cause = s.key === causeKey;
            return (
              <tr key={s.key} className={`border-t border-line align-top ${cause ? "bg-warn/15" : ""}`}>
                {name}
                <td className="py-1.5 pr-3 font-bold">
                  {s.run.equipment}
                  {cause && <span className="block text-warn">⚠ 불량이 생긴 설비</span>}
                </td>
                <td className="py-1.5 pr-3">
                  {s.run.signals.map((m) => (
                    <span key={m.id} className="block">
                      <span className="text-muted">{m.name}</span>{" "}
                      <strong className={m.abnormal > 0 ? "text-warn" : ""}>
                        {m.min === m.max ? m.min : `${m.min}~${m.max}`}
                        {m.unit}
                      </strong>
                      {m.abnormal > 0 && (
                        <span className="text-warn">
                          {" "}
                          ⚠ {m.count}회 중 {m.abnormal}회 이상
                          <span className="block text-muted">정상 {rangeText(m, m.unit)}</span>
                        </span>
                      )}
                    </span>
                  ))}
                  {s.run.inspected > 0 && (
                    <span className="block">
                      웨이퍼 {s.run.inspected}장 검사
                      {s.run.failed > 0 && <strong className="text-warn"> · {s.run.failed}장 벗어남</strong>}
                      {s.run.reworked && <strong> → 감광액을 벗기고 재작업</strong>}
                    </span>
                  )}
                  {s.run.faults.map((f) => (
                    <span key={f.id} className="block font-bold text-warn">
                      설비 고장 {formatTime(f.startedAt)}{f.repairedAt && ` ~ ${formatTime(f.repairedAt)}`}
                    </span>
                  ))}
                </td>
                <td className="py-1.5 pr-3 text-muted">{formatMinutes(s.run.waited)}</td>
                <td className="py-1.5 pr-3">
                  {formatTime(s.run.startedAt)} ~ {s.run.endedAt ? formatTime(s.run.endedAt) : <strong className="text-accent">진행 중</strong>}
                </td>
                <td className="py-1.5 pr-3">{formatMinutes(s.run.minutes)}</td>
              </tr>
            );
          })}
          <tr className="border-t border-line">
            <th className="px-3 py-1.5">결과</th>
            <td colSpan={3} className={`font-bold ${lot.status !== "DONE" ? "text-muted" : bad ? "text-warn" : "text-accent"}`}>
              {lot.status !== "DONE" ? "-" : bad ? `불량 · ${lot.defect}` : "양품"}
            </td>
            <td colSpan={2}>{lot.finishedAt ? formatTime(lot.finishedAt) : "진행 중"}</td>
          </tr>
        </tbody>
      </table>
    </Panel>
  );
}
