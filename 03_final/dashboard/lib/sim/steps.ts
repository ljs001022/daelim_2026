// 로트가 지나가는 단계. 공정 2 산화는 이 목록 뒤에 확산로 단계를 이어 붙이면 된다
export type Step = {
  process: string; // 공정의 slug
  name: string; // Equipment.step과 같은 이름
  minutes: number; // 걸리는 시간 (가상 시간, 분)
  every: number; // 신호를 재는 간격 (분). TICK의 배수여야 한다
  signals: { code: string; digits: number }[];
  // 설비가 고장 나면 어떤 신호가 어느 쪽으로 벗어나고 어떤 불량이 생기는지. null이면 고장 나지 않는다
  fault: { signal: string; direction: 1 | -1; defect: string; result: string } | null;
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
  { process: "wafer", name: "검사", minutes: 60, every: 60, signals: [], fault: null },
];

// 마지막 검사 단계에서 웨이퍼마다 재는 항목과 정상일 때의 값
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
