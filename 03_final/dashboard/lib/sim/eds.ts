// EDS(칩 전기 검사) 계산. DB도 화면도 모른다. 웨이퍼마다 칩 80개 중 어느 칩이 불량인지 정하고, 불량이 모인 모양을 가려낸다
export const EDS_SIGNALS = ["contact_resistance", "chuck_temp", "laser_energy"];
// 앞 공정에서 잰 값 가운데 칩 불량의 단서로 쓰는 것
export const EDS_CLUES = ["defect_count", "contrast", "film_uniformity", "polish_pressure_cu"];

export type Chip = { x: number; y: number };
const SIZE = 10;
const inside = (x: number, y: number) => (x - 4.5) ** 2 + (y - 4.5) ** 2 < 26;
// 둥근 웨이퍼 위에 놓인 칩 80개 (강의 자료와 같은 수)
export const CHIPS: Chip[] = Array.from({ length: SIZE * SIZE }, (_, i) => ({ x: i % SIZE, y: Math.floor(i / SIZE) })).filter(
  ({ x, y }) => inside(x, y),
);
const atEdge = ({ x, y }: Chip) => !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);

// 칩의 판정. 양품은 기록하지 않는다
export const CHIP = { BAD: 1, REPAIRED: 2, OVERKILL: 3, ESCAPED: 4 } as const;
export type JudgedChip = Chip & { code: number };

// 아래 비율은 방향만 실제와 같은 실습용 설정이다
const EDGE_FROM = 1.75; // 막 균일도가 이보다 나쁘면(%) 가장자리 칩이 모여서 불량이 된다
const LINE_FROM = 2.03; // 구리를 이보다 세게 갈면(psi) 긁힌 자국을 따라 불량이 이어진다
const CLUSTER_BELOW = 97; // 무늬가 이보다 흐리면(%) 한 구역의 칩이 모여서 불량이 된다
const OVERKILL_PER_OHM = 0.08; // 접촉 저항이 2Ω을 1Ω 넘을 때마다 멀쩡한 칩의 8%를 불량으로 잘못 본다
const MISS_PER_DEGREE = 0.06; // 82℃보다 1℃ 낮을 때마다 뜨거울 때만 드러나는 불량의 6%를 놓친다
const REPAIR_LOSS = 6; // 레이저가 0.95µJ보다 약해지는 만큼 수리에 실패한다
const NATURAL_ESCAPE = 0.25; // 정상일 때도 웨이퍼 4장에 1장은 불량 칩 하나를 놓친다

export type EdsResult = { chips: JudgedChip[]; yield: number; overkill: number; escape: number; repair: number };

// signal은 이 웨이퍼를 가공할 때 잰 값 (앞 공정의 단서까지)
export function edsResult(signal: (code: string) => number, random: () => number): EdsResult {
  const faulty = faultyChips(signal, random);
  const hidden = Math.max(0, 82 - signal("chuck_temp")) * MISS_PER_DEGREE;
  const missed = hidden > 0 ? Math.max(2, Math.round(faulty.length * Math.min(1, hidden))) : random() < NATURAL_ESCAPE ? 1 : 0;
  const escaped = faulty.slice(0, missed);
  const found = faulty.slice(missed);

  // 찾아낸 불량의 절반은 예비 회로로 바꿔 살릴 수 있다
  const repairable = Math.ceil(found.length / 2);
  const power = Math.max(0, 1 - Math.max(0, 0.95 - signal("laser_energy")) * REPAIR_LOSS);
  const repaired = Math.round(repairable * power);

  const fine = CHIPS.filter((c) => !faulty.includes(c));
  const wrong = Math.round(fine.length * Math.max(0, signal("contact_resistance") - 2) * OVERKILL_PER_OHM);
  const overkill = shuffle(fine, random).slice(0, wrong);

  const mark = (list: Chip[], code: number) => list.map((c) => ({ ...c, code }));
  const percent = (count: number) => (count / CHIPS.length) * 100;
  return {
    chips: [
      ...mark(found.slice(repaired), CHIP.BAD),
      ...mark(found.slice(0, repaired), CHIP.REPAIRED),
      ...mark(overkill, CHIP.OVERKILL),
      ...mark(escaped, CHIP.ESCAPED),
    ],
    yield: percent(CHIPS.length - (found.length - repaired) - overkill.length),
    overkill: percent(overkill.length),
    escape: percent(escaped.length),
    repair: repairable === 0 ? 100 : (repaired / repairable) * 100,
  };
}

// 실제로 불량인 칩. 앞 공정의 값이 기준 안이라도 한계에 가까우면 그 공정다운 모양으로 불량이 모인다
function faultyChips(signal: (code: string) => number, random: () => number): Chip[] {
  const chosen = new Set(shuffle(CHIPS, random).slice(0, 3 + Math.floor(signal("defect_count") / 3)));
  const pick = (list: Chip[], count: number) => shuffle(list, random).slice(0, count).forEach((c) => chosen.add(c));

  if (signal("film_uniformity") >= EDGE_FROM) pick(CHIPS.filter(atEdge), 10);
  if (signal("polish_pressure_cu") >= LINE_FROM) {
    const y = 2 + Math.floor(random() * 6);
    const x = 2 + Math.floor(random() * 2);
    pick(CHIPS.filter((c) => c.y === y && c.x >= x && c.x < x + 6), 6);
  }
  if ((signal("contrast") || 100) < CLUSTER_BELOW) { // 기록이 없으면 또렷했다고 본다
    const [x, y] = [3 + Math.floor(random() * 4), 3 + Math.floor(random() * 4)];
    pick(CHIPS.filter((c) => Math.abs(c.x - x) <= 1 && Math.abs(c.y - y) <= 1), 7);
  }
  return shuffle([...chosen], random);
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 불량이 모인 모양과, 그 모양일 때 먼저 의심할 앞 공정
export const PATTERNS = {
  LINE: { name: "선형", process: "metal", clue: "polish_pressure_cu" },
  EDGE: { name: "가장자리형", process: "deposition", clue: "film_uniformity" },
  CLUSTER: { name: "뭉침형", process: "photo", clue: "contrast" },
  SCATTER: { name: "흩어짐형", process: "wafer", clue: "defect_count" },
} as const;

// 칩의 위치만 보고 모양을 가려낸다. 잘못 버린 칩은 실제 불량이 아니므로 뺀다
export function patternOf(judged: JudgedChip[]): keyof typeof PATTERNS {
  const chips = judged.filter((c) => c.code !== CHIP.OVERKILL);
  const has = (x: number, y: number) => chips.some((c) => c.x === x && c.y === y);
  const inRow = (c: Chip, dx: number, dy: number) => [0, 1, 2, 3, 4].every((i) => has(c.x + dx * i, c.y + dy * i));
  if (chips.some((c) => inRow(c, 1, 0) || inRow(c, 0, 1))) return "LINE";
  if (chips.length >= 8 && chips.filter(atEdge).length / chips.length >= 0.6) return "EDGE";
  const near = (c: Chip) => chips.filter((d) => Math.abs(c.x - d.x) <= 1 && Math.abs(c.y - d.y) <= 1).length;
  if (CHIPS.some((c) => near(c) >= 6)) return "CLUSTER";
  return "SCATTER";
}
