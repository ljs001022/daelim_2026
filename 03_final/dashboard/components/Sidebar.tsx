"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PROCESSES } from "@/lib/processes";
import { useDashboardStore } from "@/lib/store";

const GROUPS = [
  { title: "전공정", items: PROCESSES.filter((p) => p.order <= 6) },
  { title: "후공정", items: PROCESSES.filter((p) => p.order > 6) },
];

export default function Sidebar() {
  const pathname = usePathname();
  const selectLine = useDashboardStore((s) => s.selectLine);

  const item = (href: string, active: boolean) =>
    `block whitespace-nowrap rounded px-2 py-1.5 text-sm ${active ? "bg-accent/15 font-bold text-accent" : "text-muted hover:bg-panel hover:text-foreground"}`;

  return (
    <aside className="flex shrink-0 flex-col gap-3 border-b border-line p-2 lg:w-48 lg:overflow-auto lg:border-r lg:border-b-0">
      <p className="px-2 pt-1 font-bold">공정 대시보드</p>

      <nav className="flex flex-wrap gap-0.5 lg:flex-col lg:flex-nowrap">
        <Link href="/dashboard" className={item("/dashboard", pathname === "/dashboard")} onClick={() => selectLine(null)}>
          전체 현황
        </Link>
        <Link href="/dashboard/lots" className={item("/dashboard/lots", pathname === "/dashboard/lots")}>
          로트 추적
        </Link>
      </nav>

      {GROUPS.map(({ title, items }) => (
        <nav key={title} className="flex flex-wrap gap-0.5 lg:flex-col lg:flex-nowrap">
          <p className="w-full px-2 text-xs text-muted">{title}</p>
          {items.map(({ order, slug, name, ready }) => {
            const label = `${order}. ${name}`;
            if (!ready) {
              return (
                <p key={slug} className="whitespace-nowrap px-2 py-1.5 text-sm text-muted/60">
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
      ))}

      <nav className="flex flex-wrap gap-0.5 lg:flex-col lg:flex-nowrap">
        <p className="w-full px-2 text-xs text-muted">관리</p>
        <Link href="/dashboard/equipment" className={item("/dashboard/equipment", pathname === "/dashboard/equipment")}>
          설비 관리
        </Link>
      </nav>
    </aside>
  );
}
