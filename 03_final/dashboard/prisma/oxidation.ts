// 공정 2 산화의 설비와 기준값. seed.ts와 add-oxidation.ts가 함께 쓴다
import type { Prisma } from "../lib/generated/prisma/client";

const TEMP_SOURCE = "조지아텍 산화 실습(sums.gatech.edu): 건식 1000℃ (허용 폭 ±5℃는 실습용 설정)";
const FLOW_SOURCE = "조지아텍 산화 실습: 산소 2000sccm (허용 폭 ±10%는 실습용 설정)";
const THICKNESS = "두께 불량";
const UNIFORMITY = "균일도 불량";

export const oxidationEquipment = [
  { order: 1, name: "확산로", step: "산화" },
  { order: 2, name: "두께 측정기", step: "두께 측정" },
];

// 온도는 데우고 식히는 동안에도 재지만 step이 "산화"일 때만 판정한다
export const oxidationParameters = [
  { code: "ox_temp", name: "확산로 온도", unit: "℃", kind: "SIGNAL", step: "산화", recipe: null, target: 1000, lower: 995, upper: 1005, defect: UNIFORMITY, source: TEMP_SOURCE },
  { code: "ox_flow", name: "산소 유량", unit: "L/분", kind: "SIGNAL", step: "산화", recipe: null, target: 2, lower: 1.8, upper: 2.2, defect: THICKNESS, source: FLOW_SOURCE },
  { code: "ox_thickness", name: "산화막 두께 (건식)", unit: "nm", kind: "RESULT", step: "두께 측정", recipe: "DRY", target: 50, lower: 47.5, upper: 52.5, defect: THICKNESS, source: "목표 50nm ±5% (실습용 설정)" },
  { code: "ox_thickness", name: "산화막 두께 (습식)", unit: "nm", kind: "RESULT", step: "두께 측정", recipe: "WET", target: 500, lower: 475, upper: 525, defect: THICKNESS, source: "목표 500nm ±5% (실습용 설정)" },
  { code: "ox_uniformity", name: "균일도", unit: "%", kind: "RESULT", step: "두께 측정", recipe: null, target: null, lower: null, upper: 3, defect: UNIFORMITY, source: "3% 이하 (실습용 설정). (최대 - 최소) / (2 × 평균)" },
] satisfies Omit<Prisma.ParameterCreateManyInput, "processId">[];
