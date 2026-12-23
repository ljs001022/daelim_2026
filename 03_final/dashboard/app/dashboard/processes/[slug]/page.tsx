import { Suspense } from "react";
import { notFound } from "next/navigation";
import Notice from "@/components/Notice";
import PageBar, { Stat } from "@/components/PageBar";
import AlertList from "@/components/process/AlertList";
import SignalBoard from "@/components/process/SignalBoard";
import SpecTable from "@/components/process/SpecTable";
import WaferTable from "@/components/process/WaferTable";
import FlowStrip from "@/components/sim/FlowStrip";
import SimControls from "@/components/sim/SimControls";
import { PROCESSES } from "@/lib/processes";
import { getProcessDetail, getSimulation, type ProcessDetail } from "@/lib/queries";
import { STEPS } from "@/lib/sim/steps";
import { summarize } from "@/lib/wafers";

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
  const title = `${info.order}. ${info.name}`;

  if (!info.ready) {
    return (
      <>
        <PageBar title={title} />
        <Notice>아직 준비 중인 공정이에요.</Notice>
      </>
    );
  }
  return (
    <Suspense fallback={<PageBar title={title} />}>
      <ProcessData slug={slug} title={title} />
    </Suspense>
  );
}

// 위에 공정 흐름, 왼쪽에 큰 차트와 웨이퍼 결과, 오른쪽에 이상 알림과 기준을 둔다
async function ProcessData({ slug, title }: { slug: string; title: string }) {
  const [process, sim] = await Promise.all([getProcessDetail(slug), getSimulation()]);
  if (!process) {
    return (
      <>
        <PageBar title={title} />
        <Notice>DB에 이 공정의 데이터가 없어요. npx prisma db seed로 예시 데이터를 넣어 주세요.</Notice>
      </>
    );
  }

  const summary = summarize(process);

  return (
    <>
      <PageBar title={title}>
        {sim && <SimControls sim={sim} />}
        <Stat label="최근 양품률" value={summary.yieldText} />
        <Stat label="불량 웨이퍼" value={`${summary.bad} / ${summary.total}장`} warn={summary.bad > 0} />
      </PageBar>
      {sim && <FlowStrip process={process} sim={sim} />}

      <div className="grid min-h-0 flex-1 gap-2 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          <SignalBoard signals={toSignals(process)} />
          <WaferTable
            parameters={process.parameters.filter((p) => p.kind === "RESULT")}
            wafers={summary.wafers}
            className="shrink-0 lg:max-h-[35%]"
          />
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          <AlertList processes={[process]} className="lg:max-h-[60%] lg:shrink-0" />
          <SpecTable parameters={process.parameters} className="lg:flex-1" />
        </div>
      </div>
    </>
  );
}

// 사전 신호 항목마다, 로트별 측정값을 작업 시작부터 지난 시간에 맞춰 늘어놓는다
function toSignals(process: ProcessDetail) {
  const order = STEPS.flatMap((s) => s.signals.map((signal) => signal.code));
  return process.parameters
    .filter((p) => p.kind === "SIGNAL")
    .sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code)) // 공정 순서대로
    .map((p) => ({
      id: p.id,
      title: p.name,
      unit: p.unit,
      step: p.step ?? "전체",
      lower: p.lower,
      upper: p.upper,
      series: [...process.runs]
        .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
        .flatMap((run) => {
          const points = run.readings
            .filter((r) => r.parameterId === p.id)
            .map((r) => ({
              minute: Math.round((r.measuredAt.getTime() - run.startedAt.getTime()) / 60_000),
              value: r.value,
            }));
          if (points.length === 0) return [];
          const abnormal = process.alerts.some((a) => a.runId === run.id && a.parameter.id === p.id);
          return [{ lotNo: run.lotNo, abnormal, points }];
        }),
    }));
}
