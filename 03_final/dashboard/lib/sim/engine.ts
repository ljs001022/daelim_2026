// 시뮬레이션 규칙. DB도 화면도 모르고, 지금 상태를 받아 시간이 지난 뒤의 상태를 계산한다
import { DEPOSITION_SIGNALS, depositionResult, FILM_THICKNESS } from "./deposition";
import { EDS_CLUES, EDS_SIGNALS, edsResult } from "./eds";
import { emptyEtch, type EtchHistory, etchResult, FILM_TARGET, isEtchSignal } from "./etch";
import { METAL_SIGNALS, metalResult } from "./metal";
import {
  oxideThickness,
  type Position,
  type TempHistory,
  uniformity,
  waferPosition,
  waferTemps,
} from "./oxide";
import { PACKAGING_CLUES, PACKAGING_SIGNALS, packagingResult } from "./packaging";
import { emptyPhoto, isPhotoSignal, type PhotoHistory, photoResult } from "./photo";
import {
  FAULT_CHANCE,
  faultOf,
  MAX_REWORK,
  phaseAt,
  type Recipe,
  REPAIR_MINUTES,
  RESULTS,
  type Step,
  type StepFault,
  stepIndexOf,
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
  faultSignal: string | null; // 고장 났을 때 벗어나는 신호
};
export type SimLot = {
  id: number;
  lotNo: string;
  step: number;
  status: "WAITING" | "PROCESSING" | "DONE";
  defect: string | null;
  recipe: Recipe; // 산화 방식
  rework: number; // 포토를 다시 한 횟수
};
export type SimRun = {
  id: number | null; // null이면 이번 계산에서 새로 시작한 작업
  lotNo: string;
  equipmentId: number;
  recipe: Recipe | null; // 산화막 두께에 따라 기준이 다른 산화와 식각의 작업에만 넣는다
  attempt: number; // 몇 번째 재작업인지. 처음이면 0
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
  photo: Map<string, PhotoHistory>; // 로트마다 이번 시도에서 잰 포토 신호
  oxide: Map<string, number[]>; // 로트마다 웨이퍼별 산화막 두께 (nm). 식각 결과를 계산할 때 쓴다
  etch: Map<string, EtchHistory>; // 로트마다 식각 중에 잰 신호
  film: Map<string, number[]>; // 로트마다 웨이퍼별로 증착한 막의 두께 (nm). 배선의 홈 깊이로 쓴다
  signals: Map<string, Record<string, number[]>>; // 로트마다 공정 5~8에서 잰 신호와, 뒤 공정이 이어받는 검사 결과. 웨이퍼 순서대로 하나씩
};

const MINUTE = 60_000;
// world.signals에 모아 두는 항목
export const KEPT = [
  ...new Set([
    ...DEPOSITION_SIGNALS,
    ...METAL_SIGNALS,
    ...EDS_SIGNALS,
    ...EDS_CLUES,
    ...PACKAGING_SIGNALS,
    ...PACKAGING_CLUES,
  ]),
];

// world를 minutes만큼 앞으로 보낸다. 그동안 생긴 측정값과 고장·수리 완료 기록을 돌려준다
export function advance(
  world: World,
  minutes: number,
  limits: Map<string, Limits>,
  random: () => number = Math.random,
) {
  const readings: SimReading[] = [];
  const faults: { equipmentId: number; at: number; signal: string }[] = [];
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
      e.faultSignal = null;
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
          recipe: step.process === "oxidation" || step.process === "etch" ? member.recipe : null,
          attempt: step.process === "photo" ? member.rework : 0,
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

    if (step.faults.length > 0 && equipment.status === "NORMAL" && random() < FAULT_CHANCE * TICK) {
      const { signal } = step.faults[Math.floor(random() * step.faults.length)];
      equipment.status = "FAULT";
      equipment.since = world.now;
      equipment.faultSignal = signal;
      faults.push({ equipmentId: equipment.id, at: world.now, signal });
    }
    const fault = equipment.status === "FAULT" ? faultOf(step, equipment.faultSignal) : null;
    // 고장 난 설비를 지난 로트는 불량이 되고, 나중에 고쳐도 되돌아오지 않는다
    if (fault && !fault.measured) for (const { lot } of jobs) lot.defect ??= fault.defect;

    measure(equipment, step, jobs, fault);

    const total = totalMinutes(step, firstLot.recipe);
    const finished = first.done + TICK >= total;
    for (const { run, lot } of jobs) {
      run.done += TICK;
      if (!finished) continue;
      run.endedAt = world.now + TICK * MINUTE;
      if (step.inspect === "wafer") inspectWafers(run, lot);
      if (step.inspect === "oxide") inspectOxide(run, lot);
      if (step.inspect === "photo") inspectPhoto(run, lot);
      if (step.inspect === "etch") inspectEtch(run, lot);
      if (step.inspect === "deposition") inspectDeposition(run, lot);
      if (step.inspect === "metal") inspectMetal(run, lot);
      if (step.inspect === "eds") inspectEds(run, lot);
      if (step.inspect === "packaging") inspectPackaging(run, lot);
      const failed = step.inspect !== undefined && lot.defect !== null;
      // 포토는 감광액을 벗기고 처음부터 다시 할 수 있다
      if (failed && step.reworkTo && lot.rework < MAX_REWORK) {
        lot.rework += 1;
        lot.defect = null;
        lot.step = stepIndexOf(step.process, step.reworkTo);
        lot.status = "WAITING";
        world.photo.delete(lot.lotNo);
        continue;
      }
      // 검사에서 불량이 나온 로트는 폐기하고 다음 공정으로 보내지 않는다
      if (failed || lot.step === STEPS.length - 1) {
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
    fault: StepFault | null, // 지금 난 고장
  ) {
    const { done } = jobs[0].run;
    const phase = phaseAt(step, jobs[0].lot.recipe, done);
    if ((done - phase.from) % phase.every !== 0) return;

    for (const signal of step.signals) {
      if (phase.kind !== "main" && !signal.positions) continue;
      for (const position of signal.positions ?? [null]) {
        const hit =
          fault !== null && signal.code === fault.signal && (!fault.position || fault.position === position);
        let value = signalValue(signal.code, hit ? world.now - equipment.since : null, fault);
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
            waferNo: step.perWafer ? done / step.every + 1 : null,
            position,
          });
          if (isPhotoSignal(signal.code)) {
            const history = world.photo.get(lot.lotNo) ?? emptyPhoto();
            history[signal.code].push(value);
            world.photo.set(lot.lotNo, history);
          }
          if (step.perWafer) keep(lot, signal.code, done / step.every + 1, value);
          if (isEtchSignal(signal.code)) {
            const history = world.etch.get(lot.lotNo) ?? emptyEtch();
            history[signal.code].push(value);
            world.etch.set(lot.lotNo, history);
          }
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
  function signalValue(code: string, faultAge: number | null, fault: StepFault | null) {
    const { lower, upper, target } = limits.get(code) ?? { lower: null, upper: null, target: null };
    const center = target ?? 0;
    // 상한만 있는 항목은 목표에서 상한까지를 정상 폭의 절반으로 본다
    const half = upper === null ? 1 : lower === null ? upper - center : (upper - lower) / 2;
    const wobble = (random() - 0.5) * 0.6;
    const [start, end] = fault?.drift ?? [1.4, 2.2];
    const drift =
      faultAge === null
        ? 0
        : (fault?.direction ?? 1) * (start + Math.min(faultAge / (200 * MINUTE), 1) * (end - start));
    return center + half * (drift + wobble);
  }

  // 뒤에서 결과를 계산할 때 쓸 값을 웨이퍼 자리에 적어 둔다
  function keep(lot: SimLot, code: string, waferNo: number, value: number) {
    if (!KEPT.includes(code)) return;
    const history = world.signals.get(lot.lotNo) ?? {};
    (history[code] ??= [])[waferNo - 1] = value;
    world.signals.set(lot.lotNo, history);
  }

  // 불량 로트는 원인이 된 항목이 기준을 넘고, 나머지 항목은 정상으로 나온다
  function inspectWafers(run: SimRun, lot: SimLot) {
    const cause = STEPS.flatMap((s) => s.faults).find((f) => f.defect === lot.defect)?.result;
    for (let waferNo = 1; waferNo <= WAFERS_PER_LOT; waferNo++) {
      for (const result of RESULTS) {
        const upper = limits.get(result.code)?.upper ?? result.typical;
        const raw =
          result.code === cause
            ? upper * (1.1 + random() * 0.5)
            : result.typical + (random() * 2 - 1) * result.spread;
        const value = Number(raw.toFixed(result.digits));
        keep(lot, result.code, waferNo, value);
        readings.push({
          run,
          code: result.code,
          value,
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
    world.oxide.set(lot.lotNo, values);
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

  // 이번 시도의 신호로 웨이퍼마다 무늬를 계산하고, 그 결과로 불량을 정한다
  function inspectPhoto(run: SimRun, lot: SimLot) {
    const history = world.photo.get(lot.lotNo) ?? emptyPhoto();
    const bad = new Set<string>();
    for (let waferNo = 1; waferNo <= WAFERS_PER_LOT; waferNo++) {
      const result = photoResult(history, waferNo);
      if (!result) return; // 신호 기록이 없으면 계산할 수 없다
      const error = () => random() * 2 - 1;
      const values = [
        { code: "contrast", value: Math.min(100, result.contrast + error()), digits: 0 },
        { code: "overlay", value: Math.max(0, result.overlay + error() * 3), digits: 0 },
        { code: "cd", value: result.cd + error(), digits: 1 },
      ];
      for (const { code, value: raw, digits } of values) {
        const value = Number(raw.toFixed(digits));
        const { lower, upper } = limits.get(code) ?? { lower: null, upper: null };
        if ((lower !== null && value < lower) || (upper !== null && value > upper)) bad.add(code);
        keep(lot, code, waferNo, value);
        readings.push({ run, code, value, at: world.now, step: STEPS[lot.step].name, waferNo, position: null });
      }
    }
    if (bad.has("contrast")) lot.defect = "초점 불량";
    else if (bad.has("overlay")) lot.defect = "정렬 불량";
    else if (bad.has("cd")) lot.defect = "굵기 불량";
  }

  // 산화막 두께와 식각 신호로 웨이퍼마다 깎인 모양을 계산하고, 그 결과로 불량을 정한다
  function inspectEtch(run: SimRun, lot: SimLot) {
    const history = world.etch.get(lot.lotNo) ?? emptyEtch();
    const oxide = world.oxide.get(lot.lotNo) ?? [];
    const bad = new Set<string>();
    for (let waferNo = 1; waferNo <= WAFERS_PER_LOT; waferNo++) {
      const result = etchResult(lot.recipe, oxide[waferNo - 1] ?? FILM_TARGET[lot.recipe], history, waferNo);
      if (!result) return; // 신호 기록이 없으면 계산할 수 없다
      const values = [
        { code: "oxide_left", value: result.left },
        { code: "si_recess", value: result.recess },
        { code: "side_angle", value: result.angle + (random() * 2 - 1) * 0.5 },
      ];
      for (const { code, value: raw } of values) {
        const value = Number(raw.toFixed(1));
        const { lower, upper } = limits.get(code) ??
          limits.get(limitKey(code, lot.recipe)) ?? { lower: null, upper: null };
        if ((lower !== null && value < lower) || (upper !== null && value > upper)) bad.add(code);
        readings.push({ run, code, value, at: world.now, step: STEPS[lot.step].name, waferNo, position: null });
      }
    }
    if (bad.has("oxide_left")) lot.defect = "덜 깎임";
    else if (bad.has("si_recess")) lot.defect = "너무 깎임";
    else if (bad.has("side_angle")) lot.defect = "모양 불량";
  }

  // 이 웨이퍼를 가공할 때 잰 신호. 기록이 빠졌으면 레시피 값으로 본다
  function signalOf(lot: SimLot, waferNo: number) {
    return (code: string) => {
      const values = world.signals.get(lot.lotNo)?.[code];
      return values?.[waferNo - 1] ?? values?.at(-1) ?? limits.get(code)?.target ?? 0;
    };
  }

  // 웨이퍼 한 장의 결과를 적고, 기준을 벗어난 항목을 돌려준다
  function record(run: SimRun, lot: SimLot, waferNo: number, values: Record<string, number>) {
    return Object.entries(values).flatMap(([code, raw]) => {
      const value = Number(raw.toFixed(1));
      keep(lot, code, waferNo, value);
      readings.push({ run, code, value, at: world.now, step: STEPS[lot.step].name, waferNo, position: null });
      const { lower, upper } = limits.get(code) ?? { lower: null, upper: null };
      return (lower !== null && value < lower) || (upper !== null && value > upper) ? [code] : [];
    });
  }

  function inspectDeposition(run: SimRun, lot: SimLot) {
    const film: number[] = [];
    const bad = new Set<string>();
    for (let waferNo = 1; waferNo <= WAFERS_PER_LOT; waferNo++) {
      const result = depositionResult(signalOf(lot, waferNo));
      const error = () => 1 + (random() * 2 - 1) * 0.01; // 측정 오차 ±1%
      const thickness = Number((result.thickness * error()).toFixed(1));
      film.push(thickness);
      const out = record(run, lot, waferNo, {
        film_thickness: thickness,
        film_uniformity: result.uneven,
        gap_fill: result.fill,
        implant_depth: result.depth * error(),
        sheet_resistance: result.resistance * error(),
      });
      for (const code of out) bad.add(code);
    }
    world.film.set(lot.lotNo, film);
    if (bad.has("gap_fill")) lot.defect = "빈틈";
    else if (bad.has("film_uniformity") || bad.has("film_thickness")) lot.defect = "두께 불균일";
    else if (bad.size > 0) lot.defect = "이온주입 불량";
  }

  function inspectMetal(run: SimRun, lot: SimLot) {
    const film = world.film.get(lot.lotNo) ?? [];
    const bad = new Set<string>();
    for (let waferNo = 1; waferNo <= WAFERS_PER_LOT; waferNo++) {
      const result = metalResult(film[waferNo - 1] ?? FILM_THICKNESS, signalOf(lot, waferNo));
      const out = record(run, lot, waferNo, {
        copper_left: result.left,
        copper_fill: result.fill,
        copper_void: result.hollow,
        line_resistance: result.resistance,
      });
      for (const code of out) bad.add(code);
    }
    if (bad.has("copper_left")) lot.defect = "붙음";
    else if (bad.has("copper_void")) lot.defect = "배선 빈틈";
    else if (bad.size > 0) lot.defect = "끊김";
  }

  // 칩마다 판정하고, 양품이 아닌 칩은 위치까지 적는다
  function inspectEds(run: SimRun, lot: SimLot) {
    const bad = new Set<string>();
    for (let waferNo = 1; waferNo <= WAFERS_PER_LOT; waferNo++) {
      const result = edsResult(signalOf(lot, waferNo), random);
      const out = record(run, lot, waferNo, {
        eds_yield: result.yield,
        eds_overkill: result.overkill,
        eds_escape: result.escape,
        eds_repair: result.repair,
      });
      for (const code of out) bad.add(code);
      for (const { x, y, code } of result.chips) {
        const step = STEPS[lot.step].name;
        readings.push({ run, code: "chip", value: code, at: world.now, step, waferNo, position: `${x},${y}` });
      }
    }
    if (bad.has("eds_escape")) lot.defect = "미검";
    else if (bad.has("eds_overkill")) lot.defect = "과검";
    else if (bad.has("eds_repair")) lot.defect = "수리 실패";
    else if (bad.size > 0) lot.defect = "수율 미달";
  }

  function inspectPackaging(run: SimRun, lot: SimLot) {
    const bad = new Set<string>();
    for (let waferNo = 1; waferNo <= WAFERS_PER_LOT; waferNo++) {
      const result = packagingResult(signalOf(lot, waferNo), random);
      const error = (size: number) => 1 + (random() * 2 - 1) * size; // 측정 오차
      const out = record(run, lot, waferNo, {
        chipping: result.chipping * error(0.03),
        attach_void: result.attachVoid * error(0.3),
        wire_pull: result.pull * error(0.06),
        mold_void: result.moldVoid * error(0.4),
        final_yield: result.yield,
      });
      for (const code of out) bad.add(code);
    }
    if (bad.has("chipping")) lot.defect = "깨짐";
    else if (bad.has("wire_pull")) lot.defect = "연결 불량";
    else if (bad.has("attach_void")) lot.defect = "들뜸";
    else if (bad.has("mold_void")) lot.defect = "포장 빈틈";
    else if (bad.size > 0) lot.defect = "수율 미달";
  }
}
