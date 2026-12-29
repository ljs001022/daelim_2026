import LotLink from "@/components/lot/LotLink";
import EquipmentActions from "@/components/sim/EquipmentActions";
import Machine from "@/components/sim/Machine";
import { machineProps } from "@/components/sim/machineProps";
import { PROCESSES } from "@/lib/processes";
import type { ProcessDetail, SimulationDetail } from "@/lib/queries";
import { outcome, RECIPE_NAMES, type Step, STEPS } from "@/lib/sim/steps";

type Lots = SimulationDetail["lots"];

// 공정 하나의 설비를 단계 순서로 늘어놓고, 지금 하는 일과 고장·수리 버튼을 보여 준다.
// 로트가 옮겨 가는 모습은 위의 공장 그림이 맡는다
export default function FactoryLine({ process, sim }: { process: ProcessDetail; sim: SimulationDetail }) {
  const columns = STEPS.flatMap((step, index) => (step.process === process.slug ? [{ step, index }] : []));
  if (columns.length === 0) return null;
  const results = sim.lots.map((l) => outcome(l, process.slug));
  const next = PROCESSES.find((p) => p.ready && p.order === process.order + 1);

  return (
    <section
      aria-label={`${process.name} 라인`}
      className={`shrink-0 overflow-x-auto rounded border border-line bg-panel text-xs motion-reduce:[&_*]:animate-none ${sim.running ? "" : "[&_*]:[animation-play-state:paused]"}`}
    >
      <div
        className="grid"
        style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(7.5rem, 1fr)) 5rem` }}
      >
        {columns.map(({ step, index }) => (
          <div key={step.name} className="flex flex-col gap-1 px-1 pb-1">
            <StepHead step={step} index={index} lots={sim.lots} />
            {process.equipment
              .filter((e) => e.step === step.name)
              .map((e) => (
                <Station key={e.id} equipment={e} process={process} step={step} lots={sim.lots} />
              ))}
          </div>
        ))}
        <div className="flex flex-col justify-center gap-0.5 border-l border-line px-2">
          <p className="break-keep text-muted">{next ? `▸ ${next.name}` : "완료"}</p>
          <p className="font-bold text-accent">양품 {results.filter((r) => r === "GOOD").length}</p>
          <p className={`font-bold ${results.includes("BAD") ? "text-warn" : "text-muted"}`}>
            불량 {results.filter((r) => r === "BAD").length}
          </p>
        </div>
      </div>
    </section>
  );
}

// 단계 이름과 대기·재작업·폐기 수
function StepHead({ step, index, lots }: { step: Step; index: number; lots: Lots }) {
  const waiting = lots.filter((l) => l.status === "WAITING" && l.step === index);
  // 검사에서 불량이 나와 다음 단계로 가지 못한 로트
  const scrapped = step.inspect ? lots.filter((l) => l.status === "DONE" && l.defect !== null && l.step === index) : [];
  const reworked = step.reworkTo ? lots.filter((l) => l.rework > 0) : [];
  const names = (list: Lots) => list.map((l) => l.lotNo).join(", ");

  return (
    <p className="flex h-5 items-end justify-between gap-2 px-1 text-muted">
      <span className="whitespace-nowrap">
        {step.name}
        {scrapped.length === 0 && reworked.length === 0 && " ▸"}
      </span>
      <span className="flex min-w-0 gap-2 whitespace-nowrap">
        {reworked.length > 0 && (
          <strong className="text-foreground" title={`감광액을 벗기고 다시 한 로트: ${names(reworked)}`}>
            재작업 {reworked.length}
          </strong>
        )}
        {scrapped.length > 0 && (
          <strong className="text-warn" title={`폐기되어 다음 단계로 가지 않음: ${names(scrapped)}`}>
            폐기 {scrapped.length}
          </strong>
        )}
        {waiting.length > 0 && (
          <span className="truncate" title={names(waiting)}>
            대기 {waiting.length}
          </span>
        )}
      </span>
    </p>
  );
}

type StationProps = {
  equipment: ProcessDetail["equipment"][number];
  process: ProcessDetail;
  step: Step;
  lots: Lots;
};

// 설비 한 대: 이름과 버튼, 움직이는 그림, 들어 있는 로트와 지금 하는 일
function Station({ equipment, process, step, lots }: StationProps) {
  const { props, runs, phase, total, recipe, latest } = machineProps(equipment, step, lots);
  const defect = runs.map((r) => lots.find((l) => l.lotNo === r.lotNo)?.defect).find(Boolean);
  const unit = process.parameters.find((p) => p.id === latest?.parameterId)?.unit;
  const working = `${phase.name} ${Math.round(total * 100)}%${step.heat ? ` · ${RECIPE_NAMES[recipe]}` : ""}`;
  const value = latest && props.temps.length === 0 ? `${latest.value}${unit}` : null;

  return (
    <div
      className={`rounded border px-1.5 pb-1 ${
        { NORMAL: "border-line", FAULT: "border-warn bg-warn/15", REPAIR: "border-dashed border-muted" }[
          equipment.status
        ]
      }`}
    >
      <p className="flex h-6 items-center justify-between gap-1">
        <strong className="truncate" title={equipment.name}>
          {equipment.status === "FAULT" && "⚠ "}
          {equipment.name}
        </strong>
        <EquipmentActions equipment={equipment} process={process.slug} compact />
      </p>
      <div className="flex items-center gap-1.5">
        <div
          className={`h-10 w-16 shrink-0 py-0.5 ${equipment.status === "REPAIR" ? "[&_*]:[animation-play-state:paused]" : ""}`}
        >
          {/* 새 로트가 들어오면 그림을 처음 상태에서 다시 시작한다 */}
          <Machine key={runs[0]?.id ?? "empty"} {...props} temps={[]} />
        </div>
        <div className="min-w-0 flex-1 leading-tight tabular-nums">
          {runs.length > 0 && (
            <p className="truncate font-bold">
              {runs.map((r, i) => (
                <span key={r.id}>
                  {i > 0 && ", "}
                  <LotLink lotNo={r.lotNo} />
                </span>
              ))}
            </p>
          )}
          <p className={`truncate ${runs.length > 0 ? "" : "text-muted"}`}>
            {equipment.status === "REPAIR" ? "수리 중 · 멈춤" : runs.length > 0 ? working : "비어 있음"}
          </p>
          {defect ? (
            <p className="truncate font-bold text-warn">{defect}</p>
          ) : (
            runs.length > 0 && value && <p className="truncate text-muted">{value}</p>
          )}
        </div>
      </div>
    </div>
  );
}
