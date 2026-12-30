import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import Notice from "@/components/Notice";
import { Stat } from "@/components/PageBar";
import AlertList from "@/components/process/AlertList";
import ChipMaps from "@/components/process/ChipMaps";
import OxideTable from "@/components/process/OxideTable";
import PhotoTable from "@/components/process/PhotoTable";
import ResultTable from "@/components/process/ResultTable";
import SignalBoard from "@/components/process/SignalBoard";
import SpecTable from "@/components/process/SpecTable";
import WaferTable from "@/components/process/WaferTable";
import FactoryLine from "@/components/sim/FactoryLine";
import { PROCESSES } from "@/lib/processes";
import { getChipMaps, getProcessDetail, getSimulation, getWaferValues, type ProcessDetail } from "@/lib/queries";
import { STEPS } from "@/lib/sim/steps";
import { isAbnormal } from "@/lib/status";
import { summarize } from "@/lib/wafers";

export function generateStaticParams() {
  return PROCESSES.map(({ slug }) => ({ slug }));
}

// 결과표의 제목과, 결과에 영향을 준 앞 공정의 측정값
const RESULT_TABLES: Record<string, { title: string; before?: { title: string; code: string } }> = {
  etch: { title: "깎기 검사 결과", before: { title: "공정 2 산화막 nm", code: "ox_thickness" } },
  deposition: { title: "막·저항 검사 결과" },
  metal: { title: "배선 검사 결과", before: { title: "공정 5 막 두께 nm", code: "film_thickness" } },
  packaging: { title: "최종 검사 결과", before: { title: "공정 7 놓친 불량 %", code: "eds_escape" } },
};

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
    return <Notice>{title}: 아직 준비 중인 공정이에요.</Notice>;
  }
  return <ProcessData slug={slug} title={title} />;
}

// 공장 그림 아래에 나오는 공정 하나의 대시보드. 위에 설비 라인, 왼쪽에 큰 차트와 웨이퍼 결과, 오른쪽에 이상 알림과 기준을 둔다
async function ProcessData({ slug, title }: { slug: string; title: string }) {
  const table = RESULT_TABLES[slug];
  const [process, sim, values, maps] = await Promise.all([
    getProcessDetail(slug),
    getSimulation(),
    table?.before ? getWaferValues(table.before.code) : null,
    slug === "eds" ? getChipMaps() : null,
  ]);
  if (!process) {
    return <Notice>DB에 이 공정의 데이터가 없어요. npx prisma db seed로 기본 데이터를 넣어 주세요.</Notice>;
  }

  const summary = summarize(process);

  return (
    <>
      <header className="flex shrink-0 flex-wrap items-baseline gap-x-6 px-1">
        <h2 className="font-bold">{title}</h2>
        <Stat label="최근 양품률" value={summary.yieldText} />
        <Stat label="불량 웨이퍼" value={`${summary.bad} / ${summary.total}장`} warn={summary.bad > 0} />
        <Link href="/dashboard" scroll={false} className="ml-auto text-xs text-muted hover:text-accent">
          ✕ 전체 현황으로
        </Link>
      </header>
      {sim && <FactoryLine process={process} sim={sim} />}

      <div className="grid min-h-0 flex-1 gap-2 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          <SignalBoard signals={toSignals(process)} />
          {maps ? (
            <ChipMaps process={process} maps={maps} className="shrink-0 lg:max-h-[50%]" />
          ) : slug === "oxidation" ? (
            <OxideTable process={process} className="shrink-0 lg:max-h-[35%]" />
          ) : slug === "photo" ? (
            <PhotoTable process={process} className="shrink-0 lg:max-h-[35%]" />
          ) : table ? (
            <ResultTable
              process={process}
              title={table.title}
              before={table.before && values ? { title: table.before.title, values } : undefined}
              className="shrink-0 lg:max-h-[35%]"
            />
          ) : (
            <WaferTable
              parameters={process.parameters.filter((p) => p.kind === "RESULT")}
              wafers={summary.wafers}
              className="shrink-0 lg:max-h-[35%]"
            />
          )}
        </div>
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          <AlertList processes={[process]} className="lg:flex-1" />
          <SpecTable parameters={process.parameters} />
        </div>
      </div>
    </>
  );
}

const DASHES: Record<string, string | undefined> = { 중앙: "8 4", 출구: "2 4" };

// 사전 신호 항목마다, 로트별 측정값을 그 단계를 시작한 뒤 지난 시간에 맞춰 늘어놓는다.
// 위치마다 재는 항목(확산로 온도)은 가장 최근 로트의 위치별 값을 견준다
function toSignals(process: ProcessDetail) {
  const order = STEPS.flatMap((s) => s.signals.map((signal) => signal.code));
  return process.parameters
    .filter((p) => p.kind === "SIGNAL")
    .sort((a, b) => order.indexOf(a.code) - order.indexOf(b.code)) // 공정 순서대로
    .map((p) => {
      const runs = [...process.runs]
        .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())
        // 데우고 식히는 동안의 값은 판정하지 않으므로 차트에서도 뺀다
        .map((run) => ({
          ...run,
          readings: run.readings.filter((r) => r.parameterId === p.id && (p.step === null || r.step === p.step)),
        }))
        .filter((run) => run.readings.length > 0);
      const latest = runs.at(-1);
      const byPosition = latest?.readings.some((r) => r.position !== null);
      const lines = byPosition
        ? [...new Set(latest!.readings.map((r) => r.position ?? ""))].map((position) => ({
            name: position,
            dash: DASHES[position],
            readings: latest!.readings.filter((r) => r.position === position),
          }))
        : runs.map((run) => ({
            name: run.attempt > 0 ? `${run.lotNo} ${run.attempt + 1}차` : run.lotNo,
            dash: undefined,
            readings: run.readings,
          }));
      return {
        id: p.id,
        title: p.name,
        unit: p.unit,
        step: p.step ?? "전체",
        lower: p.lower,
        upper: p.upper,
        by: byPosition ? "위치" : undefined,
        note: byPosition ? `${latest!.lotNo} 위치별 온도` : undefined,
        series: lines.map(({ name, dash, readings }) => ({
          lotNo: name,
          dash,
          abnormal: readings.some((r) => isAbnormal(p, r)),
          points: readings.map((r) => ({
            minute: Math.round((r.measuredAt.getTime() - readings[0].measuredAt.getTime()) / 60_000),
            value: r.value,
          })),
        })),
      };
    });
}
