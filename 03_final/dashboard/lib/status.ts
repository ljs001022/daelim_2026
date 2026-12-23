// 정상/이상 판정은 모두 여기서 한다
type Limits = { step: string | null; lower: number | null; upper: number | null };

// 항목에 정해 둔 단계에서 잰 값만 판정한다 (예: 산화로를 데우는 동안의 낮은 온도는 이상이 아니다)
export function isAbnormal(limits: Limits, reading: { value: number; step: string }) {
  if (limits.step !== null && limits.step !== reading.step) return false;
  return excess(limits, reading.value) > 0;
}

// 정상 범위를 얼마나 벗어났는지. 범위 안이면 0
export function excess({ lower, upper }: Pick<Limits, "lower" | "upper">, value: number) {
  if (upper !== null && value > upper) return value - upper;
  if (lower !== null && value < lower) return lower - value;
  return 0;
}

export function rangeText({ lower, upper }: Pick<Limits, "lower" | "upper">, unit: string) {
  if (lower !== null && upper !== null) return `${lower}~${upper}${unit}`;
  if (upper !== null) return `${upper}${unit} 이하`;
  if (lower !== null) return `${lower}${unit} 이상`;
  return "기준 없음";
}
