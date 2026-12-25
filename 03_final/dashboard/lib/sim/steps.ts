import { POSITIONS } from "./oxide";

// 로트가 지나가는 단계. 다음 공정은 이 목록 뒤에 이어 붙이면 된다
export type Recipe = "DRY" | "WET";
export const RECIPE_NAMES: Record<Recipe, string> = { DRY: "건식", WET: "습식" };

type Minutes = number | Record<Recipe, number>;
export type Step = {
  process: string; // 공정의 slug
  name: string; // Equipment.step과 같은 이름
  minutes: Minutes; // 걸리는 시간 (가상 시간, 분). 건식과 습식이 다르면 따로 적는다
  every: number; // 신호를 재는 간격 (분). TICK의 배수여야 한다
  // positions가 있으면 위치마다 잰다
  signals: { code: string; digits: number; positions?: readonly string[] }[];
  // 설비가 고장 나면 어떤 신호가 어느 쪽으로 벗어나고 어떤 불량이 생기는지. null이면 고장 나지 않는다
  fault: {
    signal: string;
    direction: 1 | -1;
    defect: string;
    result: string;
    position?: string; // 이 위치의 값만 벗어난다
    drift?: [number, number]; // 벗어나는 정도 (정상 폭의 절반에 대한 배수). 고장 직후와 오래된 뒤
    measured?: boolean; // true면 고장만으로 불량이 되지 않고, 뒤의 측정 결과로 정한다
  } | null;
  heat?: { minutes: number; every: number; from: number }; // 앞뒤로 데우고 식히는 시간과 시작 온도 (℃)
  capacity?: number; // 한 번에 넣는 로트 수. 없으면 1
  inspect?: "wafer" | "oxide"; // 끝날 때 웨이퍼를 검사한다. 불량이면 로트를 폐기한다
};

export const STEPS: Step[] = [
  {
    process: "wafer",
    name: "잉곳 성장",
    minutes: 480,
    every: 60,
    signals: [{ code: "pull_speed", digits: 2 }],
    fault: { signal: "pull_speed", direction: 1, defect: "결정 결함", result: "defect_count" },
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
    fault: { signal: "slurry_temp", direction: 1, defect: "휨", result: "warp" },
  },
  {
    process: "wafer",
    name: "연마",
    minutes: 120,
    every: 15,
    signals: [{ code: "polish_pressure", digits: 3 }],
    fault: { signal: "polish_pressure", direction: 1, defect: "두께 편차", result: "ttv" },
  },
  {
    process: "wafer",
    name: "세정",
    minutes: 120,
    every: 15,
    signals: [{ code: "water_flow", digits: 1 }],
    fault: { signal: "water_flow", direction: -1, defect: "표면 결함", result: "defect_count" },
  },
  { process: "wafer", name: "검사", minutes: 60, every: 60, signals: [], fault: null, inspect: "wafer" },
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
    fault: {
      signal: "ox_temp",
      direction: -1,
      defect: "균일도 불량",
      result: "ox_uniformity",
      position: "입구",
      drift: [3.8, 4.2], // 약 20℃
      measured: true,
    },
    heat: { minutes: 60, every: 15, from: 700 },
    capacity: 3,
  },
  {
    process: "oxidation",
    name: "두께 측정",
    minutes: 30,
    every: 30,
    signals: [],
    fault: null,
    inspect: "oxide",
  },
];

// 공정 1의 검사 단계에서 웨이퍼마다 재는 항목과 정상일 때의 값
export const RESULTS = [
  { code: "thickness", typical: 775, spread: 8, digits: 1 },
  { code: "ttv", typical: 4, spread: 1.5, digits: 1 },
  { code: "warp", typical: 16, spread: 4, digits: 1 },
  { code: "defect_count", typical: 3, spread: 3, digits: 0 },
];

export const WAFERS_PER_LOT = 5;
export const MAX_ACTIVE_LOTS = 10; // 한꺼번에 공장 안에 둘 수 있는 로트 수
export const TICK = 5; // 계산하는 가장 작은 시간 단위 (가상 분)
export const MINUTES_PER_SECOND = 10; // 실제 1초 = 가상 10분
export const REPAIR_MINUTES = 100; // 수리에 걸리는 시간 (실제 약 10초)
export const FAULT_CHANCE = 1 / 2500; // 가동 중인 설비가 1분 사이에 저절로 고장 날 확률
export const START_TIME = new Date("2026-12-23T14:00:00+09:00"); // 가상 시계의 출발점

export const stepIndexOf = (process: string, step: string) =>
  STEPS.findIndex((s) => s.process === process && s.name === step);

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

type LotState = { step: number; status: string; defect: string | null };

// 로트가 지금 어디에 있는지 한마디로
export function lotState(lot: LotState) {
  if (lot.status === "DONE") return lot.defect === null ? "양품" : `불량 · ${lot.defect}`;
  const name = STEPS[lot.step]?.name ?? "알 수 없는 단계";
  return lot.status === "WAITING" ? `${name} 대기` : `${name} 중`;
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
