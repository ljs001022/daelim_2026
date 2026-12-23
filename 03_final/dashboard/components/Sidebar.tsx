"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PROCESSES } from "@/lib/processes";
import { useDashboardStore } from "@/lib/store";

export default function Sidebar() {
  const pathname = usePathname();
  const selectLine = useDashboardStore((s) => s.selectLine);

  const item = (href: string, active: boolean) =>
    `block rounded-lg px-4 py-2 ${active ? "bg-accent/15 font-bold text-accent" : "text-muted hover:bg-panel hover:text-foreground"}`;

  return (
    <aside className="flex w-56 shrink-0 flex-col gap-6 border-r border-line p-6">
      <p className="text-lg font-bold">공정 대시보드</p>

      <nav className="flex flex-col gap-1">
        <Link href="/dashboard" className={item("/dashboard", pathname === "/dashboard")} onClick={() => selectLine(null)}>
          전체 현황
        </Link>
      </nav>

      <nav className="flex flex-col gap-1">
        <p className="px-4 text-xs text-muted">전공정</p>
        {PROCESSES.map(({ order, slug, name, ready }) => {
          const label = `${order}. ${name}`;
          if (!ready) {
            return (
              <p key={slug} className="px-4 py-2 text-muted/60">
                {label} <span className="text-xs">준비 중</span>
              </p>
            );
          }
          const href = `/dashboard/processes/${slug}`;
          return (
            <Link key={slug} href={href} className={item(href, pathname === href)}>
              {label}
            </Link>
          );
        })}
      </nav>

      <nav className="flex flex-col gap-1">
        <p className="px-4 text-xs text-muted">관리</p>
        <Link href="/dashboard/equipment" className={item("/dashboard/equipment", pathname === "/dashboard/equipment")}>
          설비 관리
        </Link>
      </nav>
    </aside>
  );
}
