import type { ProcessDetail } from "@/lib/queries";

// 설비를 쓰는 순서대로 놓고, 설비마다 가장 최근 작업의 상태를 보여 준다
export default function StepFlow({ process }: { process: ProcessDetail }) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">단계별 설비 상태</h2>
      <ol className="flex flex-wrap gap-3">
        {process.equipment.map((e) => {
          const latest = e.runs.at(-1);
          const abnormal = process.alerts.some((a) => a.runId === latest?.id);
          const state = !latest ? "작업 없음" : latest.endedAt ? "완료" : "진행 중";
          return (
            <li
              key={e.id}
              className={`min-w-36 flex-1 rounded-xl border bg-panel px-4 py-3 ${abnormal ? "border-warn" : "border-line"}`}
            >
              <p className="text-sm text-muted">
                {e.order}. {e.step}
              </p>
              <p className="mt-1 font-bold">{e.name}</p>
              <p className="mt-2 text-sm text-muted">{latest?.lotNo ?? "-"}</p>
              <p className={`text-sm font-bold ${abnormal ? "text-warn" : "text-accent"}`}>
                {abnormal ? `⚠ 이상 · ${state}` : state}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
