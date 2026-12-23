// 예시 데이터. 실행: npx prisma db seed
// 주의: 공정 테이블을 모두 비우고 다시 채운다. 직접 넣은 공정 데이터도 지워진다
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../lib/generated/prisma/client";
import { PROCESSES } from "../lib/processes";
import { START_TIME } from "../lib/sim/steps";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }),
});

const EXAMPLE = "실습용 예시값 (근거 자료 조사 필요)";
const FLATNESS = "두께 · 평탄도 불량";

const waferEquipment = [
  { order: 1, name: "단결정 성장로", step: "잉곳 성장" },
  { order: 2, name: "와이어 쏘", step: "절단" },
  { order: 3, name: "연마 장비", step: "연마" },
  { order: 4, name: "세정 장비", step: "세정" },
  { order: 5, name: "검사 장비", step: "검사" },
];

const waferParameters = [
  { code: "pull_speed", name: "인상 속도", unit: "mm/분", kind: "SIGNAL", step: "잉곳 성장", target: 1, lower: 0.8, upper: 1.2, defect: "결정 결함", source: EXAMPLE },
  { code: "slurry_temp", name: "슬러리 온도", unit: "℃", kind: "SIGNAL", step: "절단", target: 25, lower: 23, upper: 27, defect: FLATNESS, source: EXAMPLE },
  { code: "wire_tension", name: "와이어 장력", unit: "N", kind: "SIGNAL", step: "절단", target: 25, lower: 23, upper: 27, defect: FLATNESS, source: EXAMPLE },
  { code: "polish_pressure", name: "연마 압력", unit: "bar", kind: "SIGNAL", step: "연마", target: 0.15, lower: 0.12, upper: 0.18, defect: FLATNESS, source: "300mm 연마 특허의 압력 범위 (원문 확인 필요)" },
  { code: "water_flow", name: "초순수 유량", unit: "L/분", kind: "SIGNAL", step: "세정", target: 20, lower: 17, upper: 23, defect: "표면 결함", source: EXAMPLE },
  { code: "thickness", name: "두께", unit: "㎛", kind: "RESULT", step: "검사", target: 775, lower: 750, upper: 800, defect: FLATNESS, source: "300mm 표준 두께, 판매사 사양 ±25㎛" },
  { code: "ttv", name: "두께 편차", unit: "㎛", kind: "RESULT", step: "검사", target: null, lower: null, upper: 10, defect: FLATNESS, source: "판매사 사양 (5~10㎛ 이하)" },
  { code: "warp", name: "휨", unit: "㎛", kind: "RESULT", step: "검사", target: null, lower: null, upper: 30, defect: FLATNESS, source: "판매사 사양 (30㎛ 이하)" },
  { code: "defect_count", name: "결함 수", unit: "개", kind: "RESULT", step: "검사", target: null, lower: null, upper: 10, defect: "결정 · 표면 결함", source: EXAMPLE },
] satisfies Omit<Prisma.ParameterCreateManyInput, "processId">[];

// 실행할 때마다 같은 값이 나오는 작은 흔들림 (-1 ~ 1)
const noise = (seed: number) => Math.sin(seed * 12.9898) * Math.cos(seed * 4.1414);

const HOUR = 60 * 60 * 1000;

// 하루에 한 로트씩. W03은 절단 중 슬러리 온도가 올라가 휨 불량이 난 로트, W04는 절단이
// 막 끝나는 중이라 시뮬레이션이 이어받는다
const waferLots = [
  { lotNo: "LOT-W01", day: "2026-12-20" },
  { lotNo: "LOT-W02", day: "2026-12-21" },
  { lotNo: "LOT-W03", day: "2026-12-22", overheated: true },
  { lotNo: "LOT-W04", day: "2026-12-23", cutting: true },
];

async function seedWafer(tx: Prisma.TransactionClient, processId: number) {
  const equipment = await tx.equipment.createManyAndReturn({
    data: waferEquipment.map((e) => ({ ...e, processId })),
  });
  const parameters = await tx.parameter.createManyAndReturn({
    data: waferParameters.map((p) => ({ ...p, processId })),
  });
  const equipmentId = (step: string) => equipment.find((e) => e.step === step)!.id;
  const parameterId = (code: string) => parameters.find((p) => p.code === code)!.id;

  const readings: Prisma.ReadingCreateManyInput[] = [];

  for (const [i, lot] of waferLots.entries()) {
    const midnight = new Date(`${lot.day}T00:00:00+09:00`).getTime();
    const at = (hour: number) => new Date(midnight + hour * HOUR);
    const addRun = (step: string, from: number, to: number | null) =>
      tx.run.create({
        data: {
          equipmentId: equipmentId(step),
          lotNo: lot.lotNo,
          startedAt: at(from),
          endedAt: to === null ? null : at(to),
          doneMinutes: to === null ? 330 : 0, // 절단에 걸리는 시간을 다 채운 상태
        },
      });

    await addRun("잉곳 성장", -14, 6); // 전날 10시부터 이날 6시까지

    const cut = await addRun("절단", 8, lot.cutting ? null : 14);
    for (let k = 0; k < 12; k++) {
      const seed = i * 100 + k;
      const heat = lot.overheated ? Math.max(0, k - 4) * 0.65 : 0; // 2시간 뒤부터 온도 상승
      const base = { runId: cut.id, measuredAt: at(8 + k * 0.5), step: "절단" };
      readings.push(
        { ...base, parameterId: parameterId("slurry_temp"), value: round(24.8 + noise(seed + 1) * 0.6 + heat, 1) },
        { ...base, parameterId: parameterId("wire_tension"), value: round(25 + noise(seed + 50) * 0.8, 1) },
      );
    }
    if (lot.cutting) continue;

    const polish = await addRun("연마", 15, 17);
    for (let k = 0; k < 8; k++) {
      readings.push({
        runId: polish.id,
        parameterId: parameterId("polish_pressure"),
        value: round(0.15 + noise(i * 100 + k + 70) * 0.012, 3),
        measuredAt: at(15 + k * 0.25),
        step: "연마",
      });
    }

    await addRun("세정", 17.5, 18);

    const inspect = await addRun("검사", 18.5, 19);
    for (let waferNo = 1; waferNo <= 5; waferNo++) {
      const seed = i * 100 + waferNo;
      const base = { runId: inspect.id, measuredAt: at(18.5 + waferNo * 0.05), step: "검사", waferNo };
      // 온도가 올라간 뒤에 잘린 부분일수록 많이 휜다
      const bend = lot.overheated ? 5 + waferNo * 4 : 0;
      readings.push(
        { ...base, parameterId: parameterId("thickness"), value: round(775 + noise(seed + 10) * 8, 1) },
        { ...base, parameterId: parameterId("ttv"), value: round(4 + noise(seed + 20) * 1.5 + bend * 0.28, 1) },
        { ...base, parameterId: parameterId("warp"), value: round(16 + noise(seed + 30) * 4 + bend, 1) },
        { ...base, parameterId: parameterId("defect_count"), value: Math.round(3 + noise(seed + 40) * 3) },
      );
    }
  }

  await tx.reading.createMany({ data: readings });
  return readings.length;
}

function round(value: number, digits: number) {
  return Number(value.toFixed(digits));
}

async function main() {
  // 하나의 트랜잭션이라 중간에 실패하면 이전 데이터가 그대로 남는다
  const count = await prisma.$transaction(
    async (tx) => {
      await tx.lot.deleteMany();
      await tx.simulation.deleteMany();
      await tx.process.deleteMany(); // 연결된 설비, 항목, 작업, 측정값도 함께 지워진다
      const processes = await tx.process.createManyAndReturn({ data: PROCESSES });
      await tx.simulation.create({ data: { id: 1, now: START_TIME } });
      await tx.lot.create({
        data: { lotNo: "LOT-W04", step: 1, status: "PROCESSING", createdAt: new Date("2026-12-22T10:00:00+09:00") },
      });
      return seedWafer(tx, processes.find((p) => p.slug === "wafer")!.id);
    },
    { timeout: 60_000 },
  );
  console.log(`공정 ${PROCESSES.length}개, 측정값 ${count}개를 넣었습니다.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
