"use client";

import { useState } from "react";
import TrendChart, { type Signal } from "@/components/process/TrendChart";
import { rangeText } from "@/lib/status";

// 위의 종목 줄에서 신호를 고르면 아래 큰 차트가 바뀐다
export default function SignalBoard({ signals }: { signals: Signal[] }) {
  // 처음에는 이상이 있는 신호를 먼저 보여 준다
  const [selectedId, setSelectedId] = useState(
    () => (signals.find((s) => s.series.some((l) => l.abnormal)) ?? signals[0])?.id,
  );
  const [showTable, setShowTable] = useState(false);
  const selected = signals.find((s) => s.id === selectedId) ?? signals[0];
  if (!selected) return null;

  return (
    <section className="flex h-[26rem] min-h-0 min-w-0 flex-col rounded border border-line bg-panel lg:h-auto lg:flex-1">
      <div className="flex shrink-0 overflow-x-auto border-b border-line">
        {signals.map((s) => {
          const latest = s.series.at(-1);
          const bad = s.series.filter((l) => l.abnormal);
          return (
            <button
              key={s.id}
              aria-pressed={s.id === selected.id}
              onClick={() => setSelectedId(s.id)}
              className={`flex min-w-38 flex-1 items-center gap-1 border-b-2 px-2 py-1.5 text-left ${s.id === selected.id ? "border-accent bg-accent/10" : "border-transparent hover:bg-background/40"}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs text-muted">
                  {s.title}
                </span>
                <strong className="block whitespace-nowrap">
                  {latest?.points.at(-1)?.value ?? "-"}
                  <span className="text-xs font-normal text-muted"> {s.unit}</span>
                </strong>
                <span className={`block truncate text-xs ${bad.length > 0 ? "font-bold text-warn" : "text-muted"}`}>
                  {bad.length > 0 ? `⚠ 이상 ${s.by ?? "로트"} ${bad.length}개` : `정상 ${rangeText(s, "")}`}
                </span>
              </span>
              <Sparkline signal={s} />
            </button>
          );
        })}
        <button
          aria-pressed={showTable}
          onClick={() => setShowTable((prev) => !prev)}
          className="shrink-0 border-l border-line px-3 text-xs text-muted hover:text-foreground"
        >
          {showTable ? "차트" : "표"}
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {showTable ? <ValueTable signal={selected} /> : <TrendChart key={selected.id} {...selected} />}
      </div>
    </section>
  );
}

// 고르지 않은 신호도 흐름을 알 수 있게 하는 작은 선
function Sparkline({ signal }: { signal: Signal }) {
  const points = signal.series.flatMap((s) => s.points);
  if (points.length === 0) return null;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const maxMinute = Math.max(...points.map((p) => p.minute)) || 1;

  return (
    <svg viewBox="0 0 64 28" className="h-6 w-12 shrink-0 2xl:h-7 2xl:w-16" aria-hidden>
      {[...signal.series]
        .sort((a, b) => Number(a.abnormal) - Number(b.abnormal))
        .map((s) => (
          <polyline
            key={s.lotNo}
            points={s.points
              .map((p) => `${1 + (p.minute / maxMinute) * 62},${26 - ((p.value - min) / range) * 24}`)
              .join(" ")}
            fill="none"
            strokeWidth={s.abnormal ? 1.5 : 1}
            className={s.abnormal ? "stroke-warn" : "stroke-muted/50"}
          />
        ))}
    </svg>
  );
}

function ValueTable({ signal }: { signal: Signal }) {
  const minutes = [...new Set(signal.series.flatMap((s) => s.points.map((p) => p.minute)))].sort(
    (a, b) => a - b,
  );
  return (
    <table className="w-full text-left text-xs tabular-nums">
      <thead className="sticky top-0 bg-panel text-muted">
        <tr>
          <th className="px-3 py-1.5">경과</th>
          {signal.series.map((s) => (
            <th key={s.lotNo}>
              {s.lotNo} ({signal.unit})
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {minutes.map((m) => (
          <tr key={m} className="border-t border-line">
            <td className="px-3 py-1 text-muted">{m}분</td>
            {signal.series.map((s) => (
              <td key={s.lotNo}>{s.points.find((p) => p.minute === m)?.value ?? "-"}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
