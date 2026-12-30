"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

export type Signal = {
  id: number;
  title: string;
  unit: string;
  step: string;
  lower: number | null;
  upper: number | null;
  by?: string; // 선 하나가 무엇인지. 없으면 로트
  note?: string; // 어느 로트의 값인지 따로 적을 때
  series: {
    lotNo: string; // 선의 이름
    dash?: string; // 선 모양. 위치별 선을 색 없이도 구분할 때
    abnormal: boolean;
    points: { minute: number; value: number }[]; // minute: 작업 시작 뒤 지난 시간(분)
  }[];
};

const PAD = { top: 12, right: 56, bottom: 22, left: 8 };

// 눈금을 1, 2, 5 단위의 깔끔한 숫자로 나눈다
function niceTicks(min: number, max: number, count: number) {
  const rough = (max - min) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const size = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough)!;
  const ticks: number[] = [];
  for (let i = Math.ceil(min / size); i * size <= max; i++) ticks.push(i * size);
  return { ticks, digits: Math.max(0, -Math.floor(Math.log10(size))) };
}

// 칸을 가득 채우는 큰 차트. 이상 로트만 주황색으로 강조하고 정상 범위 밖은 옅게 칠한다
export default function TrendChart({ title, unit, step, note, lower, upper, series }: Signal) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 320 });
  const [active, setActive] = useState<number | null>(null);

  // 칸의 크기가 바뀌면 차트도 다시 그린다
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ w: width, h: height });
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const points = series.flatMap((s) => s.points);
  const minutes = [...new Set(points.map((p) => p.minute))].sort((a, b) => a - b);
  if (minutes.length === 0) return <p className="p-3 text-sm text-muted">측정값이 없어요.</p>;

  const limits = [
    { name: "상한", value: upper },
    { name: "하한", value: lower },
  ].filter((l): l is { name: string; value: number } => l.value !== null);

  const values = [...points.map((p) => p.value), ...limits.map((l) => l.value)];
  const margin = (Math.max(...values) - Math.min(...values)) * 0.12 || 1;
  const min = Math.min(...values) - margin;
  const max = Math.max(...values) + margin;
  const maxMinute = minutes.at(-1)! || 1;

  const { w, h } = size;
  const right = w - PAD.right;
  const bottom = h - PAD.bottom;
  const x = (minute: number) => PAD.left + (minute / maxMinute) * (right - PAD.left - 12);
  const y = (value: number) => bottom - ((value - min) / (max - min)) * (bottom - PAD.top);

  const { ticks, digits } = niceTicks(min, max, Math.max(3, Math.floor(h / 60)));
  const timeTicks = niceTicks(0, maxMinute, Math.max(3, Math.floor(w / 130))).ticks;
  const newestAbnormal = series.filter((s) => s.abnormal).at(-1); // 축의 값 표시는 겹치지 않게 최근 로트만
  const activeMinute = active === null ? null : minutes[active];

  // 위쪽 값 목록은 한 줄만 쓴다. 이상이 있는 선, 최근 선부터 들어가는 만큼 적고 나머지는 개수만 알린다
  const shortName = (name: string) => name.replace("LOT-", "");
  const listed = [...series].reverse().sort((a, b) => Number(b.abnormal) - Number(a.abnormal));
  const longest = Math.max(...series.flatMap((s) => s.points.map((p) => shortName(s.lotNo).length + String(p.value).length)));
  const room = Math.max(1, Math.floor((w - (note ? 290 : 120)) / (42 + longest * 8)));

  // 선 끝의 이름은 최근 로트부터 적고, 앞서 적은 이름과 겹치면 뺀다
  const labels: { lotNo: string; y: number }[] = [];
  for (const s of [...series].reverse()) {
    const last = s.points.at(-1);
    if (!s.abnormal || !last) continue;
    const at = Math.max(PAD.top, y(last.value) - 9);
    if (labels.every((l) => Math.abs(l.y - at) >= 13)) labels.push({ lotNo: s.lotNo, y: at });
  }
  // 차트가 낮아 하한 글자가 시간축의 첫 글자(시작)와 겹치면 첫 글자를 뺀다
  const startShown = lower === null || y(lower) + 16 < bottom;

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left;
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
    setActive((prev) => Math.min(minutes.length - 1, Math.max(0, (prev ?? minutes.length) + move)));
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* 주식 차트의 시세 줄처럼, 가리킨 시점의 값을 위쪽 한 줄에 보여 준다 */}
      <p className="flex shrink-0 gap-x-4 overflow-hidden whitespace-nowrap px-3 pt-1.5 text-xs tabular-nums">
        <span className="shrink-0 text-muted">{activeMinute === null ? "마지막 값" : `${activeMinute}분 뒤`}</span>
        {note && <span>{note}</span>}
        {listed.slice(0, room).map((s) => {
          const point =
            activeMinute === null
              ? s.points.at(-1)
              : s.points.find((p) => p.minute === activeMinute);
          return (
            <span key={s.lotNo} className="flex items-center gap-1.5">
              <svg viewBox="0 0 24 4" className="h-1 w-6" aria-hidden>
                <line x2={24} y1={2} y2={2} strokeWidth={2} strokeDasharray={s.dash} className={s.abnormal ? "stroke-warn" : "stroke-muted"} />
              </svg>
              <span className="text-muted">{shortName(s.lotNo)}</span>
              <strong>{point?.value ?? "-"}</strong>
            </span>
          );
        })}
        {listed.length > room && (
          <span className="text-muted" title="표 버튼을 누르면 모두 볼 수 있어요">
            외 {listed.length - room}개
          </span>
        )}
      </p>

      <div ref={boxRef} className="relative min-h-0 flex-1 overflow-hidden">
        <svg
          width={w}
          height={h}
          className="absolute inset-0 touch-pan-y text-[11px] tabular-nums"
          role="img"
          aria-label={`${title} 추이. 좌우 화살표 키로 시점을 옮길 수 있고, 표 버튼을 누르면 같은 값을 표로 볼 수 있습니다.`}
          tabIndex={0}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          {upper !== null && (
            <rect x={PAD.left} y={PAD.top} width={right - PAD.left} height={Math.max(0, y(upper) - PAD.top)} className="fill-warn/5" />
          )}
          {lower !== null && (
            <rect x={PAD.left} y={y(lower)} width={right - PAD.left} height={Math.max(0, bottom - y(lower))} className="fill-warn/5" />
          )}

          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={right} y1={y(t)} y2={y(t)} className="stroke-line" />
              <text x={right + 6} y={y(t) + 4} className="fill-muted">
                {t.toFixed(digits)}
              </text>
            </g>
          ))}
          {timeTicks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={PAD.top} y2={bottom} className="stroke-line" />
              <text x={x(t)} y={h - 7} textAnchor={t === 0 ? "start" : "middle"} className="fill-muted">
                {t > 0 ? `${t}분` : startShown && `${step} 시작`}
              </text>
            </g>
          ))}

          {limits.map((l) => (
            <g key={l.name}>
              <line
                x1={PAD.left}
                x2={right}
                y1={y(l.value)}
                y2={y(l.value)}
                strokeWidth={1.5}
                strokeDasharray="6 4"
                className="stroke-foreground/60"
              />
              <text
                x={PAD.left + 6}
                y={y(l.value) + (l.name === "상한" ? -5 : 14)}
                className="fill-foreground"
              >
                {l.name} {l.value}
                {unit}
              </text>
            </g>
          ))}

          {activeMinute !== null && (
            <line x1={x(activeMinute)} x2={x(activeMinute)} y1={PAD.top} y2={bottom} className="stroke-muted" />
          )}

          {/* 이상 로트를 마지막에 그려서 다른 선에 가려지지 않게 한다 */}
          {[...series]
            .sort((a, b) => Number(a.abnormal) - Number(b.abnormal))
            .map((s) => {
              const last = s.points.at(-1);
              if (!last) return null;
              const marked = s.points.find((p) => p.minute === activeMinute);
              return (
                <g key={s.lotNo}>
                  <polyline
                    points={s.points.map((p) => `${x(p.minute)},${y(p.value)}`).join(" ")}
                    fill="none"
                    strokeWidth={2}
                    strokeDasharray={s.dash}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    className={s.abnormal ? "stroke-warn" : "stroke-muted/60"}
                  />
                  {marked && (
                    <circle
                      cx={x(marked.minute)}
                      cy={y(marked.value)}
                      r={4}
                      strokeWidth={2}
                      className={`stroke-panel ${s.abnormal ? "fill-warn" : "fill-muted"}`}
                    />
                  )}
                  {s.abnormal && (
                    <>
                      {labels
                        .filter((l) => l.lotNo === s.lotNo)
                        .map((l) => (
                          <text key={l.lotNo} x={x(last.minute)} y={l.y} textAnchor="end" className="fill-foreground font-bold">
                            {s.lotNo}
                          </text>
                        ))}
                      {s === newestAbnormal && (
                        <>
                          <rect x={right + 1} y={y(last.value) - 9} width={PAD.right - 4} height={18} rx={2} className="fill-warn" />
                          <text x={right + 6} y={y(last.value) + 4} className="fill-background font-bold">
                            {last.value}
                          </text>
                        </>
                      )}
                    </>
                  )}
                </g>
              );
            })}
        </svg>
      </div>
    </div>
  );
}
