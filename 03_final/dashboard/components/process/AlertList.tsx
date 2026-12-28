import LotLink from "@/components/lot/LotLink";
import Panel from "@/components/Panel";
import EquipmentActions from "@/components/sim/EquipmentActions";
import { formatTime } from "@/lib/format";
import type { ProcessDetail } from "@/lib/queries";
import { rangeText } from "@/lib/status";

type AlertListProps = { processes: ProcessDetail[]; className?: string };

// 지금 고장 난 설비를 맨 위에, 그 아래에 범위를 벗어난 측정값을 최근 순으로 보여 준다
export default function AlertList({ processes, className }: AlertListProps) {
  const broken = processes.flatMap((p) =>
    p.equipment.filter((e) => e.status !== "NORMAL").map((e) => ({ ...e, slug: p.slug })),
  );
  const faults = broken.filter((e) => e.status === "FAULT").length;
  const alerts = processes
    .flatMap((p) => p.alerts)
    .sort((a, b) => b.firstAt.getTime() - a.firstAt.getTime());
  const empty = broken.length === 0 && alerts.length === 0;

  return (
    <Panel
      title={empty ? "✓ 이상 없음" : faults > 0 ? `⚠ 설비 고장 ${faults}대` : `⚠ 측정값 이상 ${alerts.length}건`}
      note={empty ? undefined : "최근 순"}
      warn={!empty}
      className={className}
    >
      {broken.length > 0 && (
        <ul className="divide-y divide-line border-b border-line bg-warn/15">
          {broken.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-2 px-3 py-1.5">
              <span>
                <strong className="block text-sm">{e.name}</strong>
                <span className="text-xs text-muted">
                  {e.status === "FAULT" ? (e.faultName === "고장" ? "고장 · 지나면 불량" : e.faultName) : "수리 중 · 멈춤"}
                  {e.statusSince && ` · ${formatTime(e.statusSince)}`}
                  {e.status === "FAULT" && e.slug === "etch" && (
                    <strong className="block text-warn">되돌릴 수 없음 · 지나면 폐기</strong>
                  )}
                </span>
              </span>
              <EquipmentActions equipment={e} process={e.slug} />
            </li>
          ))}
        </ul>
      )}
      {empty && (
        <p className="px-3 py-2 text-xs text-muted">모든 측정값이 정상 범위 안에 있어요.</p>
      )}
      <ul className="divide-y divide-line">
        {alerts.map((a) => (
          <li key={`${a.runId}-${a.parameter.id}`} className="px-3 py-1.5">
            <p className="flex items-baseline gap-2 text-sm">
              <strong>
                <LotLink lotNo={a.lotNo} />
              </strong>
              {(a.attempt > 0 || !a.current) && <span className="text-xs text-muted">{a.attempt + 1}차</span>}
              <span>{a.parameter.name}</span>
              <strong className="ml-auto text-warn">
                {a.worst}
                {a.parameter.unit}
              </strong>
            </p>
            <p className="text-xs text-muted">
              정상 {rangeText(a.parameter, a.parameter.unit)} · {a.count}회 · {a.equipment.step} ·{" "}
              {formatTime(a.firstAt)}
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
