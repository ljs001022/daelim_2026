import Link from "next/link";
import { lotHref } from "@/components/lot/LotLink";
import type { SimulationDetail } from "@/lib/queries";
import { RECIPE_NAMES, reworking } from "@/lib/sim/steps";

type LotBoxProps = {
  lot: SimulationDetail["lots"][number];
  left: string;
  top: string;
  size: number; // px
  gone: boolean; // 라인을 떠난 로트. 사라지는 움직임만 보여 준다
};

// 로트 상자. 자리가 바뀌면 CSS transition이 그 사이를 움직인다. 누르면 로트 추적으로 간다
export default function LotBox({ lot, left, top, size, gone }: LotBoxProps) {
  const bad = lot.defect !== null;
  const again = reworking(lot);
  return (
    <Link
      href={lotHref(lot.lotNo)}
      aria-hidden={gone}
      tabIndex={gone ? -1 : undefined}
      aria-label={`${lot.lotNo} 추적`}
      title={`${lot.lotNo} · ${RECIPE_NAMES[lot.recipe]}${bad ? ` · ${lot.defect}` : ""}${again ? ` · 재작업 ${lot.rework}` : ""}`}
      className={`absolute animate-arrive motion-reduce:transition-none ${gone ? "pointer-events-none" : ""}`}
      style={{
        left,
        top,
        width: size,
        height: size,
        opacity: gone ? 0 : 1,
        transition: "left 1.4s ease-in-out, top 1.4s ease-in-out, opacity 0.5s 1.2s",
      }}
    >
      <svg viewBox="0 0 36 36" className="h-full w-full">
        <path d="M13 6 V2 H23 V6" fill="none" strokeWidth={2} className="stroke-muted" />
        <rect x={2} y={6} width={32} height={28} rx={3} className={bad ? "fill-warn" : "fill-steel"} />
        <rect x={5} y={9} width={26} height={9} rx={1} className="fill-background/70" />
        {[9, 13.5, 18, 22.5, 27].map((x) => (
          <line key={x} x1={x} x2={x} y1={10} y2={17} className="stroke-foreground/80" />
        ))}
        <text x={18} y={30} textAnchor="middle" className="fill-background text-[10px] font-bold">
          {lot.lotNo.replace("LOT-", "")}
        </text>
        {/* 재작업한 횟수 */}
        {again && (
          <>
            <circle cx={30} cy={7} r={6} className="fill-warn" />
            <text x={30} y={10} textAnchor="middle" className="fill-background text-[8px] font-bold">
              ↺{lot.rework}
            </text>
          </>
        )}
      </svg>
    </Link>
  );
}
