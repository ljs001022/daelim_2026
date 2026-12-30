import { POSITIONS } from "./oxide";

// 로트가 지나가는 단계. 다음 공정은 이 목록 뒤에 이어 붙이면 된다
export type Recipe = "DRY" | "WET";
export const RECIPE_NAMES: Record<Recipe, string> = { DRY: "건식", WET: "습식" };

type Minutes = number | Record<Recipe, number>;
export type StepFault = {
  signal: string; // 벗어나는 신호
  direction: 1 | -1;
  defect: string; // 생기는 불량
  result: string; // 불량이 드러나는 검사 항목
  label?: string; // 화면에 적는 고장 이름. 없으면 "고장"
  position?: string; // 이 위치의 값만 벗어난다
  drift?: [number, number]; // 벗어나는 정도 (정상 폭의 절반에 대한 배수). 고장 직후와 오래된 뒤
  measured?: boolean; // true면 고장만으로 불량이 되지 않고, 뒤의 측정 결과로 정한다
};
export type Step = {
  process: string; // 공정의 slug
  name: string; // Equipment.step과 같은 이름
  minutes: Minutes; // 걸리는 시간 (가상 시간, 분). 건식과 습식이 다르면 따로 적는다
  every: number; // 신호를 재는 간격 (분). TICK의 배수여야 한다
  // positions가 있으면 위치마다 잰다
  signals: { code: string; digits: number; positions?: readonly string[] }[];
  perWafer?: boolean; // 웨이퍼를 한 장씩 처리한다. every마다 한 장이다
  faults: StepFault[]; // 고장의 종류. 비어 있으면 고장 나지 않고, 여러 개면 그중 하나가 난다
  heat?: { minutes: number; every: number; from: number }; // 앞뒤로 데우고 식히는 시간과 시작 온도 (℃)
  capacity?: number; // 한 번에 넣는 로트 수. 없으면 1
  inspect?: "wafer" | "oxide" | "photo" | "etch" | "deposition" | "metal" | "eds" | "packaging"; // 끝날 때 웨이퍼를 검사한다. 불량이면 로트를 폐기한다
  reworkTo?: string; // 불량이면 폐기하기 전에 이 단계로 돌려보내 다시 한다
};

export const STEPS: Step[] = [
  {
    process: "wafer",
    name: "잉곳 성장",
    minutes: 480,
    every: 60,
    signals: [{ code: "pull_speed", digits: 2 }],
    faults: [{ signal: "pull_speed", direction: 1, defect: "결정 결함", result: "defect_count" }],
  },
  {
    process: "wafer",
    name: "절단",
    minutes: 330,
    every: 30,
    signals: [
      { code: "slurry_temp", digits: 1 },
      { code: "wire_tension", digits: 1 },
    ],
    faults: [{ signal: "slurry_temp", direction: 1, defect: "휨", result: "warp" }],
  },
  {
    process: "wafer",
    name: "연마",
    minutes: 120,
    every: 15,
    signals: [{ code: "polish_pressure", digits: 3 }],
    faults: [{ signal: "polish_pressure", direction: 1, defect: "두께 편차", result: "ttv" }],
  },
  {
    process: "wafer",
    name: "세정",
    minutes: 120,
    every: 15,
    signals: [{ code: "water_flow", digits: 1 }],
    faults: [{ signal: "water_flow", direction: -1, defect: "표면 결함", result: "defect_count" }],
  },
  { process: "wafer", name: "검사", minutes: 60, every: 60, signals: [], faults: [], inspect: "wafer" },
  {
    // 1000℃에서 목표 두께(건식 50nm, 습식 500nm)가 되는 시간. Deal-Grove 계산값은 44분, 88분
    process: "oxidation",
    name: "산화",
    minutes: { DRY: 45, WET: 90 },
    every: 5,
    signals: [
      { code: "ox_temp", digits: 1, positions: POSITIONS },
      { code: "ox_flow", digits: 2 },
    ],
    faults: [
      {
        signal: "ox_temp",
        direction: -1,
        defect: "균일도 불량",
        result: "ox_uniformity",
        position: "입구",
        drift: [3.8, 4.2], // 약 20℃
        measured: true,
      },
    ],
    heat: { minutes: 60, every: 15, from: 700 },
    capacity: 3,
  },
  {
    process: "oxidation",
    name: "두께 측정",
    minutes: 30,
    every: 30,
    signals: [],
    faults: [],
    inspect: "oxide",
  },
  {
    process: "photo",
    name: "도포",
    minutes: 50,
    every: 10,
    signals: [{ code: "spin_speed", digits: 0 }],
    perWafer: true,
    faults: [
      { signal: "spin_speed", direction: -1, defect: "굵기 불량", result: "cd", label: "회전 느려짐", drift: [5, 6], measured: true },
    ],
  },
  {
    process: "photo",
    name: "노광",
    minutes: 50,
    every: 10,
    signals: [
      { code: "dose", digits: 1 },
      { code: "focus", digits: 2 },
      { code: "align", digits: 0 },
    ],
    perWafer: true,
    faults: [
      { signal: "focus", direction: 1, defect: "초점 불량", result: "contrast", label: "초점 틀어짐", drift: [1.8, 2.4], measured: true },
      { signal: "align", direction: 1, defect: "정렬 불량", result: "overlay", label: "정렬 어긋남", drift: [1.5, 2.2], measured: true },
    ],
  },
  {
    process: "photo",
    name: "현상",
    minutes: 50,
    every: 10,
    signals: [{ code: "develop_time", digits: 1 }],
    perWafer: true,
    faults: [
      { signal: "develop_time", direction: -1, defect: "굵기 불량", result: "cd", label: "현상 시간 짧아짐", drift: [2.5, 3.5], measured: true },
    ],
  },
  {
    process: "photo",
    name: "무늬 검사",
    minutes: 30,
    every: 30,
    signals: [],
    faults: [],
    inspect: "photo",
    reworkTo: "도포",
  },
  {
    // 되돌릴 수 없는 공정이라 불량이면 다시 하지 않고 폐기한다
    process: "etch",
    name: "식각",
    minutes: 50,
    every: 10,
    signals: [
      { code: "rf_power", digits: 0 },
      { code: "etch_time", digits: 1 },
      { code: "chamber_pressure", digits: 3 },
    ],
    perWafer: true,
    faults: [
      { signal: "rf_power", direction: -1, defect: "덜 깎임", result: "oxide_left", label: "출력 약해짐", drift: [3.8, 4.6], measured: true },
      { signal: "etch_time", direction: 1, defect: "너무 깎임", result: "si_recess", label: "늦게 멈춤", drift: [3.8, 4.8], measured: true },
      { signal: "chamber_pressure", direction: 1, defect: "모양 불량", result: "side_angle", label: "압력 오름", drift: [2.2, 3], measured: true },
    ],
  },
  { process: "etch", name: "감광액 제거", minutes: 30, every: 30, signals: [], faults: [] },
  { process: "etch", name: "깎기 검사", minutes: 30, every: 30, signals: [], faults: [], inspect: "etch" },
  {
    process: "deposition",
    name: "증착",
    minutes: 50,
    every: 10,
    signals: [
      { code: "heater_gap", digits: 1 },
      { code: "dep_pressure", digits: 0 },
    ],
    perWafer: true,
    faults: [
      { signal: "heater_gap", direction: 1, defect: "두께 불균일", result: "film_uniformity", label: "히터 온도 차 커짐", drift: [1.6, 2.4], measured: true },
      { signal: "dep_pressure", direction: 1, defect: "빈틈", result: "gap_fill", label: "압력 오름", drift: [3, 4], measured: true },
    ],
  },
  {
    process: "deposition",
    name: "이온주입",
    minutes: 50,
    every: 10,
    signals: [
      { code: "ion_dose", digits: 3 },
      { code: "ion_energy", digits: 1 },
    ],
    perWafer: true,
    faults: [
      { signal: "ion_dose", direction: -1, defect: "이온주입 불량", result: "sheet_resistance", label: "이온 양 줄어듦", drift: [3, 4], measured: true },
      { signal: "ion_energy", direction: 1, defect: "이온주입 불량", result: "implant_depth", label: "쏘는 힘 세짐", drift: [3, 4], measured: true },
    ],
  },
  {
    process: "deposition",
    name: "열처리",
    minutes: 50,
    every: 10,
    signals: [{ code: "anneal_temp", digits: 0 }],
    perWafer: true,
    faults: [
      { signal: "anneal_temp", direction: -1, defect: "이온주입 불량", result: "sheet_resistance", label: "온도 떨어짐", drift: [3, 4.5], measured: true },
    ],
  },
  // 이온주입은 겉모습이 바뀌지 않아서, 전기가 얼마나 통하는지(면저항)로 확인한다
  { process: "deposition", name: "막·저항 검사", minutes: 30, every: 30, signals: [], faults: [], inspect: "deposition" },
  {
    process: "metal",
    name: "막 입히기",
    minutes: 50,
    every: 10,
    signals: [{ code: "seed_thickness", digits: 0 }],
    perWafer: true,
    faults: [
      { signal: "seed_thickness", direction: -1, defect: "배선 빈틈", result: "copper_void", label: "씨앗층 얇아짐", drift: [4, 5], measured: true },
    ],
  },
  {
    process: "metal",
    name: "구리 채우기",
    minutes: 50,
    every: 10,
    signals: [{ code: "plating_current", digits: 2 }],
    perWafer: true,
    faults: [
      { signal: "plating_current", direction: -1, defect: "끊김", result: "copper_fill", label: "전류 떨어짐", drift: [9, 10.5], measured: true },
    ],
  },
  {
    process: "metal",
    name: "구리 갈기",
    minutes: 50,
    every: 10,
    signals: [{ code: "polish_pressure_cu", digits: 2 }],
    perWafer: true,
    faults: [
      { signal: "polish_pressure_cu", direction: -1, defect: "붙음", result: "copper_left", label: "압력 떨어짐", drift: [9.2, 10.5], measured: true },
    ],
  },
  { process: "metal", name: "배선 검사", minutes: 30, every: 30, signals: [], faults: [], inspect: "metal" },
  {
    process: "eds",
    name: "전기 검사",
    minutes: 50,
    every: 10,
    signals: [{ code: "contact_resistance", digits: 2 }],
    perWafer: true,
    faults: [
      { signal: "contact_resistance", direction: 1, defect: "과검", result: "eds_overkill", label: "바늘 더러워짐", drift: [2, 3], measured: true },
    ],
  },
  {
    process: "eds",
    name: "온도 검사",
    minutes: 50,
    every: 10,
    signals: [{ code: "chuck_temp", digits: 1 }],
    perWafer: true,
    faults: [
      { signal: "chuck_temp", direction: -1, defect: "미검", result: "eds_escape", label: "온도 떨어짐", drift: [4, 6], measured: true },
    ],
  },
  {
    process: "eds",
    name: "칩 수리",
    minutes: 50,
    every: 10,
    signals: [{ code: "laser_energy", digits: 3 }],
    perWafer: true,
    faults: [
      { signal: "laser_energy", direction: -1, defect: "수리 실패", result: "eds_repair", label: "레이저 약해짐", drift: [4, 5], measured: true },
    ],
  },
  { process: "eds", name: "수율 판정", minutes: 30, every: 30, signals: [], faults: [], inspect: "eds" },
  // 여기부터는 웨이퍼 한 장에서 나온 칩을 한 묶음으로 다룬다
  {
    process: "packaging",
    name: "자르기",
    minutes: 50,
    every: 10,
    signals: [{ code: "dicing_feed", digits: 1 }],
    perWafer: true,
    faults: [
      { signal: "dicing_feed", direction: 1, defect: "깨짐", result: "chipping", label: "너무 빨리 자름", drift: [4, 5], measured: true },
    ],
  },
  {
    process: "packaging",
    name: "칩 붙이기",
    minutes: 50,
    every: 10,
    signals: [{ code: "attach_force", digits: 2 }],
    perWafer: true,
    faults: [
      { signal: "attach_force", direction: -1, defect: "들뜸", result: "attach_void", label: "누르는 힘 약해짐", drift: [3, 4], measured: true },
    ],
  },
  {
    process: "packaging",
    name: "선 잇기",
    minutes: 50,
    every: 10,
    signals: [{ code: "bond_power", digits: 0 }],
    perWafer: true,
    faults: [
      { signal: "bond_power", direction: -1, defect: "연결 불량", result: "wire_pull", label: "초음파 약해짐", drift: [4, 5], measured: true },
    ],
  },
  {
    process: "packaging",
    name: "감싸기",
    minutes: 50,
    every: 10,
    signals: [{ code: "mold_pressure", digits: 2 }],
    perWafer: true,
    faults: [
      { signal: "mold_pressure", direction: -1, defect: "포장 빈틈", result: "mold_void", label: "압력 떨어짐", drift: [3, 4], measured: true },
    ],
  },
  { process: "packaging", name: "최종 검사", minutes: 30, every: 30, signals: [], faults: [], inspect: "packaging" },
];

// 공정 1의 검사 단계에서 웨이퍼마다 재는 항목과 정상일 때의 값
export const RESULTS = [
  { code: "thickness", typical: 775, spread: 8, digits: 1 },
  { code: "ttv", typical: 4, spread: 1.5, digits: 1 },
  { code: "warp", typical: 16, spread: 4, digits: 1 },
  { code: "defect_count", typical: 3, spread: 3, digits: 0 },
];

export const WAFERS_PER_LOT = 5;
export const MAX_REWORK = 2; // 포토를 다시 할 수 있는 횟수. 넘으면 폐기한다
export const MAX_ACTIVE_LOTS = 10; // 한꺼번에 공장 안에 둘 수 있는 로트 수
export const TICK = 5; // 계산하는 가장 작은 시간 단위 (가상 분)
export const MINUTES_PER_SECOND = 10; // 실제 1초 = 가상 10분
export const REPAIR_MINUTES = 100; // 수리에 걸리는 시간 (실제 약 10초)
export const FAULT_CHANCE = 1 / 2500; // 가동 중인 설비가 1분 사이에 저절로 고장 날 확률
export const START_TIME = new Date("2026-12-23T14:00:00+09:00"); // 가상 시계의 출발점

export const stepIndexOf = (process: string, step: string) =>
  STEPS.findIndex((s) => s.process === process && s.name === step);

// 지금 난 고장의 종류. 어떤 신호인지 적혀 있지 않으면 첫 번째로 본다
export const faultOf = (step: Step | undefined, signal: string | null) =>
  step?.faults.find((f) => f.signal === signal) ?? step?.faults[0] ?? null;

const byRecipe = (minutes: Minutes, recipe: Recipe) =>
  typeof minutes === "number" ? minutes : minutes[recipe];

// 데우고 식히는 시간까지 더한 전체 시간
export const totalMinutes = (step: Step, recipe: Recipe) =>
  byRecipe(step.minutes, recipe) + (step.heat?.minutes ?? 0) * 2;

// 가공을 시작하고 done분이 지났을 때의 구간. 데우기 → 본 작업 → 식히기
export function phaseAt(step: Step, recipe: Recipe, done: number) {
  const main = byRecipe(step.minutes, recipe);
  const { heat } = step;
  if (!heat) return { kind: "main" as const, name: step.name, from: 0, minutes: main, every: step.every };
  if (done < heat.minutes) return { kind: "heat" as const, name: "데우기", from: 0, minutes: heat.minutes, every: heat.every };
  if (done < heat.minutes + main) {
    return { kind: "main" as const, name: step.name, from: heat.minutes, minutes: main, every: step.every };
  }
  return { kind: "cool" as const, name: "식히기", from: heat.minutes + main, minutes: heat.minutes, every: heat.every };
}

type LotState = { step: number; status: string; defect: string | null; rework: number };

// 다시 하는 중인지. 재작업은 포토에서만 한다
export const reworking = (lot: LotState) =>
  lot.rework > 0 && lot.status !== "DONE" && STEPS[lot.step]?.process === "photo";

// 로트가 지금 어디에 있는지 한마디로
export function lotState(lot: LotState) {
  if (lot.status === "DONE") return lot.defect === null ? "양품" : `불량 · ${lot.defect}`;
  const name = STEPS[lot.step]?.name ?? "알 수 없는 단계";
  const again = reworking(lot) ? ` · 재작업 ${lot.rework}` : "";
  return (lot.status === "WAITING" ? `${name} 대기` : `${name} 중`) + again;
}

// 공정 하나를 마친 로트의 결과. 아직 그 공정에 있거나 도착하지 않았으면 null
export function outcome(lot: LotState, process: string): "GOOD" | "BAD" | null {
  const first = STEPS.findIndex((s) => s.process === process);
  const last = STEPS.findLastIndex((s) => s.process === process);
  if (first === -1 || lot.step < first) return null;
  if (lot.step > last) return "GOOD"; // 불량이면 다음 공정으로 가지 못한다
  if (lot.status !== "DONE") return null;
  if (lot.defect !== null) return "BAD";
  return lot.step === last ? "GOOD" : null;
}
