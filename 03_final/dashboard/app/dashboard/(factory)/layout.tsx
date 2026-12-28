import { Suspense } from "react";
import Notice from "@/components/Notice";
import PageBar, { Stat } from "@/components/PageBar";
import Factory from "@/components/sim/Factory";
import SimControls from "@/components/sim/SimControls";
import { PROCESSES } from "@/lib/processes";
import { getProcessDetail, getSimulation } from "@/lib/queries";

const TITLE = "반도체 공장";

// 공장 그림은 위에 그대로 있고, 구역을 누르면 아래(children)만 바뀐다
export default function FactoryLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<PageBar title={TITLE} />}>
        <FactoryTop />
      </Suspense>
      {children}
    </>
  );
}

async function FactoryTop() {
  const [sim, ...found] = await Promise.all([
    getSimulation(),
    ...PROCESSES.filter((p) => p.ready).map((p) => getProcessDetail(p.slug)),
  ]);
  const details = found.filter((p) => p !== null);
  if (!sim || details.length === 0) {
    return (
      <>
        <PageBar title={TITLE} />
        <Notice>DB에 공정 데이터가 없어요. npx prisma db seed로 기본 데이터를 넣어 주세요.</Notice>
      </>
    );
  }

  const badLots = new Set(details.flatMap((p) => p.alerts.filter((a) => a.current).map((a) => a.lotNo))).size;

  return (
    <>
      <PageBar title={TITLE}>
        <SimControls sim={sim} />
        <Stat label="이상 로트" value={`${badLots}개`} warn={badLots > 0} />
      </PageBar>
      <Factory processes={details} sim={sim} />
    </>
  );
}
