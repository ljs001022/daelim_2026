"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";

export type TrendSeries = {
  lotNo: string;
  abnormal: boolean;
  points: { minute: number; value: number }[]; // minute: 작업 시작 뒤 지난 시간(분)
};

type TrendChartProps = {
  title: string;
  unit: string;
  step: string;
  lower: number | null;
  upper: number | null;
  series: TrendSeries[];
};

const W = 480;
const H = 230;
const PAD = { top: 22, right: 72, bottom: 30, left: 46 };

// 로트마다 선 하나. 이상 로트만 주황색으로 강조하고 점선으로 정상 범위를 표시한다
export default function TrendChart({ title, unit, step, lower, upper, series }: TrendChartProps) {
  const [active, setActive] = useState<number | null>(null);

  const points = series.flatMap((s) => s.points);
  const minutes = [...new Set(points.map((p) => p.minute))].sort((a, b) => a - b);
  if (minutes.length === 0) {
    return (
      <article className="rounded-xl border border-line bg-panel px-5 py-4 text-muted">
        {title}: 측정값이 없어요.
      </article>
    );
  }

  const limits = [
    { name: "상한", value: upper },
    { name: "하한", value: lower },
  ].filter((l): l is { name: string; value: number } => l.value !== null);

  const values = [...points.map((p) => p.value), ...limits.map((l) => l.value)];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const margin = (max - min) * 0.12 || 1;
  const maxMinute = minutes.at(-1)! || 1;

  const x = (minute: number) => PAD.left + (minute / maxMinute) * (W - PAD.left - PAD.right);
  const y = (value: number) =>
    H - PAD.bottom - ((value - min + margin) / (max - min + margin * 2)) * (H - PAD.top - PAD.bottom);

  const digits = max - min < 1 ? 2 : 1;
  const ticks = [min, (min + max) / 2, max];
  const hasNormal = series.some((s) => !s.abnormal);
  const hasAbnormal = series.some((s) => s.abnormal);
  const activeMinute = active === null ? null : minutes[active];

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * W;
    let nearest = 0;
    minutes.forEach((m, i) => {
      if (Math.abs(x(m) - px) < Math.abs(x(minutes[nearest]) - px)) nearest = i;
    });
    setActive(nearest);
  }

  function onKeyDown(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    setActive((prev) => Math.min(minutes.length - 1, Math.max(0, (prev ?? -1) + move)));
  }

  return (
    <article className="rounded-xl border border-line bg-panel px-5 py-4">
      <h3 className="font-bold">
        {title} <span className="text-sm font-normal text-muted">({unit}) · {step} 단계</span>
      </h3>
      <p className="mt-1 flex gap-4 text-xs text-muted">
        {hasAbnormal && (
          <span className="flex items-center gap-1.5">
            <i className="h-0.5 w-4 bg-warn" /> 이상 로트
          </span>
        )}
        {hasNormal && (
          <span className="flex items-center gap-1.5">
            <i className="h-0.5 w-4 bg-muted" /> 정상 로트
          </span>
        )}
      </p>

      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mt-2 w-full touch-pan-y tabular-nums"
          role="img"
          aria-label={`${title} 추이. 좌우 화살표 키로 시점을 옮길 수 있고, 같은 값이 아래 표에 있습니다.`}
          tabIndex={0}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((prev) => prev ?? minutes.length - 1)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="stroke-line" />
              <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-muted text-[11px]">
                {t.toFixed(digits)}
              </text>
            </g>
          ))}
          {limits.map((l) => (
            <g key={l.name}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(l.value)}
                y2={y(l.value)}
                strokeWidth={1.5}
                strokeDasharray="6 4"
                className="stroke-foreground/60"
              />
              <text x={W - PAD.right + 6} y={y(l.value) + 4} className="fill-foreground text-[11px]">
                {l.name} {l.value}
              </text>
            </g>
          ))}
          {[0, maxMinute].map((m) => (
            <text
              key={m}
              x={x(m)}
              y={H - 8}
              textAnchor={m === 0 ? "start" : "end"}
              className="fill-muted text-[11px]"
            >
              {m === 0 ? "작업 시작" : `${m}분 뒤`}
            </text>
          ))}

          {activeMinute !== null && (
            <line
              x1={x(activeMinute)}
              x2={x(activeMinute)}
              y1={PAD.top}
              y2={H - PAD.bottom}
              className="stroke-muted"
            />
          )}

          {/* 이상 로트를 마지막에 그려서 다른 선에 가려지지 않게 한다 */}
          {[...series]
            .sort((a, b) => Number(a.abnormal) - Number(b.abnormal))
            .map((s) => {
              const last = s.points.at(-1);
              if (!last) return null;
              return (
                <g key={s.lotNo}>
                  <polyline
                    points={s.points.map((p) => `${x(p.minute)},${y(p.value)}`).join(" ")}
                    fill="none"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    className={s.abnormal ? "stroke-warn" : "stroke-muted/60"}
                  />
                  {s.abnormal && (
                    <>
                      <circle
                        cx={x(last.minute)}
                        cy={y(last.value)}
                        r={5}
                        strokeWidth={2}
                        className="fill-warn stroke-panel"
                      />
                      <text
                        x={x(last.minute) + 9}
                        y={y(last.value) + 4}
                        className="fill-foreground text-[11px] font-bold"
                      >
                        {s.lotNo}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
        </svg>

        {activeMinute !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-background px-3 py-2 text-xs"
            style={
              x(activeMinute) > W / 2
                ? { right: `${100 - (x(activeMinute) / W) * 100 + 2}%` }
                : { left: `${(x(activeMinute) / W) * 100 + 2}%` }
            }
          >
            <p className="text-muted">{activeMinute}분 뒤</p>
            {series.map((s) => {
              const point = s.points.find((p) => p.minute === activeMinute);
              if (!point) return null;
              return (
                <p key={s.lotNo} className="flex items-center gap-2 whitespace-nowrap">
                  <i className={`h-0.5 w-3 ${s.abnormal ? "bg-warn" : "bg-muted"}`} />
                  <strong>
                    {point.value}
                    {unit}
                  </strong>
                  <span className="text-muted">{s.lotNo}</span>
                </p>
              );
            })}
          </div>
        )}
      </div>

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">표로 보기</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full text-left tabular-nums">
            <thead>
              <tr className="border-b border-line text-muted">
                <th className="py-1 pr-3">경과</th>
                {series.map((s) => (
                  <th key={s.lotNo} className="pr-3">
                    {s.lotNo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {minutes.map((m) => (
                <tr key={m} className="border-b border-line">
                  <td className="py-1 pr-3 text-muted">{m}분</td>
                  {series.map((s) => (
                    <td key={s.lotNo}>{s.points.find((p) => p.minute === m)?.value ?? "-"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </article>
  );
}
