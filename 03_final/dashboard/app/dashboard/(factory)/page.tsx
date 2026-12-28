import { Suspense } from "react";
import AlertList from "@/components/process/AlertList";
import LotMatrix from "@/components/process/LotMatrix";
import { PROCESSES } from "@/lib/processes";
import { getProcessDetail, getSimulation } from "@/lib/queries";

// 공정을 고르지 않았을 때 공장 그림 아래에 나오는 전체 현황
export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="text-xs text-muted">전체 현황을 불러오는 중...</p>}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const [sim, ...found] = await Promise.all([
    getSimulation(),
    ...PROCESSES.filter((p) => p.ready).map((p) => getProcessDetail(p.slug)),
  ]);
  const details = found.filter((p) => p !== null);
  if (!sim || details.length === 0) return null; // 안내는 공장 자리에 나온다

  return (
    <div className="grid min-h-44 flex-1 gap-2 lg:grid-cols-[minmax(0,1fr)_17rem]">
      <LotMatrix processes={details} lots={sim.lots} />
      <AlertList processes={details} />
    </div>
  );
}
