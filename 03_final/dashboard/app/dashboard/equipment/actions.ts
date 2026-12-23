"use server";

import { refresh } from "next/cache";
import { Prisma } from "@/lib/generated/prisma/client";
import { prisma } from "@/lib/prisma";

export type CreateState = {
  ok: boolean;
  message: string;
  values: { name: string; step: string }; // 실패했을 때 입력한 값을 그대로 돌려준다
};

const MAX_LENGTH = 30;

const text = (value: FormDataEntryValue | null) => (typeof value === "string" ? value.trim() : "");

export async function createEquipment(_prev: CreateState, formData: FormData): Promise<CreateState> {
  const processId = Number(formData.get("processId"));
  const name = text(formData.get("name"));
  const step = text(formData.get("step"));
  const fail = (message: string): CreateState => ({ ok: false, message, values: { name, step } });

  // 화면의 검사는 건너뛸 수 있으므로 서버에서 다시 확인한다
  if (!Number.isInteger(processId) || processId <= 0) return fail("공정을 골라 주세요.");
  if (!name || !step) return fail("설비 이름과 사용 단계를 모두 입력해 주세요.");
  if (name.length > MAX_LENGTH || step.length > MAX_LENGTH) {
    return fail(`이름과 단계는 ${MAX_LENGTH}자까지 쓸 수 있어요.`);
  }

  const process = await prisma.process.findUnique({
    where: { id: processId },
    include: { equipment: { select: { order: true, step: true } } },
  });
  if (!process) return fail("공정을 찾을 수 없어요. 화면을 새로 고쳐 주세요.");

  // 이미 있는 단계면 같은 순서에, 새 단계면 맨 뒤에 놓는다
  const sameStep = process.equipment.find((e) => e.step === step);
  const order = sameStep?.order ?? Math.max(0, ...process.equipment.map((e) => e.order)) + 1;

  try {
    await prisma.equipment.create({ data: { processId, name, step, order } });
  } catch (error) {
    // P2002: 같은 공정에 같은 이름이 이미 있다
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return fail(`${process.name} 공정에 "${name}" 설비가 이미 있어요.`);
    }
    throw error;
  }

  refresh();
  return { ok: true, message: `"${name}" 설비를 등록했어요.`, values: { name: "", step: "" } };
}

// 작업 기록이 있는 설비를 지우면 측정값까지 함께 지워지므로, 기록이 없는 설비만 지운다
export async function deleteEquipment(id: number): Promise<string | null> {
  if (!Number.isInteger(id)) return "잘못된 요청이에요.";

  const { count } = await prisma.equipment.deleteMany({ where: { id, runs: { none: {} } } });
  refresh();
  return count === 0 ? "작업 기록이 있거나 이미 삭제된 설비예요." : null;
}
