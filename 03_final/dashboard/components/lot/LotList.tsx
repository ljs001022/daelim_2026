"use client";

import Link from "next/link";
import { useState } from "react";
import { lotHref } from "@/components/lot/LotLink";
import Panel from "@/components/Panel";

type LotListProps = {
  lots: { lotNo: string; recipe: string; state: string; bad: boolean; done: boolean }[];
  selected: string;
  className?: string;
};

// 투입한 로트 전체. 번호나 상태로 좁혀 볼 수 있다
export default function LotList({ lots, selected, className }: LotListProps) {
  const [query, setQuery] = useState("");
  const word = query.trim().toLowerCase();
  const shown = lots.filter((l) => `${l.lotNo} ${l.recipe} ${l.state}`.toLowerCase().includes(word));

  return (
    <Panel title="로트" note={`${lots.length}개 · 최근 로트부터`} className={className}>
      <div className="sticky top-0 bg-panel p-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="로트 찾기"
          placeholder="번호나 상태로 찾기 (예: W03, 불량)"
          className="w-full rounded border border-line bg-background px-2 py-1 text-xs"
        />
      </div>
      {shown.length === 0 && <p className="px-3 py-2 text-xs text-muted">찾는 로트가 없어요.</p>}
      <ul className="divide-y divide-line">
        {shown.map((l) => (
          <li key={l.lotNo}>
            <Link
              href={lotHref(l.lotNo)}
              aria-current={l.lotNo === selected ? "true" : undefined}
              className={`flex items-baseline gap-2 px-3 py-1.5 text-xs ${l.lotNo === selected ? "bg-accent/15" : "hover:bg-background/40"}`}
            >
              <strong className="text-sm">{l.lotNo}</strong>
              <span className="text-muted">{l.recipe}</span>
              <span className={`ml-auto truncate font-bold ${l.bad ? "text-warn" : l.done ? "text-accent" : ""}`}>
                {l.state}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
