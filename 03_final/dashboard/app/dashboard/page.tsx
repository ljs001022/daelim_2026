import { Fragment, Suspense } from "react";
import Link from "next/link";
import Notice from "@/components/Notice";
import PageBar, { Stat } from "@/components/PageBar";
import AlertList from "@/components/process/AlertList";
import LotMatrix from "@/components/process/LotMatrix";
import StepFlow from "@/components/process/StepFlow";
import { PROCESSES } from "@/lib/processes";
import { getProcessDetail } from "@/lib/queries";
import { summarize } from "@/lib/wafers";

const TITLE = "전공정 전체 현황";

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageBar title={TITLE} />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const found = await Promise.all(
    PROCESSES.filter((p) => p.ready).map((p) => getProcessDetail(p.slug)),
  );
  const details = found.filter((p) => p !== null);
  if (details.length === 0) {
    return (
      <>
        <PageBar title={TITLE} />
        <Notice>DB에 공정 데이터가 없어요. npx prisma db seed로 예시 데이터를 넣어 주세요.</Notice>
      </>
    );
  }

  const summaries = new Map(details.map((p) => [p.slug, summarize(p)]));
  const sum = (key: "bad" | "badLots" | "running") =>
    [...summaries.values()].reduce((total, s) => total + s[key], 0);
  const alerts = details
    .flatMap((p) => p.alerts)
    .sort((a, b) => b.firstAt.getTime() - a.firstAt.getTime());

  return (
    <>
      <PageBar title={TITLE}>
        <Stat label="이상 로트" value={`${sum("badLots")}개`} warn={sum("badLots") > 0} />
        <Stat label="불량 웨이퍼" value={`${sum("bad")}장`} warn={sum("bad") > 0} />
        <Stat label="진행 중" value={`${sum("running")}건`} />
      </PageBar>

      {/* 공정 순서대로 한 줄. 누르면 공정 화면으로 간다 */}
      <nav aria-label="공정 흐름" className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {PROCESSES.map((p) => {
          const summary = summaries.get(p.slug);
          const title = (
            <span className="block truncate text-sm font-bold">
              {p.order}. {p.name}
            </span>
          );
          if (!summary) {
            return (
              <div key={p.slug} className="rounded border border-dashed border-line px-3 py-2 text-muted">
                {title}
                <span className="text-xs">준비 중</span>
              </div>
            );
          }
          const bad = summary.badLots > 0;
          return (
            <Link
              key={p.slug}
              href={`/dashboard/processes/${p.slug}`}
              className={`rounded border bg-panel px-3 py-2 hover:bg-accent/10 ${bad ? "border-warn" : "border-line"}`}
            >
              {title}
              <span className="text-xs text-muted">
                양품률 <strong className="text-accent">{summary.yieldText}</strong>{" "}
                {bad && <strong className="text-warn">⚠ 이상 {summary.badLots}</strong>}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="grid min-h-0 flex-1 gap-2 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-h-0 min-w-0 flex-col gap-2">
          {details.map((p) => (
            <Fragment key={p.id}>
              <LotMatrix process={p} className="lg:flex-1" />
              <StepFlow process={p} className="lg:flex-1" />
            </Fragment>
          ))}
        </div>
        <AlertList alerts={alerts} />
      </div>
    </>
  );
}
