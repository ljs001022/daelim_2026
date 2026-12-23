import { Suspense } from "react";
import Notice from "@/components/Notice";
import PageBar, { Stat } from "@/components/PageBar";
import Panel from "@/components/Panel";
import DeleteButton from "@/components/equipment/DeleteButton";
import EquipmentForm from "@/components/equipment/EquipmentForm";
import { getEquipmentByProcess } from "@/lib/queries";

const TITLE = "설비 관리";

export default function EquipmentPage() {
  return (
    <Suspense fallback={<PageBar title={TITLE} />}>
      <EquipmentContent />
    </Suspense>
  );
}

async function EquipmentContent() {
  const processes = await getEquipmentByProcess();
  if (processes.length === 0) {
    return (
      <>
        <PageBar title={TITLE} />
        <Notice>DB에 공정이 없어요. npx prisma db seed로 예시 데이터를 넣어 주세요.</Notice>
      </>
    );
  }

  const all = processes.flatMap((p) => p.equipment);
  const abnormal = all.filter((e) => e.abnormal).length;

  return (
    <>
      <PageBar title={TITLE}>
        <Stat label="등록된 설비" value={`${all.length}대`} />
        <Stat label="작업 중" value={`${all.filter((e) => e.running).length}대`} />
        <Stat label="최근 작업 이상" value={`${abnormal}대`} warn={abnormal > 0} />
      </PageBar>

      <div className="grid min-h-0 flex-1 gap-2 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="공정별 설비" note="작업 기록이 있는 설비는 측정값을 지키기 위해 삭제할 수 없어요">
          <table className="w-full whitespace-nowrap text-left text-xs">
            <thead className="sticky top-0 bg-panel text-muted">
              <tr>
                <th className="px-3 py-1.5">공정</th>
                <th className="pr-3">사용 단계</th>
                <th className="pr-3">설비</th>
                <th className="pr-3">최근 로트</th>
                <th className="pr-3">상태</th>
                <th className="pr-3">관리</th>
              </tr>
            </thead>
            {processes.map((p) => (
              <tbody key={p.id} className="border-t border-line">
                {p.equipment.length === 0 && (
                  <tr>
                    <th className="px-3 py-1.5">
                      {p.order}. {p.name}
                    </th>
                    <td colSpan={5} className="text-muted">
                      등록된 설비 없음
                    </td>
                  </tr>
                )}
                {p.equipment.map((e, i) => {
                  const state = e.running ? "작업 중" : e.lotNo ? "완료" : "작업 없음";
                  return (
                    <tr key={e.id}>
                      {i === 0 && (
                        <th rowSpan={p.equipment.length} className="px-3 py-1.5 align-top">
                          {p.order}. {p.name}
                        </th>
                      )}
                      <td className="py-1.5 pr-3 text-muted">{e.step}</td>
                      <td className="pr-3 font-bold">{e.name}</td>
                      <td className="pr-3">{e.lotNo ?? "-"}</td>
                      <td className={`pr-3 font-bold ${e.abnormal ? "text-warn" : e.lotNo ? "text-accent" : "text-muted"}`}>
                        {e.abnormal ? `⚠ 이상 · ${state}` : state}
                      </td>
                      <td className="pr-3">
                        {e.runCount > 0 ? (
                          <span className="text-muted">작업 기록 {e.runCount}건</span>
                        ) : (
                          <DeleteButton id={e.id} name={e.name} />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </Panel>

        <Panel title="설비 등록" className="self-start">
          <EquipmentForm
            processes={processes.map((p) => ({
              id: p.id,
              order: p.order,
              name: p.name,
              steps: [...new Set(p.equipment.map((e) => e.step))],
            }))}
          />
        </Panel>
      </div>
    </>
  );
}
