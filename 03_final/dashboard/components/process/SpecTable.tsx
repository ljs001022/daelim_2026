import type { ProcessDetail } from "@/lib/queries";
import { rangeText } from "@/lib/status";

type SpecTableProps = { parameters: ProcessDetail["parameters"] };

// 측정 항목마다 정상 범위와, 그 기준의 근거를 보여 준다. 자주 보지 않으므로 접어 두고, 제목을 누르면 펼친다
export default function SpecTable({ parameters }: SpecTableProps) {
  return (
    <details className="group shrink-0 rounded border border-line bg-panel">
      <summary className="flex cursor-pointer list-none items-baseline gap-2 px-3 py-1.5 text-sm font-bold hover:text-accent [&::-webkit-details-marker]:hidden">
        <span className="text-xs text-muted transition-transform group-open:rotate-90">▶</span>
        정상 범위와 근거
        <span className="text-xs font-normal text-muted">{parameters.length}개 항목</span>
      </summary>
      <ul className="max-h-[45vh] divide-y divide-line overflow-auto border-t border-line text-xs">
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
    </details>
  );
}
