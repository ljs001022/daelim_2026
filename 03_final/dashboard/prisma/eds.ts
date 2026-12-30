// 공정 7 EDS의 설비와 기준값. seed.ts와 add-eds-packaging.ts가 함께 쓴다
import type { Prisma } from "../lib/generated/prisma/client";

const OVERKILL = "과검";
const ESCAPE = "미검";
const REPAIR = "수리 실패";
const JUDGE = "수율 판정";

export const edsEquipment = [
  { order: 1, name: "전기 테스터", step: "전기 검사" },
  { order: 2, name: "온도 프로버", step: "온도 검사" },
  { order: 3, name: "레이저 수리 장비", step: "칩 수리" },
  { order: 4, name: "재측정 테스터", step: JUDGE },
];

export const edsParameters = [
  { code: "contact_resistance", name: "바늘 접촉 저항", unit: "Ω", kind: "SIGNAL", step: "전기 검사", target: 0.8, lower: null, upper: 2, defect: OVERKILL, source: "바늘에 이물이 쌓이면 접촉 저항이 올라 멀쩡한 칩을 불량으로 본다 (특허 US7202683 등, 검색 요약). 2Ω은 실습용 설정" },
  { code: "chuck_temp", name: "받침대 온도", unit: "℃", kind: "SIGNAL", step: "온도 검사", target: 85, lower: 82, upper: 88, defect: ESCAPE, source: "실습용 설정. 뜨거울 때만 드러나는 불량을 찾는 온도 (85±3℃)" },
  { code: "laser_energy", name: "레이저 세기", unit: "µJ", kind: "SIGNAL", step: "칩 수리", target: 1, lower: 0.95, upper: 1.05, defect: REPAIR, source: "실습용 설정. 약하면 불량 회로를 끊지 못한다" },
  { code: "eds_yield", name: "수율", unit: "%", kind: "RESULT", step: JUDGE, target: null, lower: 80, upper: null, defect: null, source: "양품 수 ÷ 전체 칩 수 × 100 (강의 자료). 80%는 실습용 설정" },
  { code: "eds_overkill", name: "과검", unit: "%", kind: "RESULT", step: JUDGE, target: null, lower: null, upper: 2, defect: OVERKILL, source: "멀쩡한데 버린 칩의 비율 (강의 자료). 다시 재서 찾는다고 본 실습용 설정" },
  { code: "eds_escape", name: "미검", unit: "%", kind: "RESULT", step: JUDGE, target: null, lower: null, upper: 2, defect: ESCAPE, source: "불량인데 통과한 칩의 비율 (강의 자료). 다시 재서 찾는다고 본 실습용 설정" },
  { code: "eds_repair", name: "수리 성공률", unit: "%", kind: "RESULT", step: JUDGE, target: null, lower: 70, upper: null, defect: REPAIR, source: "실습용 설정" },
  // 칩 하나하나의 판정. 기준이 없는 기록이라 표에는 넣지 않고 웨이퍼 지도에만 쓴다 (position은 칩의 가로,세로 위치)
  { code: "chip", name: "칩 판정", unit: "", kind: "RESULT", step: JUDGE, target: null, lower: null, upper: null, defect: null, source: "1 불량, 2 살린 칩, 3 잘못 버린 칩, 4 놓친 불량" },
] satisfies Omit<Prisma.ParameterCreateManyInput, "processId">[];
