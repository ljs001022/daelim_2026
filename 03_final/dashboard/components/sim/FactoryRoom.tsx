"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";

const hrefOf = (slug: string) => `/dashboard/processes/${slug}`;

// 공장 건물. 공정을 고르면 아래 대시보드에 자리를 내주려고 높이를 줄인다
export function FactoryFloor({ children }: { children: ReactNode }) {
  const compact = usePathname() !== "/dashboard";
  const room = compact ? "clamp(96px, 12.5vh, 150px)" : "clamp(140px, 21vh, 250px)";
  return (
    <div
      data-compact={compact}
      className="group/floor relative grid min-w-[46rem] grid-cols-3 overflow-hidden border-4 border-line bg-background bg-[linear-gradient(var(--color-panel)_1px,transparent_1px),linear-gradient(90deg,var(--color-panel)_1px,transparent_1px)] bg-[size:20px_20px]"
      style={{ "--room": room, gridAutoRows: "var(--room)" } as CSSProperties}
    >
      {children}
    </div>
  );
}

type RoomLinkProps = { slug: string; label: string; warn: boolean; children: ReactNode };

// 공정 구역 하나. 누르면 아래가 그 공정의 대시보드로 바뀌고, 다시 누르면 전체 현황으로 돌아간다
export function RoomLink({ slug, label, warn, children }: RoomLinkProps) {
  const selected = usePathname() === hrefOf(slug);
  return (
    <Link
      href={selected ? "/dashboard" : hrefOf(slug)}
      scroll={false}
      aria-current={selected ? "page" : undefined}
      aria-label={label}
      className={`absolute inset-0 flex flex-col outline-offset-[-3px] transition-colors ${
        selected
          ? "bg-accent/15 outline-3 outline-accent"
          : warn
            ? "bg-warn/10 hover:bg-warn/20 hover:outline-2 hover:outline-warn"
            : "hover:bg-accent/10 hover:outline-2 hover:outline-accent/60"
      }`}
    >
      {children}
      <Pending />
    </Link>
  );
}

// 아래 화면을 불러오는 동안 누른 구역에 표시한다
function Pending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={`absolute inset-x-0 top-0 h-1 bg-accent transition-opacity ${pending ? "animate-pulse opacity-100" : "opacity-0"}`}
    />
  );
}
