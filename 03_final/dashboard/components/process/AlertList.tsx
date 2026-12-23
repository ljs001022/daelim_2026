import Panel from "@/components/Panel";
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

type AlertListProps = { alerts: ProcessDetail["alerts"]; className?: string };

export default function AlertList({ alerts, className }: AlertListProps) {
  return (
    <Panel
      title={alerts.length > 0 ? `⚠ 이상 ${alerts.length}건` : "✓ 이상 없음"}
      note={alerts.length > 0 ? "최근 순" : undefined}
      warn={alerts.length > 0}
      className={className}
    >
      {alerts.length === 0 && (
        <p className="px-3 py-2 text-xs text-muted">모든 측정값이 정상 범위 안에 있어요.</p>
      )}
      <ul className="divide-y divide-line">
        {alerts.map((a) => (
          <li key={`${a.runId}-${a.parameter.id}`} className="px-3 py-1.5">
            <p className="flex items-baseline gap-2 text-sm">
              <strong>{a.lotNo}</strong>
              <span>{a.parameter.name}</span>
              <strong className="ml-auto text-warn">
                {a.worst}
                {a.parameter.unit}
              </strong>
            </p>
            <p className="text-xs text-muted">
              정상 {rangeText(a.parameter, a.parameter.unit)} · {a.count}회 · {a.equipment.step} ·{" "}
              {timeFormat.format(a.firstAt)}
            </p>
            {a.parameter.defect && (
              <p className="text-xs">
                {a.parameter.kind === "SIGNAL" ? "예상 불량" : "불량"}: {a.parameter.defect}
              </p>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
