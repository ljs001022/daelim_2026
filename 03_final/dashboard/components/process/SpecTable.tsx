import Panel from "@/components/Panel";
import type { ProcessDetail } from "@/lib/queries";
import { rangeText } from "@/lib/status";

type SpecTableProps = { parameters: ProcessDetail["parameters"]; className?: string };

// 측정 항목마다 정상 범위와, 그 기준의 근거를 보여 준다
export default function SpecTable({ parameters, className }: SpecTableProps) {
  return (
    <Panel title="정상 범위와 근거" className={className}>
      <ul className="divide-y divide-line text-xs">
        {parameters.map((p) => (
          <li key={p.id} className="px-3 py-1">
            <p className="flex justify-between gap-2">
              <span>
                <strong>{p.name}</strong>{" "}
                <span className="text-muted">{p.kind === "SIGNAL" ? "사전 신호" : "결과"}</span>
              </span>
              <span className="tabular-nums">{rangeText(p, p.unit)}</span>
            </p>
            <p className="text-muted">{p.source}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
