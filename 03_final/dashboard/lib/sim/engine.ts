// 시뮬레이션 규칙. DB도 화면도 모르고, 지금 상태를 받아 시간이 지난 뒤의 상태를 계산한다
import { FAULT_CHANCE, REPAIR_MINUTES, RESULTS, STEPS, TICK, WAFERS_PER_LOT } from "./steps";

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
};
export type SimRun = {
  id: number | null; // null이면 이번 계산에서 새로 시작한 작업
  lotNo: string;
  equipmentId: number;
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
};
export type Limits = { lower: number | null; upper: number | null; target: number | null };

export type World = {
  now: number;
  equipment: SimEquipment[];
  lots: SimLot[]; // 끝나지 않은 로트만
  runs: SimRun[]; // 끝나지 않은 작업만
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
    for (const run of world.runs) if (run.endedAt === null) work(run);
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

  // 먼저 들어온 로트부터 빈 설비에 넣는다. 정상 설비를 먼저 쓰고, 수리 중인 설비에는 넣지 않는다
  function startWaitingLots() {
    const waiting = world.lots
      .filter((l) => l.status === "WAITING")
      .sort((a, b) => b.step - a.step || a.id - b.id);
    for (const lot of waiting) {
      const free = world.equipment.filter(
        (e) =>
          e.step === lot.step &&
          e.status !== "REPAIR" &&
          !world.runs.some((r) => r.equipmentId === e.id && r.endedAt === null),
      );
      const chosen = free.find((e) => e.status === "NORMAL") ?? free[0];
      if (!chosen) continue;
      lot.status = "PROCESSING";
      world.runs.push({
        id: null,
        lotNo: lot.lotNo,
        equipmentId: chosen.id,
        startedAt: world.now,
        done: 0,
        endedAt: null,
      });
    }
  }

  function work(run: SimRun) {
    const equipment = world.equipment.find((e) => e.id === run.equipmentId);
    const lot = world.lots.find((l) => l.lotNo === run.lotNo);
    if (!equipment || !lot || equipment.status === "REPAIR") return; // 수리 중에는 멈춘다
    const step = STEPS[lot.step];

    if (step.fault && equipment.status === "NORMAL" && random() < FAULT_CHANCE * TICK) {
      equipment.status = "FAULT";
      equipment.since = world.now;
      faults.push({ equipmentId: equipment.id, at: world.now });
    }
    const broken = step.fault !== null && equipment.status === "FAULT";
    // 고장 난 설비를 지난 로트는 불량이 되고, 나중에 고쳐도 되돌아오지 않는다
    if (broken) lot.defect ??= step.fault!.defect;

    if (run.done % step.every === 0 && run.done < step.minutes) {
      for (const signal of step.signals) {
        const age = broken && signal.code === step.fault!.signal ? world.now - equipment.since : null;
        readings.push({
          run,
          code: signal.code,
          value: signalValue(signal.code, signal.digits, age, step.fault?.direction ?? 1),
          at: world.now,
          step: step.name,
          waferNo: null,
        });
      }
    }

    run.done += TICK;
    if (run.done < step.minutes) return;

    run.endedAt = world.now + TICK * MINUTE;
    if (lot.step === STEPS.length - 1) {
      inspect(run, lot);
      lot.status = "DONE";
    } else {
      lot.step += 1;
      lot.status = "WAITING";
    }
  }

  // faultAge가 null이면 정상 범위 안, 아니면 고장이 오래될수록 범위에서 더 멀어진다
  function signalValue(code: string, digits: number, faultAge: number | null, direction: number) {
    const { lower, upper, target } = limits.get(code) ?? { lower: null, upper: null, target: null };
    const center = target ?? 0;
    const half = upper !== null && lower !== null ? (upper - lower) / 2 : 1;
    const wobble = (random() - 0.5) * 0.6;
    const drift =
      faultAge === null ? 0 : direction * (1.4 + Math.min(faultAge / (200 * MINUTE), 1) * 0.8);
    return Number((center + half * (drift + wobble)).toFixed(digits));
  }

  // 불량 로트는 원인이 된 항목이 기준을 넘고, 나머지 항목은 정상으로 나온다
  function inspect(run: SimRun, lot: SimLot) {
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
        });
      }
    }
  }
}
