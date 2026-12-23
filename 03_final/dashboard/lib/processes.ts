// 전공정 목록. 메뉴와 기본 데이터(prisma/seed.ts)가 함께 쓴다
export const PROCESSES = [
  { order: 1, slug: "wafer", name: "웨이퍼 제조", ready: true },
  { order: 2, slug: "oxidation", name: "산화", ready: false },
  { order: 3, slug: "photo", name: "포토", ready: false },
  { order: 4, slug: "etch", name: "식각", ready: false },
  { order: 5, slug: "deposition", name: "증착 · 이온주입", ready: false },
  { order: 6, slug: "metal", name: "금속 배선", ready: false },
];
