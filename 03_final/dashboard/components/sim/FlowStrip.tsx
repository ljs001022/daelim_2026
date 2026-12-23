import EquipmentActions from "@/components/sim/EquipmentActions";
import type { ProcessDetail, SimulationDetail } from "@/lib/queries";
import { STEPS } from "@/lib/sim/steps";

type FlowStripProps = { process: ProcessDetail; sim: SimulationDetail };

// 로트가 왼쪽에서 오른쪽으로 설비를 지나가는 모습
export default function FlowStrip({ process, sim }: FlowStripProps) {
  const lots = new Map(sim.lots.map((l) => [l.lotNo, l]));
  const done = sim.lots.filter((l) => l.status === "DONE");
  const bad = done.filter((l) => l.defect !== null).length;

  return (
    <section
      aria-label="공정 흐름"
      className="flex shrink-0 gap-1.5 overflow-x-auto rounded border border-line bg-panel p-1.5 text-xs"
    >
      {STEPS.map((step, index) => {
        if (step.process !== process.slug) return null;
        const waiting = sim.lots.filter((l) => l.status === "WAITING" && l.step === index);
        return (
          <div key={step.name} className="flex min-w-36 flex-1 flex-col gap-1">
            <p className="flex justify-between gap-2 px-1 text-muted">
              <span className="whitespace-nowrap">
                {index + 1}. {step.name} ▸
              </span>
              {waiting.length > 0 && (
                <span className="truncate" title={waiting.map((l) => l.lotNo).join(", ")}>
                  대기 {waiting.length}
                </span>
              )}
            </p>
            {process.equipment
              .filter((e) => e.step === step.name)
              .map((e) => {
                const run = e.runs.find((r) => r.endedAt === null);
                const lot = run && lots.get(run.lotNo);
                const progress = run ? Math.min(100, (run.doneMinutes / step.minutes) * 100) : 0;
                const look = {
                  NORMAL: "border-line",
                  FAULT: "border-warn bg-warn/15",
                  REPAIR: "border-dashed border-muted",
                }[e.status];
                return (
                  <div key={e.id} className={`flex flex-col gap-1 rounded border px-2 py-1 ${look}`}>
                    <p className="flex items-center justify-between gap-1">
                      <strong className="truncate">
                        {e.status === "FAULT" && "⚠ "}
                        {e.name}
                      </strong>
                      <EquipmentActions equipment={e} process={process.slug} />
                    </p>
                    <p className="flex justify-between gap-1">
                      <span className={run ? "" : "text-muted"}>{run?.lotNo ?? "비어 있음"}</span>
                      {lot?.defect && <span className="truncate font-bold text-warn">{lot.defect}</span>}
                    </p>
                    <div className="h-1 rounded bg-background">
                      <div
                        className={`h-1 rounded transition-[width] duration-1000 ease-linear ${lot?.defect ? "bg-warn" : "bg-accent"}`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        );
      })}
      <div className="flex min-w-20 flex-col justify-center rounded border border-line px-2 py-1">
        <p className="text-muted">완료</p>
        <p className="font-bold text-accent">양품 {done.length - bad}</p>
        <p className={`font-bold ${bad > 0 ? "text-warn" : "text-muted"}`}>불량 {bad}</p>
      </div>
    </section>
  );
}
