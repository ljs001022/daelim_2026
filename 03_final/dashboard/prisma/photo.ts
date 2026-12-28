// 공정 3 포토의 설비와 기준값. seed.ts와 add-photo.ts가 함께 쓴다
import type { Prisma } from "../lib/generated/prisma/client";

const RECIPE = "UCSB 노광 레시피(KrF 248nm, 200nm 선)";
const FOCUS = "초점 불량";
const ALIGN = "정렬 불량";
const WIDTH = "굵기 불량";

// 트랙 한 대가 도포와 현상을 모두 맡지만, 따로 고장 날 수 있어 두 부분으로 나눈다
export const photoEquipment = [
  { order: 1, name: "트랙 도포부", step: "도포" },
  { order: 2, name: "노광기", step: "노광" },
  { order: 3, name: "트랙 현상부", step: "현상" },
  { order: 4, name: "계측 장비", step: "무늬 검사" },
];

export const photoParameters = [
  { code: "spin_speed", name: "도포 회전수", unit: "rpm", kind: "SIGNAL", step: "도포", target: 3500, lower: 3325, upper: 3675, defect: WIDTH, source: `${RECIPE}: 3500rpm (허용 폭 ±5%는 실습용 설정)` },
  { code: "dose", name: "노광량", unit: "mJ", kind: "SIGNAL", step: "노광", target: 17, lower: 16.1, upper: 17.9, defect: WIDTH, source: `${RECIPE}: 17mJ (허용 폭 약 ±5%는 실습용 설정)` },
  { code: "focus", name: "초점 어긋남", unit: "㎛", kind: "SIGNAL", step: "노광", target: 0, lower: -0.3, upper: 0.3, defect: FOCUS, source: "초점 심도 식 0.5 × 248nm / 0.57² ≈ ±0.38㎛에서 여유를 둔 실습용 설정" },
  { code: "align", name: "정렬 센서", unit: "nm", kind: "SIGNAL", step: "노광", target: 20, lower: null, upper: 80, defect: ALIGN, source: "특허 US8847416: 최소 선폭의 40% 미만 (200nm의 40%)" },
  { code: "develop_time", name: "현상 시간", unit: "초", kind: "SIGNAL", step: "현상", target: 45, lower: 40, upper: 50, defect: WIDTH, source: `${RECIPE}: 45초 (허용 폭 ±5초는 실습용 설정)` },
  { code: "cd", name: "선폭", unit: "nm", kind: "RESULT", step: "무늬 검사", target: 200, lower: 180, upper: 220, defect: WIDTH, source: `${RECIPE}: 200nm (허용 폭 ±10%는 실습용 설정)` },
  { code: "overlay", name: "정렬 오차", unit: "nm", kind: "RESULT", step: "무늬 검사", target: null, lower: null, upper: 80, defect: ALIGN, source: "특허 US8847416: 최소 선폭의 40% 미만 (200nm의 40%)" },
  { code: "contrast", name: "무늬 선명도", unit: "%", kind: "RESULT", step: "무늬 검사", target: null, lower: 70, upper: null, defect: FOCUS, source: "초점에서 계산하는 실습용 지표. 초점이 0.3㎛ 어긋나면 약 70%" },
] satisfies Omit<Prisma.ParameterCreateManyInput, "processId">[];
