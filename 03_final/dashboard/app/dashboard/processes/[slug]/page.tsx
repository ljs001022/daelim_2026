import { Suspense } from "react";
import { notFound } from "next/navigation";
import Clock from "@/components/Clock";
import KpiCard from "@/components/KpiCard";
import AlertList from "@/components/process/AlertList";
import SpecTable from "@/components/process/SpecTable";
import StepFlow from "@/components/process/StepFlow";
import TrendChart from "@/components/process/TrendChart";
import WaferTable from "@/components/process/WaferTable";
import { PROCESSES } from "@/lib/processes";
import { getProcessDetail } from "@/lib/queries";
import { groupByWafer } from "@/lib/wafers";

export function generateStaticParams() {
  return PROCESSES.map(({ slug }) => ({ slug }));
}

type ProcessPageProps = PageProps<"/dashboard/processes/[slug]">;

export default function ProcessPage({ params }: ProcessPageProps) {
  return (
    <Suspense fallback={<p className="text-muted">공정 정보를 불러오는 중...</p>}>
      <ProcessContent params={params} />
    </Suspense>
  );
}

async function ProcessContent({ params }: Pick<ProcessPageProps, "params">) {
  const { slug } = await params;
  const info = PROCESSES.find((p) => p.slug === slug);
  if (!info) notFound();

  return (
    <>
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          공정 {info.order}. {info.name}
        </h1>
        <Clock />
      </header>
      {info.ready ? (
        <Suspense fallback={<p className="text-muted">측정값을 불러오는 중...</p>}>
          <ProcessData slug={slug} />
        </Suspense>
      ) : (
        <Notice>아직 준비 중인 공정이에요.</Notice>
      )}
    </>
  );
}

// DB를 읽는 부분. 위의 제목은 먼저 보이고 이 부분은 준비되는 대로 채워진다
async function ProcessData({ slug }: { slug: string }) {
  const process = await getProcessDetail(slug);
  if (!process) {
    return <Notice>DB에 이 공정의 데이터가 없어요. npx prisma db seed로 예시 데이터를 넣어 주세요.</Notice>;
  }

  const wafers = groupByWafer(process);
  const good = wafers.filter((w) => !w.abnormal).length;
  const badLots = new Set(process.alerts.map((a) => a.lotNo)).size;
  const running = process.runs.filter((r) => r.endedAt === null).length;
  const signals = process.parameters.filter((p) => p.kind === "SIGNAL");
  const results = process.parameters.filter((p) => p.kind === "RESULT");

  return (
    <>
      <AlertList alerts={process.alerts} />

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          title={`양품률 (${good} / ${wafers.length}장)`}
          value={wafers.length > 0 ? `${((good / wafers.length) * 100).toFixed(1)}%` : "-"}
        />
        <KpiCard title="불량 웨이퍼" value={`${wafers.length - good}장`} warn={good < wafers.length} />
        <KpiCard title="이상 로트" value={`${badLots}개`} warn={badLots > 0} />
        <KpiCard title="진행 중인 작업" value={`${running}건`} />
      </section>

      <StepFlow process={process} />

      <section>
        <h2 className="mb-3 text-lg font-bold">
          불량 전에 볼 수 있는 신호
          <span className="ml-2 text-sm font-normal text-muted">점선은 정상 범위</span>
        </h2>
        <div className="grid gap-4 xl:grid-cols-2">
          {signals.map((p) => (
            <TrendChart
              key={p.id}
              title={p.name}
              unit={p.unit}
              step={p.step ?? "전체"}
              lower={p.lower}
              upper={p.upper}
              series={process.runs.flatMap((run) => {
                const points = run.readings
                  .filter((r) => r.parameterId === p.id)
                  .map((r) => ({
                    minute: Math.round((r.measuredAt.getTime() - run.startedAt.getTime()) / 60_000),
                    value: r.value,
                  }));
                if (points.length === 0) return [];
                const abnormal = process.alerts.some(
                  (a) => a.runId === run.id && a.parameter.id === p.id,
                );
                return [{ lotNo: run.lotNo, abnormal, points }];
              })}
            />
          ))}
        </div>
      </section>

      <WaferTable parameters={results} wafers={wafers} />
      <SpecTable parameters={process.parameters} />
    </>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-dashed border-line bg-panel px-6 py-10 text-center text-muted">
      {children}
    </section>
  );
}
