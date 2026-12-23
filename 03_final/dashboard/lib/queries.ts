import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { excess, isAbnormal } from "@/lib/status";

const RECENT_LOTS = 8; // 화면에는 최근 로트만 보여 준다

// 공정 하나의 설비, 기준, 작업, 측정값을 읽고 이상 목록을 만든다.
// DB가 멀리 있어서 서로 기다릴 필요가 없는 조회는 동시에 보낸다
export async function getProcessDetail(slug: string) {
  await connection(); // 빌드할 때가 아니라 화면을 열 때마다 DB를 읽는다

  const [process, parameters, equipmentRows, latestRuns] = await Promise.all([
    prisma.process.findUnique({ where: { slug } }),
    prisma.parameter.findMany({ where: { process: { slug } }, orderBy: { id: "asc" } }),
    prisma.equipment.findMany({
      where: { process: { slug } },
      orderBy: [{ order: "asc" }, { id: "asc" }],
    }),
    prisma.run.findMany({
      where: { equipment: { process: { slug } } },
      orderBy: { startedAt: "desc" },
      take: RECENT_LOTS * 10,
    }),
  ]);
  if (!process) return null;

  const lots = new Set([...new Set(latestRuns.map((r) => r.lotNo))].slice(0, RECENT_LOTS));
  const runRows = latestRuns.filter((r) => lots.has(r.lotNo) || r.endedAt === null).reverse();
  const readings = await prisma.reading.findMany({
    where: { runId: { in: runRows.map((r) => r.id) } },
    orderBy: { measuredAt: "asc" },
  });

  const equipmentById = new Map(equipmentRows.map((e) => [e.id, e]));
  const runs = runRows.flatMap((run) => {
    const equipment = equipmentById.get(run.equipmentId);
    if (!equipment) return [];
    return [{ ...run, equipment, readings: readings.filter((r) => r.runId === run.id) }];
  });
  const equipment = equipmentRows.map((e) => ({
    ...e,
    runs: runs.filter((r) => r.equipmentId === e.id),
  }));

  // 같은 로트, 같은 항목의 이상은 한 건으로 묶는다
  const alerts = runs
    .flatMap((run) =>
      parameters.flatMap((parameter) => {
        const bad = run.readings.filter(
          (r) => r.parameterId === parameter.id && isAbnormal(parameter, r),
        );
        if (bad.length === 0) return [];
        const worst = bad.reduce((a, b) =>
          excess(parameter, b.value) > excess(parameter, a.value) ? b : a,
        );
        return [
          {
            runId: run.id,
            lotNo: run.lotNo,
            equipment: run.equipment,
            parameter,
            count: bad.length,
            worst: worst.value,
            firstAt: bad[0].measuredAt,
          },
        ];
      }),
    )
    .sort((a, b) => b.firstAt.getTime() - a.firstAt.getTime());

  return { ...process, parameters, equipment, runs, alerts };
}

export type ProcessDetail = NonNullable<Awaited<ReturnType<typeof getProcessDetail>>>;

// 시뮬레이션 상태와 지금까지 투입한 로트
export async function getSimulation() {
  await connection();
  const [sim, lots] = await Promise.all([
    prisma.simulation.findUnique({ where: { id: 1 } }),
    prisma.lot.findMany({ orderBy: { id: "asc" } }),
  ]);
  return sim && { ...sim, lots };
}

export type SimulationDetail = NonNullable<Awaited<ReturnType<typeof getSimulation>>>;

// 설비 관리 화면: 공정 1~6의 설비와 설비마다 가장 최근 작업의 상태
export async function getEquipmentByProcess() {
  await connection();

  const [processes, equipment, runs] = await Promise.all([
    prisma.process.findMany({ orderBy: { order: "asc" } }),
    prisma.equipment.findMany({
      orderBy: [{ order: "asc" }, { id: "asc" }],
      include: { _count: { select: { runs: true } } },
    }),
    prisma.run.findMany({ distinct: ["equipmentId"], orderBy: { startedAt: "desc" } }),
  ]);

  return processes.map((process) => ({
    ...process,
    equipment: equipment
      .filter((e) => e.processId === process.id)
      .map(({ _count, ...e }) => {
        const latest = runs.find((r) => r.equipmentId === e.id);
        return {
          ...e,
          runCount: _count.runs,
          lotNo: latest?.lotNo ?? null,
          running: latest !== undefined && latest.endedAt === null,
        };
      }),
  }));
}

// 최근 고장 이력
export async function getRecentFaults() {
  await connection();
  return prisma.fault.findMany({
    orderBy: { id: "desc" },
    take: 20,
    include: { equipment: { select: { name: true } } },
  });
}
