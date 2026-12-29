// 공정 5 증착·이온주입의 설비와 기준값. seed.ts와 add-deposition-metal.ts가 함께 쓴다
import type { Prisma } from "../lib/generated/prisma/client";

const UNEVEN = "두께 불균일";
const VOID = "빈틈";
const IMPLANT = "이온주입 불량";
const CHECK = "막·저항 검사";

export const depositionEquipment = [
  { order: 1, name: "CVD 장비", step: "증착" },
  { order: 2, name: "이온 주입기", step: "이온주입" },
  { order: 3, name: "열처리 장비", step: "열처리" },
  { order: 4, name: "저항 검사 장비", step: CHECK },
];

export const depositionParameters = [
  { code: "heater_gap", name: "히터 온도 차", unit: "℃", kind: "SIGNAL", step: "증착", target: 3, lower: null, upper: 10, defect: UNEVEN, source: "실습용 설정. 웨이퍼 가운데와 가장자리의 온도 차 (증착 온도는 350℃)" },
  { code: "dep_pressure", name: "증착 압력", unit: "mTorr", kind: "SIGNAL", step: "증착", target: 900, lower: 855, upper: 945, defect: VOID, source: "미시간대 LNF 산화막 CVD 레시피: 350℃, 900mTorr, 44.5nm/분 (검색 요약으로만 확인, 허용 폭 ±5%는 실습용 설정)" },
  { code: "ion_dose", name: "이온 양", unit: "×10¹⁵", kind: "SIGNAL", step: "이온주입", target: 1, lower: 0.95, upper: 1.05, defect: IMPLANT, source: "실습용 설정. 1㎠에 넣는 붕소의 수로, 짙게 넣을 때의 어림값" },
  { code: "ion_energy", name: "쏘는 힘", unit: "keV", kind: "SIGNAL", step: "이온주입", target: 20, lower: 19, upper: 21, defect: IMPLANT, source: "실습용 설정. 깊이는 워싱턴대 강의 자료의 붕소 표(20keV에서 0.083㎛)를 따른다" },
  { code: "anneal_temp", name: "열처리 온도", unit: "℃", kind: "SIGNAL", step: "열처리", target: 1000, lower: 990, upper: 1010, defect: IMPLANT, source: "급속 열처리 연구에서 쓰는 900~1050℃ 안의 값 (허용 폭 ±10℃는 실습용 설정)" },
  { code: "film_thickness", name: "막 두께", unit: "nm", kind: "RESULT", step: CHECK, target: 500, lower: 450, upper: 550, defect: UNEVEN, source: "실습용 설정 (목표 500nm ±10%)" },
  { code: "film_uniformity", name: "막 균일도", unit: "%", kind: "RESULT", step: CHECK, target: null, lower: null, upper: 3, defect: UNEVEN, source: "산화막 균일도와 같은 기준으로 둔 실습용 설정" },
  { code: "gap_fill", name: "홈 채움", unit: "%", kind: "RESULT", step: CHECK, target: null, lower: 95, upper: null, defect: VOID, source: "실습용 설정 (강의 자료의 빈틈)" },
  { code: "implant_depth", name: "이온 깊이", unit: "nm", kind: "RESULT", step: CHECK, target: 83, lower: 76, upper: 90, defect: IMPLANT, source: "워싱턴대 강의 자료의 붕소 표: 20keV에서 0.083㎛ (허용 폭 약 ±8%는 실습용 설정)" },
  { code: "sheet_resistance", name: "면저항", unit: "Ω/□", kind: "RESULT", step: CHECK, target: 110, lower: 99, upper: 121, defect: IMPLANT, source: "이온 양과 정공 이동도 57㎠/V·s로 계산한 값 (허용 폭 ±10%는 실습용 설정)" },
] satisfies Omit<Prisma.ParameterCreateManyInput, "processId">[];
