import type { MachineProps } from "@/components/sim/Machine";
import type { ProcessDetail, SimulationDetail } from "@/lib/queries";
import { phaseAt, type Step, totalMinutes } from "@/lib/sim/steps";

// 설비가 지금 하는 일을 그림에 넘길 값으로 바꾼다. 공장 그림과 공정 라인이 함께 쓴다
export function machineProps(
  equipment: ProcessDetail["equipment"][number],
  step: Step,
  lots: SimulationDetail["lots"],
) {
  const runs = equipment.runs.filter((r) => r.endedAt === null);
  const run = runs.at(0);
  const recipe = lots.find((l) => l.lotNo === run?.lotNo)?.recipe ?? "DRY";
  const phase = phaseAt(step, recipe, run?.doneMinutes ?? 0);
  const total = run ? Math.min(1, run.doneMinutes / totalMinutes(step, recipe)) : 0;
  const inPhase = run ? Math.min(1, (run.doneMinutes - phase.from) / phase.minutes) : 0;
  const readings = run?.readings ?? [];
  const positions = [...new Set(readings.flatMap((r) => r.position ?? []))];
  const props: MachineProps = {
    id: equipment.id,
    step: step.name,
    active: run !== undefined,
    progress: step.heat ? inPhase : total,
    status: equipment.status,
    phase: phase.kind,
    recipe: run ? recipe : null,
    lotCount: runs.length,
    temps: positions.map((position) => ({
      position,
      value: readings.findLast((r) => r.position === position)!.value,
    })),
  };
  return { props, runs, phase, total, recipe, latest: readings.at(-1) };
}
