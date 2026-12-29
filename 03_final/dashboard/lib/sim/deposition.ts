// 증착·이온주입 결과 계산. DB도 화면도 모른다. 신호에서 웨이퍼마다 막 두께, 홈 채움, 이온 깊이, 면저항을 구한다
export const DEPOSITION_SIGNALS = ["heater_gap", "dep_pressure", "ion_dose", "ion_energy", "anneal_temp"];

export const FILM_THICKNESS = 500; // 목표 막 두께 (nm)
const PRESSURE = 900; // mTorr
const DEPTH = { at: 20, nm: 83, power: 0.82 }; // 붕소 20keV는 83nm. 10keV의 47nm와 이어지는 비율
const CHARGE = 1.602e-19; // C
const MOBILITY = 57; // 정공 이동도 (㎠/V·s). 짙게 넣었을 때의 어림값

// 아래 비율은 방향만 실제와 같은 실습용 설정이다
const UNEVEN = { base: 0.8, perDegree: 0.22 }; // 히터의 가운데와 가장자리 온도 차가 1℃ 커지면 균일도가 0.22% 나빠진다
const GAP_LOSS = 1.2; // 압력이 5%를 넘게 오르면 1%마다 홈이 1.2% 덜 찬다
const ACTIVATION_LOSS = 0.008; // 열처리 온도가 1℃ 모자라면 제자리를 찾은 이온이 0.8% 준다

export type DepositionResult = { thickness: number; uneven: number; fill: number; depth: number; resistance: number };

// signal은 이 웨이퍼를 가공할 때 잰 값
export function depositionResult(signal: (code: string) => number): DepositionResult {
  const over = (signal("dep_pressure") / PRESSURE - 1) * 100;
  const active = 1 - Math.max(0, 1000 - signal("anneal_temp")) * ACTIVATION_LOSS;
  const ions = signal("ion_dose") * 1e15 * active; // ㎠마다 전기를 나르는 이온의 수
  return {
    thickness: FILM_THICKNESS * (1 + over / 100) ** 0.3,
    uneven: UNEVEN.base + UNEVEN.perDegree * signal("heater_gap"),
    fill: 100 - Math.max(0, over - 5) * GAP_LOSS,
    depth: DEPTH.nm * (signal("ion_energy") / DEPTH.at) ** DEPTH.power,
    resistance: 1 / (CHARGE * MOBILITY * ions),
  };
}
