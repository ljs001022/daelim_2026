// 가짜 공정 데이터. 8회차에 실시간 서버 데이터로 바뀐다.
export type Line = {
  id: number;
  name: string;
  yield: number; // 수율 (%)
  temp: number; // 온도 (℃)
};

export const TEMP_LIMIT = 80; // 기준 온도 (℃)

export const initialLines: Line[] = [
  { id: 1, name: "라인 1", yield: 97.4, temp: 74.0 },
  { id: 2, name: "라인 2", yield: 96.8, temp: 76.5 },
  { id: 3, name: "라인 3", yield: 95.9, temp: 79.0 },
  { id: 4, name: "라인 4", yield: 98.1, temp: 72.5 },
];

function wiggle(value: number, amount: number, min: number, max: number) {
  const next = value + (Math.random() - 0.5) * amount;
  return Math.min(max, Math.max(min, next));
}

// 1초 뒤의 데이터: 수율과 온도를 조금씩 흔든다
export function nextTick(lines: Line[]): Line[] {
  return lines.map((line) => ({
    ...line,
    yield: wiggle(line.yield, 0.6, 92, 99.5),
    temp: wiggle(line.temp, 2.4, 68, 86),
  }));
}
