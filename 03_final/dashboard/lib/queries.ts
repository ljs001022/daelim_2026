import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { excess, isAbnormal } from "@/lib/status";

// 공정 하나의 설비, 기준, 작업, 측정값을 모두 읽고 이상 목록을 만든다
export async function getProcessDetail(slug: string) {
  await connection(); // 빌드할 때가 아니라 화면을 열 때마다 DB를 읽는다

  const process = await prisma.process.findUnique({
    where: { slug },
    include: {
      parameters: { orderBy: { id: "asc" } },
      equipment: {
        orderBy: [{ order: "asc" }, { id: "asc" }],
        include: {
          runs: {
            orderBy: { startedAt: "asc" },
            include: { readings: { orderBy: { measuredAt: "asc" } } },
          },
        },
      },
    },
  });
  if (!process) return null;

  const runs = process.equipment.flatMap(({ runs, ...equipment }) =>
    runs.map((run) => ({ ...run, equipment })),
  );

  // 같은 로트, 같은 항목의 이상은 한 건으로 묶는다
  const alerts = runs
    .flatMap((run) =>
      process.parameters.flatMap((parameter) => {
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

  return { ...process, runs, alerts };
}

export type ProcessDetail = NonNullable<Awaited<ReturnType<typeof getProcessDetail>>>;

// 설비 관리 화면: 공정 1~6의 설비와 설비마다 가장 최근 작업의 상태
export async function getEquipmentByProcess() {
  await connection();

  const processes = await prisma.process.findMany({
    orderBy: { order: "asc" },
    include: {
      equipment: {
        orderBy: [{ order: "asc" }, { id: "asc" }],
        include: {
          _count: { select: { runs: true } },
          runs: {
            orderBy: { startedAt: "desc" },
            take: 1,
            include: { readings: { include: { parameter: true } } },
          },
        },
      },
    },
  });

  return processes.map((process) => ({
    ...process,
    equipment: process.equipment.map(({ runs: [latest], _count, ...equipment }) => ({
      ...equipment,
      runCount: _count.runs,
      lotNo: latest?.lotNo ?? null,
      running: latest !== undefined && latest.endedAt === null,
      abnormal: latest?.readings.some((r) => isAbnormal(r.parameter, r)) ?? false,
    })),
  }));
}
