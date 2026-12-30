// 공정 8 패키징의 설비와 기준값. seed.ts와 add-eds-packaging.ts가 함께 쓴다
import type { Prisma } from "../lib/generated/prisma/client";

const CRACK = "깨짐";
const LIFT = "들뜸";
const WIRE = "연결 불량";
const VOID = "포장 빈틈";
const TEST = "최종 검사";

export const packagingEquipment = [
  { order: 1, name: "다이싱 쏘", step: "자르기" },
  { order: 2, name: "다이 본더", step: "칩 붙이기" },
  { order: 3, name: "와이어 본더", step: "선 잇기" },
  { order: 4, name: "몰딩 장비", step: "감싸기" },
  { order: 5, name: "최종 테스터", step: TEST },
];

export const packagingParameters = [
  { code: "dicing_feed", name: "자르는 속도", unit: "mm/s", kind: "SIGNAL", step: "자르기", target: 60, lower: 54, upper: 66, defect: CRACK, source: "특허 US6008069: 좁은 날은 약 60mm/s 아래여야 깨짐이 20㎛ 아래 (허용 폭 ±10%는 실습용 설정)" },
  { code: "attach_force", name: "붙이는 힘", unit: "N", kind: "SIGNAL", step: "칩 붙이기", target: 2, lower: 1.8, upper: 2.2, defect: LIFT, source: "실습용 설정" },
  { code: "bond_power", name: "초음파 출력", unit: "mW", kind: "SIGNAL", step: "선 잇기", target: 100, lower: 90, upper: 110, defect: WIRE, source: "실습용 설정. 약하면 금선이 제대로 붙지 않는다" },
  { code: "mold_pressure", name: "수지 압력", unit: "MPa", kind: "SIGNAL", step: "감싸기", target: 7, lower: 6.3, upper: 7.7, defect: VOID, source: "특허 실시예: 175℃, 70kgf/㎠ (약 6.9MPa, 검색 요약). 허용 폭 ±10%는 실습용 설정" },
  { code: "chipping", name: "깨진 폭", unit: "㎛", kind: "RESULT", step: TEST, target: null, lower: null, upper: 25, defect: CRACK, source: "특허 US6008069의 20~30㎛ 사이로 둔 실습용 설정" },
  { code: "attach_void", name: "붙인 면 빈틈", unit: "%", kind: "RESULT", step: TEST, target: null, lower: null, upper: 5, defect: LIFT, source: "실습용 설정" },
  { code: "wire_pull", name: "선 당김 세기", unit: "gf", kind: "RESULT", step: TEST, target: null, lower: 3, upper: null, defect: WIRE, source: "미군 규격 MIL-STD-883 방법 2011.7 표 I: 지름 0.001인치 금선은 감싸기 전 3.0gf 이상" },
  { code: "mold_void", name: "수지 빈틈", unit: "%", kind: "RESULT", step: TEST, target: null, lower: null, upper: 1, defect: VOID, source: "실습용 설정" },
  { code: "final_yield", name: "최종 양품률", unit: "%", kind: "RESULT", step: TEST, target: null, lower: 95, upper: null, defect: null, source: "실습용 설정. EDS가 놓친 불량 칩도 여기서 드러난다" },
] satisfies Omit<Prisma.ParameterCreateManyInput, "processId">[];
