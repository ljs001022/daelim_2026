// 공정 6 금속 배선의 설비와 기준값. seed.ts와 add-deposition-metal.ts가 함께 쓴다
import type { Prisma } from "../lib/generated/prisma/client";

const OPEN = "끊김";
const SHORT = "붙음";
const VOID = "배선 빈틈";

export const metalEquipment = [
  { order: 1, name: "PVD 장비", step: "막 입히기" },
  { order: 2, name: "도금 장비", step: "구리 채우기" },
  { order: 3, name: "구리 연마 장비", step: "구리 갈기" },
  { order: 4, name: "배선 검사 장비", step: "배선 검사" },
];

export const metalParameters = [
  { code: "seed_thickness", name: "씨앗층 두께", unit: "nm", kind: "SIGNAL", step: "막 입히기", target: 100, lower: 90, upper: 110, defect: VOID, source: "특허 US6610151 등: 구리 씨앗층 100~200nm (허용 폭 ±10%는 실습용 설정)" },
  { code: "plating_current", name: "도금 전류", unit: "mA/㎠", kind: "SIGNAL", step: "구리 채우기", target: 10, lower: 9.5, upper: 10.5, defect: OPEN, source: "실습용 설정. 쌓이는 두께는 패러데이 법칙으로 계산한다 (10mA/㎠에서 약 220nm/분)" },
  { code: "polish_pressure_cu", name: "가는 압력", unit: "psi", kind: "SIGNAL", step: "구리 갈기", target: 2, lower: 1.9, upper: 2.1, defect: SHORT, source: "실습용 설정. 갈리는 양은 누르는 힘에 비례한다 (프레스턴 식)" },
  { code: "copper_left", name: "남은 구리", unit: "nm", kind: "RESULT", step: "배선 검사", target: null, lower: null, upper: 0, defect: SHORT, source: "배선 사이에 구리가 남으면 옆 배선과 붙는다 (강의 자료의 붙음)" },
  { code: "copper_fill", name: "구리 채움", unit: "%", kind: "RESULT", step: "배선 검사", target: null, lower: 97, upper: null, defect: OPEN, source: "실습용 설정. 홈 깊이는 공정 5에서 쌓은 막의 두께로 본다" },
  { code: "copper_void", name: "속 빈틈", unit: "%", kind: "RESULT", step: "배선 검사", target: null, lower: null, upper: 1, defect: VOID, source: "실습용 설정 (강의 자료의 빈틈)" },
  { code: "line_resistance", name: "배선 저항", unit: "mΩ/□", kind: "RESULT", step: "배선 검사", target: 34, lower: 30, upper: 37, defect: OPEN, source: "구리 비저항 1.68μΩ·㎝와 배선 두께로 계산한 값 (허용 폭 약 ±10%는 실습용 설정)" },
] satisfies Omit<Prisma.ParameterCreateManyInput, "processId">[];
