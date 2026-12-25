import { Suspense } from "react";
import LotList from "@/components/lot/LotList";
import LotTimeline from "@/components/lot/LotTimeline";
import LotWafers from "@/components/lot/LotWafers";
import Notice from "@/components/Notice";
import PageBar, { Stat } from "@/components/PageBar";
import { getLotTrace, getSimulation } from "@/lib/queries";
import { lotState, RECIPE_NAMES } from "@/lib/sim/steps";

const TITLE = "로트 추적";

type LotsPageProps = PageProps<"/dashboard/lots">;

export default function LotsPage({ searchParams }: LotsPageProps) {
  return (
    <Suspense fallback={<PageBar title={TITLE} />}>
      <LotsContent searchParams={searchParams} />
    </Suspense>
  );
}

// 왼쪽에서 로트를 고르면 오른쪽에 투입부터 결과까지의 이력이 나온다
async function LotsContent({ searchParams }: Pick<LotsPageProps, "searchParams">) {
  const [{ lot: wanted }, sim] = await Promise.all([searchParams, getSimulation()]);
  const lots = [...(sim?.lots ?? [])].reverse();
  if (lots.length === 0) {
    return (
      <>
        <PageBar title={TITLE} />
        <Notice>아직 투입한 로트가 없어요. 전체 현황에서 재료를 투입해 주세요.</Notice>
      </>
    );
  }

  // 고른 로트가 없으면 가장 최근 로트를 보여 준다
  const lotNo = typeof wanted === "string" ? wanted : lots[0].lotNo;
  const trace = await getLotTrace(lotNo);
  const bad = trace !== null && trace.lot.defect !== null;

  return (
    <>
      <PageBar title={TITLE}>
        {trace && (
          <>
            <Stat label="로트" value={trace.lot.lotNo} />
            <Stat label="산화 방식" value={RECIPE_NAMES[trace.lot.recipe]} />
            <Stat label="지금" value={lotState(trace.lot)} warn={bad} />
            {trace.cause && <Stat label="원인 설비" value={trace.cause} warn />}
          </>
        )}
      </PageBar>
      <div className="grid min-h-0 flex-1 gap-2 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <LotList
          selected={lotNo}
          lots={lots.map((l) => ({
            lotNo: l.lotNo,
            recipe: RECIPE_NAMES[l.recipe],
            state: lotState(l),
            bad: l.defect !== null,
            done: l.status === "DONE",
          }))}
          className="max-h-64 lg:max-h-none"
        />
        {trace ? (
          <div className="flex min-h-0 min-w-0 flex-col gap-2">
            <LotTimeline trace={trace} className="lg:flex-1" />
            <LotWafers trace={trace} className="shrink-0 lg:max-h-[45%]" />
          </div>
        ) : (
          <Notice>{lotNo} 로트를 찾을 수 없어요. “처음부터”로 지웠을 수 있어요.</Notice>
        )}
      </div>
    </>
  );
}
