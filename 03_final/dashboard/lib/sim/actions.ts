"use server";

import { refresh } from "next/cache";
import type { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { advance, emptyHistory, type Limits, limitKey, type World } from "@/lib/sim/engine";
import { DEPOSITION_SIGNALS } from "@/lib/sim/deposition";
import { emptyEtch, ETCH_SIGNALS, isEtchSignal } from "@/lib/sim/etch";
import { METAL_SIGNALS } from "@/lib/sim/metal";
import { POSITIONS } from "@/lib/sim/oxide";
import { emptyPhoto, isPhotoSignal, PHOTO_SIGNALS } from "@/lib/sim/photo";
import {
  MAX_ACTIVE_LOTS,
  MINUTES_PER_SECOND,
  type Recipe,
  RECIPE_NAMES,
  START_TIME,
  STEPS,
  stepIndexOf,
  TICK,
} from "@/lib/sim/steps";

type Tx = Prisma.TransactionClient;

const MAX_GAP = 6_000; // 화면이 닫혀 있던 시간은 건너뛴다 (ms)
const STEP_MS = (TICK / MINUTES_PER_SECOND) * 1_000; // TICK 한 번에 해당하는 실제 시간

// 읽은 뒤 저장하기 전에 다른 요청이 먼저 바꿨으면 저장하지 않는다.
// version이 읽을 때와 같을 때만 저장하므로, 여러 명이 동시에 눌러도 한 번씩만 반영된다
async function commit(
  version: number,
  data: Prisma.SimulationUpdateManyMutationInput,
  write: (tx: Tx) => Promise<void>,
) {
  return prisma.$transaction(
    async (tx) => {
      const { count } = await tx.simulation.updateMany({
        where: { id: 1, version },
        data: { ...data, version: { increment: 1 } },
      });
      if (count === 0) return false;
      await write(tx);
      return true;
    },
    { timeout: 15_000, maxWait: 10_000 },
  );
}

// 버튼으로 하는 일. 그사이 시간이 진행됐으면 최신 상태로 다시 해 본다
async function act(
  attempt: (sim: { now: Date; version: number }) => Promise<string | null | "retry">,
): Promise<string | null> {
  for (let i = 0; i < 5; i++) {
    const sim = await prisma.simulation.findUnique({ where: { id: 1 } });
    if (!sim) return "시뮬레이션이 없어요. npx prisma db seed를 실행해 주세요.";
    const result = await attempt(sim);
    if (result === "retry") continue;
    refresh();
    return result;
  }
  return "다른 작업과 겹쳤어요. 다시 눌러 주세요.";
}

// 열려 있는 화면이 주기적으로 부른다. seen은 그 화면이 마지막으로 본 version
export async function tick(seen: number): Promise<number> {
  const sim = await prisma.simulation.findUnique({ where: { id: 1 } });
  if (!sim) return seen;

  const elapsed = Date.now() - sim.lastTickAt.getTime();
  const advanced = sim.running && elapsed >= 1_000 && (await advanceTime(sim, elapsed));
  const version = advanced ? sim.version + 1 : sim.version;
  if (version !== seen) refresh(); // 다른 사람이 바꾼 내용도 이때 화면에 반영된다
  return version;
}

async function advanceTime(
  sim: { now: Date; version: number; lastTickAt: Date },
  elapsed: number,
): Promise<boolean> {
  const [equipment, lots, runs, parameters] = await Promise.all([
    prisma.equipment.findMany({ include: { process: { select: { slug: true } } } }),
    prisma.lot.findMany({ where: { status: { not: "DONE" } } }),
    prisma.run.findMany({ where: { endedAt: null } }),
    prisma.parameter.findMany(),
  ]);
  // 할 일이 없으면 시계도 멈춘다
  if (lots.length === 0 && !equipment.some((e) => e.status === "REPAIR")) return false;

  const [temps, photo, { oxide, etch }, { film, signals }] = await Promise.all([
    readTemps(lots),
    readPhoto(lots),
    readEtch(lots),
    readLate(lots),
  ]);
  const world: World = {
    now: sim.now.getTime(),
    equipment: equipment
      .map((e) => ({
        id: e.id,
        step: stepIndexOf(e.process.slug, e.step),
        status: e.status,
        since: (e.statusSince ?? sim.now).getTime(),
        faultSignal: e.faultSignal,
      }))
      .filter((e) => e.step !== -1), // 시뮬레이션에 없는 단계의 설비는 쓰지 않는다
    lots: lots.map(({ id, lotNo, step, status, defect, recipe, rework }) => ({
      id,
      lotNo,
      step,
      status,
      defect,
      recipe,
      rework,
    })),
    runs: runs.map((r) => ({
      id: r.id,
      lotNo: r.lotNo,
      equipmentId: r.equipmentId,
      recipe: r.recipe,
      attempt: r.attempt,
      startedAt: r.startedAt.getTime(),
      done: r.doneMinutes,
      endedAt: null,
    })),
    temps,
    photo,
    oxide,
    etch,
    film,
    signals,
  };
  const before = new Map(world.lots.map((l) => [l.id, { ...l }]));
  const limits = new Map<string, Limits>(parameters.map((p) => [limitKey(p.code, p.recipe), p]));

  const idle = elapsed > MAX_GAP;
  const ticks = Math.floor((idle ? 2_000 : elapsed) / STEP_MS);
  const { readings, faults, repaired } = advance(world, ticks * TICK, limits);

  const date = (ms: number) => new Date(ms);
  return commit(
    sim.version,
    {
      now: date(world.now),
      lastTickAt: idle ? new Date() : date(sim.lastTickAt.getTime() + ticks * STEP_MS),
    },
    async (tx) => {
      const started = world.runs.filter((r) => r.id === null);
      if (started.length > 0) {
        const created = await tx.run.createManyAndReturn({
          data: started.map((r) => ({
            lotNo: r.lotNo,
            equipmentId: r.equipmentId,
            recipe: r.recipe,
            attempt: r.attempt,
            startedAt: date(r.startedAt),
            endedAt: r.endedAt === null ? null : date(r.endedAt),
            doneMinutes: r.done,
          })),
        });
        for (const run of started) {
          run.id = created.find(
            (c) => c.lotNo === run.lotNo && c.equipmentId === run.equipmentId && c.attempt === run.attempt,
          )!.id;
        }
      }

      const continued = world.runs.filter((r) => !started.includes(r));
      if (continued.length > 0) {
        // 여러 작업의 진행 시간을 한 번에 고친다
        await tx.$executeRaw`
          UPDATE "Run" SET "doneMinutes" = v.done
          FROM unnest(${continued.map((r) => r.id)}::int[], ${continued.map((r) => r.done)}::float8[]) AS v(id, done)
          WHERE "Run".id = v.id`;
      }
      for (const run of continued.filter((r) => r.endedAt !== null)) {
        await tx.run.update({ where: { id: run.id! }, data: { endedAt: date(run.endedAt!) } });
      }

      if (readings.length > 0) {
        const parameterId = new Map(parameters.map((p) => [limitKey(p.code, p.recipe), p.id]));
        await tx.reading.createMany({
          data: readings.flatMap((r) => {
            const id = parameterId.get(r.code) ?? parameterId.get(limitKey(r.code, r.run.recipe));
            if (id === undefined) return [];
            return [
              {
                runId: r.run.id!,
                parameterId: id,
                value: r.value,
                measuredAt: date(r.at),
                step: r.step,
                waferNo: r.waferNo,
                position: r.position,
              },
            ];
          }),
        });
      }

      for (const lot of world.lots) {
        const lastRun = world.runs.findLast((r) => r.lotNo === lot.lotNo);
        const old = before.get(lot.id)!;
        if (old.step === lot.step && old.status === lot.status && old.defect === lot.defect) continue;
        await tx.lot.update({
          where: { id: lot.id },
          data: {
            step: lot.step,
            status: lot.status,
            defect: lot.defect,
            rework: lot.rework,
            finishedAt: lot.status === "DONE" ? date(lastRun?.endedAt ?? world.now) : null,
          },
        });
      }

      for (const f of faults) {
        await tx.equipment.update({
          where: { id: f.equipmentId },
          data: { status: "FAULT", statusSince: date(f.at), faultSignal: f.signal },
        });
        await tx.fault.create({ data: { equipmentId: f.equipmentId, startedAt: date(f.at) } });
      }
      for (const r of repaired) {
        await tx.equipment.update({
          where: { id: r.equipmentId },
          data: { status: "NORMAL", statusSince: date(r.at), faultSignal: null },
        });
        await tx.fault.updateMany({
          where: { equipmentId: r.equipmentId, repairedAt: null },
          data: { repairedAt: date(r.at) },
        });
      }
    },
  );
}

// 확산로에 들어갔거나 두께를 재기 전인 로트의 산화 온도. 두께를 계산할 때 쓴다
async function readTemps(lots: { lotNo: string; step: number }[]): Promise<World["temps"]> {
  const oxidation = stepIndexOf("oxidation", "산화");
  const lotNos = lots.filter((l) => l.step >= oxidation).map((l) => l.lotNo);
  const temps: World["temps"] = new Map();
  if (lotNos.length === 0) return temps;

  const readings = await prisma.reading.findMany({
    where: { step: "산화", parameter: { code: "ox_temp" }, run: { lotNo: { in: lotNos } } },
    orderBy: [{ measuredAt: "asc" }, { id: "asc" }],
    select: { value: true, position: true, run: { select: { lotNo: true } } },
  });
  for (const { value, position, run } of readings) {
    const known = POSITIONS.find((p) => p === position);
    if (!known) continue;
    const history = temps.get(run.lotNo) ?? emptyHistory();
    history[known].push(value);
    temps.set(run.lotNo, history);
  }
  return temps;
}

// 포토 중인 로트의 이번 시도 신호. 무늬 검사에서 결과를 계산할 때 쓴다
async function readPhoto(lots: { lotNo: string; step: number; rework: number }[]): Promise<World["photo"]> {
  const first = stepIndexOf("photo", "도포");
  const active = lots.filter((l) => l.step >= first && STEPS[l.step]?.process === "photo");
  const photo: World["photo"] = new Map();
  if (active.length === 0) return photo;

  const readings = await prisma.reading.findMany({
    where: {
      parameter: { code: { in: [...PHOTO_SIGNALS] } },
      run: { OR: active.map((l) => ({ lotNo: l.lotNo, attempt: l.rework })) },
    },
    orderBy: [{ measuredAt: "asc" }, { id: "asc" }],
    select: { value: true, parameter: { select: { code: true } }, run: { select: { lotNo: true } } },
  });
  for (const { value, parameter, run } of readings) {
    if (!isPhotoSignal(parameter.code)) continue;
    const history = photo.get(run.lotNo) ?? emptyPhoto();
    history[parameter.code].push(value);
    photo.set(run.lotNo, history);
  }
  return photo;
}

// 식각 중인 로트의 산화막 두께와 식각 신호. 깎기 검사에서 결과를 계산할 때 쓴다
async function readEtch(lots: { lotNo: string; step: number }[]): Promise<Pick<World, "oxide" | "etch">> {
  const lotNos = lots.filter((l) => STEPS[l.step]?.process === "etch").map((l) => l.lotNo);
  const oxide: World["oxide"] = new Map();
  const etch: World["etch"] = new Map();
  if (lotNos.length === 0) return { oxide, etch };

  const readings = await prisma.reading.findMany({
    where: { parameter: { code: { in: ["ox_thickness", ...ETCH_SIGNALS] } }, run: { lotNo: { in: lotNos } } },
    orderBy: [{ measuredAt: "asc" }, { id: "asc" }],
    select: { value: true, waferNo: true, parameter: { select: { code: true } }, run: { select: { lotNo: true } } },
  });
  for (const { value, waferNo, parameter, run } of readings) {
    if (isEtchSignal(parameter.code)) {
      const history = etch.get(run.lotNo) ?? emptyEtch();
      history[parameter.code].push(value);
      etch.set(run.lotNo, history);
    } else if (waferNo !== null) {
      const thickness = oxide.get(run.lotNo) ?? [];
      thickness[waferNo - 1] = value;
      oxide.set(run.lotNo, thickness);
    }
  }
  return { oxide, etch };
}

// 증착·이온주입이나 금속 배선 중인 로트의 신호와 막 두께. 두 공정의 검사에서 결과를 계산할 때 쓴다
async function readLate(lots: { lotNo: string; step: number }[]): Promise<Pick<World, "film" | "signals">> {
  const lotNos = lots
    .filter((l) => ["deposition", "metal"].includes(STEPS[l.step]?.process))
    .map((l) => l.lotNo);
  const film: World["film"] = new Map();
  const signals: World["signals"] = new Map();
  if (lotNos.length === 0) return { film, signals };

  const readings = await prisma.reading.findMany({
    where: {
      parameter: { code: { in: ["film_thickness", ...DEPOSITION_SIGNALS, ...METAL_SIGNALS] } },
      run: { lotNo: { in: lotNos } },
      waferNo: { not: null },
    },
    select: { value: true, waferNo: true, parameter: { select: { code: true } }, run: { select: { lotNo: true } } },
  });
  for (const { value, waferNo, parameter, run } of readings) {
    if (parameter.code === "film_thickness") {
      const thickness = film.get(run.lotNo) ?? [];
      thickness[waferNo! - 1] = value;
      film.set(run.lotNo, thickness);
    } else {
      const history = signals.get(run.lotNo) ?? {};
      (history[parameter.code] ??= [])[waferNo! - 1] = value;
      signals.set(run.lotNo, history);
    }
  }
  return { film, signals };
}

// 재료 투입: 새 로트를 첫 단계 앞에 세운다. 산화 방식은 이때 정한다
export async function addLot(recipe: Recipe): Promise<string | null> {
  if (!Object.hasOwn(RECIPE_NAMES, recipe)) return "잘못된 요청이에요.";
  return act(async (sim) => {
    const [active, last] = await Promise.all([
      prisma.lot.count({ where: { status: { not: "DONE" } } }),
      prisma.lot.findFirst({ orderBy: { id: "desc" } }),
    ]);
    if (active >= MAX_ACTIVE_LOTS) return `한 번에 ${MAX_ACTIVE_LOTS}개 로트까지 넣을 수 있어요.`;

    const number = last ? Number(last.lotNo.replace("LOT-W", "")) + 1 : 1;
    const lotNo = `LOT-W${String(number).padStart(2, "0")}`;
    const saved = await commit(sim.version, { running: true }, async (tx) => {
      await tx.lot.create({ data: { lotNo, recipe, createdAt: sim.now } });
    });
    return saved ? null : "retry";
  });
}

export async function setRunning(running: boolean): Promise<string | null> {
  return act(async (sim) => {
    const saved = await commit(sim.version, { running, lastTickAt: new Date() }, async () => {});
    return saved ? null : "retry";
  });
}

// 시연용: 정상 설비를 일부러 고장 낸다
export async function breakEquipment(id: number): Promise<string | null> {
  if (!Number.isInteger(id)) return "잘못된 요청이에요.";
  return act(async (sim) => {
    const equipment = await prisma.equipment.findUnique({
      where: { id },
      include: { process: true, runs: { where: { endedAt: null } } },
    });
    if (!equipment) return "설비를 찾을 수 없어요.";
    const kinds = STEPS[stepIndexOf(equipment.process.slug, equipment.step)]?.faults ?? [];
    if (kinds.length === 0) return "고장 나지 않는 설비예요.";
    const fault = kinds[Math.floor(Math.random() * kinds.length)];
    if (equipment.status !== "NORMAL") return "이미 고장 났거나 수리 중이에요.";

    const saved = await commit(sim.version, {}, async (tx) => {
      await tx.equipment.update({
        where: { id },
        data: { status: "FAULT", statusSince: sim.now, faultSignal: fault.signal },
      });
      await tx.fault.create({ data: { equipmentId: id, startedAt: sim.now } });
      // 지금 이 설비 안에 있는 로트는 바로 불량이 된다. 확산로와 그 뒤 공정의 설비는 검사한 뒤에 정한다
      if (fault.measured) return;
      await tx.lot.updateMany({
        where: { lotNo: { in: equipment.runs.map((r) => r.lotNo) }, defect: null, status: "PROCESSING" },
        data: { defect: fault.defect },
      });
    });
    return saved ? null : "retry";
  });
}

export async function repairEquipment(id: number): Promise<string | null> {
  if (!Number.isInteger(id)) return "잘못된 요청이에요.";
  return act(async (sim) => {
    const equipment = await prisma.equipment.findUnique({ where: { id } });
    if (equipment?.status !== "FAULT") return "고장 난 설비가 아니에요.";

    const saved = await commit(sim.version, { running: true }, async (tx) => {
      await tx.equipment.update({ where: { id }, data: { status: "REPAIR", statusSince: sim.now } });
      await tx.fault.updateMany({
        where: { equipmentId: id, repairAt: null },
        data: { repairAt: sim.now },
      });
    });
    return saved ? null : "retry";
  });
}

// 처음부터: 로트와 작업, 고장 이력을 모두 지운다. 설비와 기준값은 남는다
export async function resetSimulation(): Promise<string | null> {
  return act(async (sim) => {
    const saved = await commit(
      sim.version,
      { now: START_TIME, running: true, lastTickAt: new Date() },
      async (tx) => {
        await tx.run.deleteMany(); // 측정값도 함께 지워진다
        await tx.lot.deleteMany();
        await tx.fault.deleteMany();
        await tx.equipment.updateMany({ data: { status: "NORMAL", statusSince: null, faultSignal: null } });
      },
    );
    return saved ? null : "retry";
  });
}
