// 공정 4 식각의 설비와 기준값. seed.ts와 add-etch.ts가 함께 쓴다
import type { Prisma } from "../lib/generated/prisma/client";

const RECIPE = "UCSB 산화막 식각 레시피(Panasonic ICP#2)";
const RATE = "UCSB 식각 속도(산화막 152, 실리콘 138nm/분)로 계산";
const UNDER = "덜 깎임";
const OVER = "너무 깎임";
const SHAPE = "모양 불량";

export const etchEquipment = [
  { order: 1, name: "플라즈마 식각 장비", step: "식각" },
  { order: 2, name: "감광액 제거 장비", step: "감광액 제거" },
  { order: 3, name: "단면 검사 장비", step: "깎기 검사" },
];

export const etchParameters = [
  { code: "rf_power", name: "플라즈마 출력", unit: "W", kind: "SIGNAL", step: "식각", target: 900, lower: 855, upper: 945, defect: UNDER, source: `${RECIPE}: 900W (허용 폭 ±5%는 실습용 설정)` },
  { code: "etch_time", name: "식각 시간 오차", unit: "%", kind: "SIGNAL", step: "식각", target: 0, lower: -5, upper: 5, defect: OVER, source: "실습용 설정. 정해 둔 시간(건식 산화막 22초, 습식 산화막 217초)과의 차이" },
  { code: "chamber_pressure", name: "챔버 압력", unit: "Pa", kind: "SIGNAL", step: "식각", target: 0.5, lower: 0.45, upper: 0.55, defect: SHAPE, source: `${RECIPE}: 0.5Pa (허용 폭 ±10%는 실습용 설정)` },
  { code: "oxide_left", name: "남은 산화막", unit: "nm", kind: "RESULT", step: "깎기 검사", target: null, lower: null, upper: 0, defect: UNDER, source: "열린 곳의 막은 모두 없어져야 한다 (강의 자료의 덜 깎임)" },
  { code: "si_recess", name: "실리콘 파임", unit: "nm", kind: "RESULT", step: "깎기 검사", recipe: "DRY", target: null, lower: null, upper: 9, defect: OVER, source: `${RATE}. 한계(50nm 막을 20% 더 깎은 깊이)는 실습용 설정` },
  { code: "si_recess", name: "실리콘 파임", unit: "nm", kind: "RESULT", step: "깎기 검사", recipe: "WET", target: null, lower: null, upper: 90, defect: OVER, source: `${RATE}. 한계(500nm 막을 20% 더 깎은 깊이)는 실습용 설정` },
  { code: "side_angle", name: "옆면 각도", unit: "°", kind: "RESULT", step: "깎기 검사", target: null, lower: 80, upper: null, defect: SHAPE, source: "UCSB 산화막 식각 결과 약 74~86°를 참고한 실습용 설정" },
] satisfies Omit<Prisma.ParameterCreateManyInput, "processId">[];
