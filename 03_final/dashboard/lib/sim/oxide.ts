// 산화막 두께와 균일도 계산. DB도 화면도 모른다
import type { Recipe } from "./steps";

export const POSITIONS = ["입구", "중앙", "출구"] as const;
export type Position = (typeof POSITIONS)[number];
export type TempHistory = Record<Position, number[]>; // 산화 중에 일정한 간격으로 잰 온도 (℃)

// Deal-Grove 상수 (위키백과 표, <100>). 속도 = c × exp(-e / kT)
// linear는 B/A (㎛/시간), parabolic은 B (㎛²/시간), initial은 처음 산화막 (㎛)
const DEAL_GROVE = {
  DRY: { linear: { c: 3.71e6, e: 2.0 }, parabolic: { c: 772, e: 1.23 }, initial: 0.025 },
  WET: { linear: { c: 9.7e7, e: 2.05 }, parabolic: { c: 386, e: 0.78 }, initial: 0 },
};
const BOLTZMANN = 8.617e-5; // eV/K

// x² + Ax = B(t + τ)를 측정 간격마다 이어서 푼다. 결과는 nm
export function oxideThickness(recipe: Recipe, temps: number[], minutesEach: number) {
  const { linear, parabolic, initial } = DEAL_GROVE[recipe];
  let x = initial;
  for (const celsius of temps) {
    const rate = ({ c, e }: { c: number; e: number }) =>
      c * Math.exp(-e / (BOLTZMANN * (celsius + 273.15)));
    const b = rate(parabolic);
    const a = b / rate(linear);
    const c = x * x + a * x + b * (minutesEach / 60);
    x = (-a + Math.sqrt(a * a + 4 * c)) / 2;
  }
  return x * 1000;
}

// 웨이퍼 1번은 입구, 3번은 중앙, 5번은 출구. 2번과 4번은 양옆의 가운데 온도로 본다
export function waferTemps(history: TempHistory): number[][] {
  const middle = (a: number[], b: number[]) => a.map((v, i) => (v + (b[i] ?? v)) / 2);
  const { 입구: inlet, 중앙: center, 출구: outlet } = history;
  return [inlet, middle(inlet, center), center, middle(center, outlet), outlet];
}

export const waferPosition = (waferNo: number): Position | null =>
  ({ 1: "입구", 3: "중앙", 5: "출구" } as const)[waferNo] ?? null;

// 로트 안의 두께 차이 (%). (최대 - 최소) / (2 × 평균) × 100
export function uniformity(values: number[]): number | null {
  if (values.length === 0) return null;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return Number((((Math.max(...values) - Math.min(...values)) / (2 * mean)) * 100).toFixed(2));
}
