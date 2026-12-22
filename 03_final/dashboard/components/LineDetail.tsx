"use client";

import { useEffect, useState } from "react";
import KpiCard from "@/components/KpiCard";
import { initialLines, nextTick, TEMP_LIMIT, type Line } from "@/lib/mock";
import { useDashboardStore } from "@/lib/store";

// 라인 하나의 수율과 온도를 1초마다 보여 준다
export default function LineDetail({ lineId }: { lineId: number }) {
  const [lines, setLines] = useState<Line[]>(initialLines);
  const selectLine = useDashboardStore((s) => s.selectLine);

  // 주소로 바로 들어와도 선택된 라인이 맞게 저장되도록
  useEffect(() => {
    selectLine(lineId);
  }, [lineId, selectLine]);

  useEffect(() => {
    const timer = setInterval(() => setLines((prev) => nextTick(prev)), 1000);
    return () => clearInterval(timer);
  }, []);

  const line = lines.find((l) => l.id === lineId)!;
  const isAlarm = line.temp > TEMP_LIMIT;

  return (
    <section className="grid grid-cols-3 gap-4">
      <KpiCard title="수율" value={`${line.yield.toFixed(1)}%`} />
      <KpiCard title="온도" value={`${line.temp.toFixed(1)}℃`} warn={isAlarm} />
      <KpiCard title="상태" value={isAlarm ? "온도 초과" : "정상"} warn={isAlarm} />
    </section>
  );
}
