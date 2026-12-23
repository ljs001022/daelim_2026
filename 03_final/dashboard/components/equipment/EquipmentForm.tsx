"use client";

import { useActionState, useState } from "react";
import { createEquipment, type CreateState } from "@/app/dashboard/equipment/actions";

type EquipmentFormProps = {
  processes: { id: number; order: number; name: string; steps: string[] }[];
};

const initialState: CreateState = { ok: false, message: "", values: { name: "", step: "" } };

const field = "mt-1 w-full rounded border border-line bg-background px-2 py-1.5 text-sm text-foreground";

export default function EquipmentForm({ processes }: EquipmentFormProps) {
  const [state, formAction, pending] = useActionState(createEquipment, initialState);
  const [processId, setProcessId] = useState(processes[0]?.id);
  const steps = processes.find((p) => p.id === processId)?.steps ?? [];

  return (
    <div className="p-3">
      {/* 폼은 등록이 끝나면 초기화된다. 고른 공정은 그대로 남도록 선택칸을 폼 밖에 둔다 */}
      <label className="mb-3 block text-xs text-muted">
        공정
        <select
          value={processId}
          onChange={(e) => setProcessId(Number(e.target.value))}
          className={field}
        >
          {processes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.order}. {p.name}
            </option>
          ))}
        </select>
      </label>
      <form action={formAction} className="flex flex-col gap-3">
        <input type="hidden" name="processId" value={processId ?? ""} />
        <label className="text-xs text-muted">
          설비 이름
          <input
            name="name"
            required
            maxLength={30}
            defaultValue={state.values.name}
            placeholder="예: 와이어 쏘 2호기"
            className={field}
          />
        </label>
        <label className="text-xs text-muted">
          사용 단계
          <input
            name="step"
            required
            maxLength={30}
            list="equipment-steps"
            autoComplete="off"
            defaultValue={state.values.step}
            placeholder={steps.length > 0 ? `예: ${steps[0]}` : "새 단계 이름"}
            className={field}
          />
          <datalist id="equipment-steps">
            {steps.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </label>
        <button
          disabled={pending}
          className="rounded bg-accent px-4 py-1.5 text-sm font-bold text-background disabled:opacity-50"
        >
          {pending ? "등록 중..." : "등록"}
        </button>
      </form>
      <p aria-live="polite" className={`mt-2 text-xs ${state.ok ? "text-accent" : "text-warn"}`}>
        {state.message}
      </p>
    </div>
  );
}
