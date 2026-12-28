// 식각 결과 계산. DB도 화면도 모른다. 산화막 두께와 신호에서 웨이퍼마다 남은 막, 실리콘 파임, 옆면 각도를 구한다
import type { Recipe } from "./steps";

export const ETCH_SIGNALS = ["rf_power", "etch_time", "chamber_pressure"] as const;
export type EtchSignal = (typeof ETCH_SIGNALS)[number];
export type EtchHistory = Record<EtchSignal, number[]>; // 웨이퍼 순서대로 한 장에 하나씩

export const emptyEtch = (): EtchHistory => ({ rf_power: [], etch_time: [], chamber_pressure: [] });

export const isEtchSignal = (code: string): code is EtchSignal =>
  (ETCH_SIGNALS as readonly string[]).includes(code);

// UCSB Panasonic ICP#2 레시피: 0.5Pa, 900W, CF4/CHF3
const POWER = 900; // W
const PRESSURE = 0.5; // Pa
const OXIDE_RATE = 152; // 산화막이 깎이는 속도 (nm/분)
const SILICON_RATE = 138; // 실리콘이 깎이는 속도 (nm/분)

export const FILM_TARGET: Record<Recipe, number> = { DRY: 50, WET: 500 }; // 산화 공정의 목표 두께 (nm)

// 아래 값은 방향만 실제와 같은 실습용 설정이다
const OVER_ETCH = 1.1; // 막이 남지 않게 목표보다 10% 더 깎는다
const ANGLE = 85; // 레시피대로일 때 옆면 각도 (°)
const ANGLE_PER_PA = 70; // 압력이 0.1Pa 오르면 옆면이 7° 눕는다

// 레시피에 정해 둔 식각 시간 (초). 실제 두께가 아니라 목표 두께로 정한다
export const etchSeconds = (recipe: Recipe) => ((FILM_TARGET[recipe] * OVER_ETCH) / OXIDE_RATE) * 60;

export type EtchResult = { left: number; recess: number; angle: number };

// 웨이퍼 한 장의 결과. 신호가 하나라도 없으면 계산할 수 없다
export function etchResult(
  recipe: Recipe,
  oxide: number, // 공정 2에서 잰 산화막 두께 (nm)
  history: EtchHistory,
  waferNo: number,
): EtchResult | null {
  const [power, late, pressure] = ETCH_SIGNALS.map((code) => history[code][waferNo - 1] ?? history[code].at(-1));
  if (power === undefined || late === undefined || pressure === undefined) return null;

  const speed = power / POWER; // 출력이 약하면 그만큼 천천히 깎인다
  const minutes = (etchSeconds(recipe) / 60) * (1 + late / 100);
  const needed = oxide / (OXIDE_RATE * speed); // 이 웨이퍼의 막을 다 깎는 데 걸리는 시간
  return {
    left: Math.max(0, needed - minutes) * OXIDE_RATE * speed,
    recess: Math.max(0, minutes - needed) * SILICON_RATE * speed,
    angle: ANGLE - Math.max(0, pressure - PRESSURE) * ANGLE_PER_PA,
  };
}
