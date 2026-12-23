import type { ProcessDetail } from "@/lib/queries";
import { rangeText } from "@/lib/status";

const timeFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// 관리자가 가장 먼저 봐야 할 정보라서 화면 맨 위에 둔다
export default function AlertList({ alerts }: { alerts: ProcessDetail["alerts"] }) {
  if (alerts.length === 0) {
    return (
      <section className="rounded-xl border border-line bg-panel px-6 py-5">
        <h2 className="text-lg font-bold">✓ 이상 없음</h2>
        <p className="mt-1 text-sm text-muted">모든 측정값이 정상 범위 안에 있어요.</p>
      </section>
    );
  }

  const lotCount = new Set(alerts.map((a) => a.lotNo)).size;

  return (
    <section className="rounded-xl border border-warn bg-warn/10 px-6 py-5">
      <h2 className="text-lg font-bold">
        ⚠ 이상 로트 {lotCount}개
        <span className="ml-2 text-sm font-normal text-muted">최근에 발생한 순서</span>
      </h2>
      <ul className="mt-3 flex flex-col divide-y divide-line">
        {alerts.map((a) => (
          <li
            key={`${a.runId}-${a.parameter.id}`}
            className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2"
          >
            <span className="font-bold">{a.lotNo}</span>
            <span>
              {a.parameter.name}{" "}
              <strong className="text-warn">
                {a.worst}
                {a.parameter.unit}
              </strong>
            </span>
            <span className="text-sm text-muted">
              정상 {rangeText(a.parameter, a.parameter.unit)} · {a.count}회 벗어남 ·{" "}
              {a.equipment.step} 단계 · {timeFormat.format(a.firstAt)}부터
            </span>
            {a.parameter.defect && (
              <span className="text-sm">
                {a.parameter.kind === "SIGNAL" ? "예상 불량" : "불량"}: {a.parameter.defect}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
