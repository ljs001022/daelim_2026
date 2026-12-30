import { cache } from "react";
import { connection } from "next/server";
import type { Parameter, Reading } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { EDS_CLUES, type JudgedChip } from "@/lib/sim/eds";
import { uniformity } from "@/lib/sim/oxide";
import { faultOf, STEPS, stepIndexOf } from "@/lib/sim/steps";
import { excess, isAbnormal } from "@/lib/status";

const RECENT_LOTS = 8; // 화면에는 최근 로트만 보여 준다
const CHIP_RECORD = "chip"; // 칩마다 남긴 판정. 양이 많고 기준도 없어서 웨이퍼 지도에서만 읽는다

// 균일도는 저장하지 않고, 작업 하나의 웨이퍼별 산화막 두께에서 계산해 측정값처럼 다룬다
function uniformityOf(readings: Reading[], parameters: Parameter[]): Reading[] {
  const uniform = parameters.find((p) => p.code === "ox_uniformity");
  const thickness = new Set(parameters.filter((p) => p.code === "ox_thickness").map((p) => p.id));
  const measured = readings.filter((r) => thickness.has(r.parameterId));
  const value = uniformity(measured.map((r) => r.value));
  if (!uniform || value === null) return [];
  return [{ ...measured[0], id: -measured[0].id, parameterId: uniform.id, value, waferNo: null, position: null }];
}

// 공정 하나의 설비, 기준, 작업, 측정값을 읽고 이상 목록을 만든다.
// DB가 멀리 있어서 서로 기다릴 필요가 없는 조회는 동시에 보낸다.
// 공장 그림과 아래 화면이 같은 값을 쓰므로, 요청 하나에서는 한 번만 읽는다 (cache)
export const getProcessDetail = cache(async (slug: string) => {
  await connection(); // 빌드할 때가 아니라 화면을 열 때마다 DB를 읽는다

  const [process, parameters, equipmentRows, latestRuns, reworked] = await Promise.all([
    prisma.process.findUnique({ where: { slug } }),
    prisma.parameter.findMany({ where: { process: { slug }, code: { not: CHIP_RECORD } }, orderBy: { id: "asc" } }),
    prisma.equipment.findMany({
      where: { process: { slug } },
      orderBy: [{ order: "asc" }, { id: "asc" }],
    }),
    prisma.run.findMany({
      where: { equipment: { process: { slug } } },
      orderBy: { startedAt: "desc" },
      take: RECENT_LOTS * 12, // 포토는 로트 하나가 4단계를 세 번까지 거친다
    }),
    prisma.lot.findMany({ where: { rework: { gt: 0 } }, select: { lotNo: true, rework: true } }),
  ]);
  if (!process) return null;

  const lots = new Set([...new Set(latestRuns.map((r) => r.lotNo))].slice(0, RECENT_LOTS));
  const runRows = latestRuns.filter((r) => lots.has(r.lotNo) || r.endedAt === null).reverse();
  const readings = await prisma.reading.findMany({
    where: { runId: { in: runRows.map((r) => r.id) }, parameterId: { in: parameters.map((p) => p.id) } },
    orderBy: { measuredAt: "asc" },
  });

  const rework = new Map(reworked.map((l) => [l.lotNo, l.rework]));
  const equipmentById = new Map(equipmentRows.map((e) => [e.id, e]));
  const runs = runRows.flatMap((run) => {
    const equipment = equipmentById.get(run.equipmentId);
    if (!equipment) return [];
    const own = readings.filter((r) => r.runId === run.id);
    // 재작업한 로트는 마지막 시도의 결과만 양품률에 넣는다
    const current = slug !== "photo" || run.attempt === (rework.get(run.lotNo) ?? 0);
    return [{ ...run, current, equipment, readings: [...own, ...uniformityOf(own, parameters)] }];
  });
  const equipment = equipmentRows.map((e) => ({
    ...e,
    // 지금 난 고장의 이름 (예: 초점 틀어짐)
    faultName:
      e.status === "FAULT" ? (faultOf(STEPS[stepIndexOf(slug, e.step)], e.faultSignal)?.label ?? "고장") : null,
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
            attempt: run.attempt,
            current: run.current,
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
});

export type ProcessDetail = NonNullable<Awaited<ReturnType<typeof getProcessDetail>>>;

// 시뮬레이션 상태와 지금까지 투입한 로트
export const getSimulation = cache(async () => {
  await connection();
  const [sim, lots] = await Promise.all([
    prisma.simulation.findUnique({ where: { id: 1 } }),
    prisma.lot.findMany({ orderBy: { id: "asc" } }),
  ]);
  return sim && { ...sim, lots };
});

// 최근 로트의 웨이퍼별 측정값 (예: 산화막 두께). 앞 공정의 결과를 다음 공정 화면에 함께 보여 줄 때 쓴다
export async function getWaferValues(code: string) {
  await connection();
  const readings = await prisma.reading.findMany({
    where: { parameter: { code }, waferNo: { not: null } },
    orderBy: { id: "desc" },
    take: 200, // 로트 40개 분량
    select: { value: true, waferNo: true, run: { select: { lotNo: true } } },
  });
  return new Map(readings.map((r) => [`${r.run.lotNo}-${r.waferNo}`, r.value]));
}

export type ChipMap = {
  chips: JudgedChip[]; // 양품이 아닌 칩
  clues: Record<string, { name: string; unit: string; value: number }>; // 불량 모양의 원인을 짐작하게 하는 앞 공정의 값
};

// 최근에 판정한 로트의 웨이퍼 지도. 키는 "로트-웨이퍼"
export async function getChipMaps() {
  await connection();
  const judged = await prisma.run.findMany({
    where: { equipment: { process: { slug: "eds" } }, readings: { some: { parameter: { code: CHIP_RECORD } } } },
    orderBy: { startedAt: "desc" },
    take: RECENT_LOTS,
    select: { lotNo: true },
  });
  const readings = await prisma.reading.findMany({
    where: {
      run: { lotNo: { in: judged.map((r) => r.lotNo) } },
      parameter: { code: { in: [CHIP_RECORD, ...EDS_CLUES] } },
      waferNo: { not: null },
    },
    orderBy: { id: "asc" }, // 재작업한 로트는 마지막 값이 남는다
    select: {
      value: true,
      waferNo: true,
      position: true,
      parameter: { select: { code: true, name: true, unit: true } },
      run: { select: { lotNo: true } },
    },
  });
  const maps = new Map<string, ChipMap>();
  for (const { value, waferNo, position, parameter, run } of readings) {
    const key = `${run.lotNo}-${waferNo}`;
    const map = maps.get(key) ?? { chips: [], clues: {} };
    if (parameter.code !== CHIP_RECORD) {
      map.clues[parameter.code] = { name: parameter.name, unit: parameter.unit, value };
    } else if (position) {
      const [x, y] = position.split(",").map(Number);
      map.chips.push({ x, y, code: value });
    }
    maps.set(key, map);
  }
  return maps;
}

export type SimulationDetail = NonNullable<Awaited<ReturnType<typeof getSimulation>>>;

// 로트 하나의 이력: 투입부터 지금까지 거친 설비, 측정값, 그동안의 고장
export async function getLotTrace(lotNo: string) {
  await connection();
  const [lot, runs, readings, faults, parameters, processes, sim] = await Promise.all([
    prisma.lot.findUnique({ where: { lotNo } }),
    prisma.run.findMany({
      where: { lotNo },
      orderBy: { startedAt: "asc" },
      include: { equipment: { include: { process: { select: { slug: true } } } } },
    }),
    prisma.reading.findMany({ where: { run: { lotNo }, parameter: { code: { not: CHIP_RECORD } } }, orderBy: [{ measuredAt: "asc" }, { id: "asc" }] }),
    prisma.fault.findMany({
      where: { equipment: { runs: { some: { lotNo } } } },
      orderBy: { startedAt: "asc" },
    }),
    prisma.parameter.findMany({ where: { code: { not: CHIP_RECORD } }, orderBy: { id: "asc" } }),
    prisma.process.findMany({ select: { slug: true, name: true } }),
    prisma.simulation.findUnique({ where: { id: 1 } }),
  ]);
  if (!lot) return null;
  const now = sim?.now ?? new Date();
  const minutesBetween = (from: Date, to: Date) => Math.max(0, (to.getTime() - from.getTime()) / 60_000);
  const signals = parameters.filter((p) => p.kind === "SIGNAL");

  const resultIds = new Set(parameters.filter((p) => p.kind === "RESULT").map((p) => p.id));
  // 거쳐야 하는 단계를 차례로 늘어놓는다. 재작업한 로트는 포토를 시도한 만큼 되풀이한다
  const route = [...new Set(STEPS.map((s) => s.process))].flatMap((slug) =>
    Array.from({ length: slug === "photo" ? lot.rework + 1 : 1 }, (_, attempt) =>
      STEPS.flatMap((step, index) => (step.process === slug ? [{ step, index, attempt }] : [])),
    ).flat(),
  );

  let arrivedAt = lot.createdAt; // 이 단계에 도착한 시각
  const steps = route.map(({ step, index, attempt }) => {
    const again = step.process === "photo" ? lot.rework : 0;
    const base = {
      key: `${step.process}-${step.name}-${attempt}`,
      attempt: again > 0 ? attempt + 1 : null, // 재작업한 로트에만 몇 차인지 적는다
      name: step.name,
      defects: step.faults.map((f) => f.defect),
      processName: processes.find((p) => p.slug === step.process)?.name ?? step.process,
      waiting: lot.status === "WAITING" && lot.step === index && attempt === again,
    };
    const run = runs.find(
      (r) =>
        r.equipment.step === step.name && r.equipment.process.slug === step.process && r.attempt === attempt,
    );
    if (!run) return { ...base, run: null };

    const own = readings.filter((r) => r.runId === run.id);
    const inspected = own.filter((r) => resultIds.has(r.parameterId));
    const failed = inspected.filter((r) => parameters.some((p) => p.id === r.parameterId && isAbnormal(p, r)));
    const waited = minutesBetween(arrivedAt, run.startedAt);
    const end = run.endedAt ?? now;
    arrivedAt = end;
    return {
      ...base,
      run: {
        equipment: run.equipment.name,
        startedAt: run.startedAt,
        endedAt: run.endedAt,
        waited,
        minutes: minutesBetween(run.startedAt, end),
        inspected: new Set(inspected.flatMap((r) => r.waferNo ?? [])).size,
        failed: new Set(failed.flatMap((r) => r.waferNo ?? [])).size,
        reworked: attempt < again, // 이 시도는 불량이라 다시 했다
        // 이 로트가 설비 안에 있는 동안 이어진 고장
        faults: faults.filter(
          (f) => f.equipmentId === run.equipmentId && f.startedAt < end && (!f.repairedAt || f.repairedAt > run.startedAt),
        ),
        signals: signals.flatMap((p) => {
          const judged = own.filter((r) => r.parameterId === p.id && (p.step === null || p.step === r.step));
          if (judged.length === 0) return [];
          const values = judged.map((r) => r.value);
          return [
            {
              id: p.id,
              name: p.name,
              unit: p.unit,
              lower: p.lower,
              upper: p.upper,
              min: Math.min(...values),
              max: Math.max(...values),
              count: judged.length,
              abnormal: judged.filter((r) => isAbnormal(p, r)).length,
            },
          ];
        }),
      },
    };
  });

  // 불량 이름으로 원인 단계를 찾는다. 같은 불량을 내는 단계가 여럿이면 신호가 벗어난 쪽으로,
  // 재작업한 로트는 마지막 시도로 본다. 이름으로 찾지 못하면 처음으로 신호가 벗어난 단계로 본다
  const strayed = (s: (typeof steps)[number]) => s.run?.signals.some((m) => m.abnormal > 0) ?? false;
  const suspects = steps.filter((s) => s.run && s.defects.includes(lot.defect ?? ""));
  const causeOf = lot.defect === null ? undefined : (suspects.findLast(strayed) ?? suspects.at(-1) ?? steps.find(strayed));

  const measured = runs.flatMap((run) => {
    const own = readings.filter((r) => r.runId === run.id);
    return [...own, ...uniformityOf(own, parameters)];
  });
  const results = parameters.filter(
    (p) => p.kind === "RESULT" && measured.some((r) => r.parameterId === p.id),
  );
  const numbers = [...new Set(measured.flatMap((r) => r.waferNo ?? []))].sort((a, b) => a - b);
  const wafers = numbers.map((no) => {
    // 균일도는 로트 전체의 값이라 모든 웨이퍼에 같은 값을 적는다
    const cells = results.map((p) => {
      // 재작업했으면 마지막 결과를 쓴다
      const reading = measured.findLast((r) => r.parameterId === p.id && (r.waferNo === no || r.waferNo === null));
      return reading ? { value: reading.value, abnormal: isAbnormal(p, reading) } : null;
    });
    return { no, cells, bad: cells.some((c) => c?.abnormal) };
  });

  return {
    lot,
    steps,
    causeKey: causeOf?.key ?? null,
    cause: causeOf?.run?.equipment ?? null,
    results,
    wafers,
  };
}

export type LotTrace = NonNullable<Awaited<ReturnType<typeof getLotTrace>>>;

// 설비 관리 화면: 공정마다 설비와 설비마다 가장 최근 작업의 상태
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
