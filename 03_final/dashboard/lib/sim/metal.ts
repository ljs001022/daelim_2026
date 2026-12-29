// 금속 배선 결과 계산. DB도 화면도 모른다. 절연막에 판 홈을 구리로 채우고 갈아 낸 모습을 웨이퍼마다 구한다
export const METAL_SIGNALS = ["seed_thickness", "plating_current", "polish_pressure_cu"];

// 패러데이 법칙: 두께 = 전류밀도 × 시간 × 원자량 / (전자 2개 × 패러데이 상수 × 밀도)
const COPPER = { mass: 63.55, density: 8.96, resistivity: 1.68e-8 }; // g/mol, g/㎤, Ω·m
const FARADAY = 96485; // C/mol
const PLATING_SECONDS = 218; // 10mA/㎠로 약 800nm를 채우는 시간

const PRESSURE = 2; // psi
const REMOVAL = 345; // 갈아 낼 두께 (nm). 넘친 구리 300nm보다 15% 더 간다

// 아래 비율은 방향만 실제와 같은 실습용 설정이다
const SEED_NEEDED = 85; // 씨앗층이 이보다 얇으면 끊긴 곳이 생겨 구리 속이 빈다 (nm)
const VOID_PER_NM = 0.3;
const DISHING = { ratio: 0.1, max: 10 }; // 더 갈아 낸 만큼 배선 윗면이 파인다 (nm)

export const platedThickness = (current: number) =>
  ((current / 1000) * PLATING_SECONDS * COPPER.mass * 1e7) / (2 * FARADAY * COPPER.density);

export type MetalResult = { left: number; fill: number; hollow: number; resistance: number };

// trench는 홈의 깊이 (nm). 공정 5에서 쌓은 절연막의 두께와 같다고 본다
export function metalResult(trench: number, signal: (code: string) => number): MetalResult {
  const plated = platedThickness(signal("plating_current"));
  const overflow = plated - trench; // 홈 위로 넘친 구리
  const removed = REMOVAL * (signal("polish_pressure_cu") / PRESSURE); // 프레스턴 식: 갈리는 양은 누르는 힘에 비례한다
  const dishing = Math.min(DISHING.max, Math.max(0, removed - overflow) * DISHING.ratio);
  const hollow = Math.max(0, SEED_NEEDED - signal("seed_thickness")) * VOID_PER_NM;
  const height = Math.min(plated, trench) - dishing;
  return {
    left: Math.max(0, overflow - removed),
    fill: Math.min(100, (plated / trench) * 100),
    hollow,
    resistance: (COPPER.resistivity / (height * 1e-9 * (1 - hollow / 100))) * 1000,
  };
}
