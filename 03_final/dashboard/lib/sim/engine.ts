// 시뮬레이션 규칙. DB도 화면도 모르고, 지금 상태를 받아 시간이 지난 뒤의 상태를 계산한다
import {
  oxideThickness,
  type Position,
  type TempHistory,
  uniformity,
  waferPosition,
  waferTemps,
} from "./oxide";
import {
  FAULT_CHANCE,
  phaseAt,
  type Recipe,
  REPAIR_MINUTES,
  RESULTS,
  type Step,
  STEPS,
  TICK,
  totalMinutes,
  WAFERS_PER_LOT,
} from "./steps";

export type SimEquipment = {
  id: number;
  step: number; // STEPS의 순서
  status: "NORMAL" | "FAULT" | "REPAIR";
  since: number; // 지금 상태가 된 시각 (ms)
};
export type SimLot = {
  id: number;
  lotNo: string;
  step: number;
  status: "WAITING" | "PROCESSING" | "DONE";
  defect: string | null;
  recipe: Recipe; // 산화 방식
};
export type SimRun = {
  id: number | null; // null이면 이번 계산에서 새로 시작한 작업
  lotNo: string;
  equipmentId: number;
  recipe: Recipe | null; // 산화 공정의 작업에만 넣는다
  startedAt: number;
  done: number; // 가공한 시간 (분). 수리하느라 멈춘 시간은 빠진다
  endedAt: number | null;
};
export type SimReading = {
  run: SimRun;
  code: string;
  value: number;
  at: number;
  step: string;
  waferNo: number | null;
  position: string | null; // 확산로 안의 위치
};
export type Limits = { lower: number | null; upper: number | null; target: number | null };

// 건식과 습식의 기준이 다르면 방식까지 붙여 구분한다
export const limitKey = (code: string, recipe: Recipe | null) => (recipe ? `${code}:${recipe}` : code);

export const emptyHistory = (): TempHistory => ({ 입구: [], 중앙: [], 출구: [] });

export type World = {
  now: number;
  equipment: SimEquipment[];
  lots: SimLot[]; // 끝나지 않은 로트만
  runs: SimRun[]; // 끝나지 않은 작업만
  temps: Map<string, TempHistory>; // 로트마다 산화 중에 잰 온도. 산화막 두께를 계산할 때 쓴다
};

const MINUTE = 60_000;

// world를 minutes만큼 앞으로 보낸다. 그동안 생긴 측정값과 고장·수리 완료 기록을 돌려준다
export function advance(
  world: World,
  minutes: number,
  limits: Map<string, Limits>,
  random: () => number = Math.random,
) {
  const readings: SimReading[] = [];
  const faults: { equipmentId: number; at: number }[] = [];
  const repaired: { equipmentId: number; at: number }[] = [];

  for (let passed = 0; passed < minutes; passed += TICK) {
    finishRepairs();
    startWaitingLots();
    for (const equipment of world.equipment) work(equipment);
    world.now += TICK * MINUTE;
  }
  return { readings, faults, repaired };

  function finishRepairs() {
    for (const e of world.equipment) {
      if (e.status !== "REPAIR" || world.now - e.since < REPAIR_MINUTES * MINUTE) continue;
      e.status = "NORMAL";
      e.since = world.now;
      repaired.push({ equipmentId: e.id, at: world.now });
    }
  }

  // 먼저 들어온 로트부터 빈 설비에 넣는다. 여러 로트가 들어가는 설비에는 같은 방식의 로트를 함께 넣는다.
  // 정상 설비를 먼저 쓰고, 수리 중인 설비에는 넣지 않는다
  function startWaitingLots() {
    const waiting = world.lots
      .filter((l) => l.status === "WAITING")
      .sort((a, b) => b.step - a.step || a.id - b.id);
    for (const lot of waiting) {
      if (lot.status !== "WAITING") continue; // 앞의 로트와 함께 들어갔다
      const free = world.equipment.filter(
        (e) =>
          e.step === lot.step &&
          e.status !== "REPAIR" &&
          !world.runs.some((r) => r.equipmentId === e.id && r.endedAt === null),
      );
      const chosen = free.find((e) => e.status === "NORMAL") ?? free[0];
      if (!chosen) continue;
      const step = STEPS[lot.step];
      const batch = waiting
        .filter((l) => l.status === "WAITING" && l.step === lot.step && l.recipe === lot.recipe)
        .slice(0, step.capacity ?? 1);
      for (const member of batch) {
        member.status = "PROCESSING";
        world.runs.push({
          id: null,
          lotNo: member.lotNo,
          equipmentId: chosen.id,
          recipe: step.process === "oxidation" ? member.recipe : null,
          startedAt: world.now,
          done: 0,
          endedAt: null,
        });
      }
    }
  }

  // 한 설비에 함께 들어간 로트는 같은 신호를 겪고 동시에 끝난다
  function work(equipment: SimEquipment) {
    if (equipment.status === "REPAIR") return; // 수리 중에는 멈춘다
    const jobs = world.runs.flatMap((run) => {
      if (run.equipmentId !== equipment.id || run.endedAt !== null) return [];
      const lot = world.lots.find((l) => l.lotNo === run.lotNo);
      return lot ? [{ run, lot }] : [];
    });
    if (jobs.length === 0) return;
    const { run: first, lot: firstLot } = jobs[0];
    const step = STEPS[firstLot.step];

    if (step.fault && equipment.status === "NORMAL" && random() < FAULT_CHANCE * TICK) {
      equipment.status = "FAULT";
      equipment.since = world.now;
      faults.push({ equipmentId: equipment.id, at: world.now });
    }
    const broken = step.fault !== null && equipment.status === "FAULT";
    // 고장 난 설비를 지난 로트는 불량이 되고, 나중에 고쳐도 되돌아오지 않는다
    if (broken && !step.fault!.measured) for (const { lot } of jobs) lot.defect ??= step.fault!.defect;

    measure(equipment, step, jobs, broken);

    const total = totalMinutes(step, firstLot.recipe);
    const finished = first.done + TICK >= total;
    for (const { run, lot } of jobs) {
      run.done += TICK;
      if (!finished) continue;
      run.endedAt = world.now + TICK * MINUTE;
      if (step.inspect === "wafer") inspectWafers(run, lot);
      if (step.inspect === "oxide") inspectOxide(run, lot);
      // 검사에서 불량이 나온 로트는 폐기하고 다음 공정으로 보내지 않는다
      const scrapped = step.inspect !== undefined && lot.defect !== null;
      if (scrapped || lot.step === STEPS.length - 1) {
        lot.status = "DONE";
      } else {
        lot.step += 1;
        lot.status = "WAITING";
      }
    }
  }

  // 정해진 간격마다 신호를 잰다. 데우고 식히는 동안에는 온도만 잰다
  function measure(
    equipment: SimEquipment,
    step: Step,
    jobs: { run: SimRun; lot: SimLot }[],
    broken: boolean,
  ) {
    const { done } = jobs[0].run;
    const phase = phaseAt(step, jobs[0].lot.recipe, done);
    if ((done - phase.from) % phase.every !== 0) return;

    for (const signal of step.signals) {
      if (phase.kind !== "main" && !signal.positions) continue;
      for (const position of signal.positions ?? [null]) {
        const { fault } = step;
        const hit =
          broken && signal.code === fault!.signal && (!fault!.position || fault!.position === position);
        let value = signalValue(signal.code, hit ? world.now - equipment.since : null, step.fault);
        if (step.heat && phase.kind !== "main") {
          const ratio = (done - phase.from) / phase.minutes;
          const target = limits.get(signal.code)?.target ?? step.heat.from;
          value -= (target - step.heat.from) * (phase.kind === "heat" ? 1 - ratio : ratio);
        }
        value = Number(value.toFixed(signal.digits));

        for (const { run, lot } of jobs) {
          readings.push({
            run,
            code: signal.code,
            value,
            at: world.now,
            step: phase.name,
            waferNo: null,
            position,
          });
          if (signal.code === "ox_temp" && phase.kind === "main") {
            const history = world.temps.get(lot.lotNo) ?? emptyHistory();
            history[position as Position].push(value);
            world.temps.set(lot.lotNo, history);
          }
        }
      }
    }
  }

  // faultAge가 null이면 정상 범위 안, 아니면 고장이 오래될수록 범위에서 더 멀어진다
  function signalValue(code: string, faultAge: number | null, fault: Step["fault"]) {
    const { lower, upper, target } = limits.get(code) ?? { lower: null, upper: null, target: null };
    const center = target ?? 0;
    const half = upper !== null && lower !== null ? (upper - lower) / 2 : 1;
    const wobble = (random() - 0.5) * 0.6;
    const [start, end] = fault?.drift ?? [1.4, 2.2];
    const drift =
      faultAge === null
        ? 0
        : (fault?.direction ?? 1) * (start + Math.min(faultAge / (200 * MINUTE), 1) * (end - start));
    return center + half * (drift + wobble);
  }

  // 불량 로트는 원인이 된 항목이 기준을 넘고, 나머지 항목은 정상으로 나온다
  function inspectWafers(run: SimRun, lot: SimLot) {
    const cause = STEPS.find((s) => s.fault?.defect === lot.defect)?.fault?.result;
    for (let waferNo = 1; waferNo <= WAFERS_PER_LOT; waferNo++) {
      for (const result of RESULTS) {
        const upper = limits.get(result.code)?.upper ?? result.typical;
        const value =
          result.code === cause
            ? upper * (1.1 + random() * 0.5)
            : result.typical + (random() * 2 - 1) * result.spread;
        readings.push({
          run,
          code: result.code,
          value: Number(value.toFixed(result.digits)),
          at: world.now,
          step: STEPS[lot.step].name,
          waferNo,
          position: null,
        });
      }
    }
  }

  // 산화 중의 온도로 막 두께를 계산하고, 그 결과로 불량을 정한다
  function inspectOxide(run: SimRun, lot: SimLot) {
    const temps = waferTemps(world.temps.get(lot.lotNo) ?? emptyHistory());
    if (temps[0].length === 0) return; // 온도 기록이 없으면 계산할 수 없다
    const every = STEPS.find((s) => s.signals.some((signal) => signal.code === "ox_temp"))!.every;
    const values = temps.map((t) => {
      const error = 1 + (random() * 2 - 1) * 0.003; // 측정 오차 ±0.3%
      return Number((oxideThickness(lot.recipe, t, every) * error).toFixed(1));
    });
    values.forEach((value, i) =>
      readings.push({
        run,
        code: "ox_thickness",
        value,
        at: world.now,
        step: STEPS[lot.step].name,
        waferNo: i + 1,
        position: waferPosition(i + 1),
      }),
    );

    const spread = uniformity(values)!;
    const thickness = limits.get(limitKey("ox_thickness", lot.recipe));
    if (spread > (limits.get("ox_uniformity")?.upper ?? Infinity)) lot.defect = "균일도 불량";
    else if (
      values.some((v) => v < (thickness?.lower ?? -Infinity) || v > (thickness?.upper ?? Infinity))
    ) {
      lot.defect = "두께 불량";
    }
  }
}
