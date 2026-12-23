"use client";

import { useState, useTransition } from "react";
import { deleteEquipment } from "@/app/dashboard/equipment/actions";

// 실수로 지우지 않도록 한 번 더 묻는다
export default function DeleteButton({ id, name }: { id: number; name: string }) {
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!asking) {
    return (
      <button
        onClick={() => setAsking(true)}
        aria-label={`${name} 삭제`}
        className="text-muted underline hover:text-foreground"
      >
        삭제
      </button>
    );
  }

  return (
    <span className="flex items-center gap-3">
      <span aria-live="polite">{error ?? "삭제할까요?"}</span>
      {!error && (
        <button
          disabled={pending}
          onClick={() => startTransition(async () => setError(await deleteEquipment(id)))}
          className="font-bold text-warn disabled:opacity-50"
        >
          {pending ? "삭제 중..." : "예"}
        </button>
      )}
      <button
        disabled={pending}
        onClick={() => {
          setAsking(false);
          setError(null);
        }}
        className="text-muted"
      >
        {error ? "닫기" : "아니요"}
      </button>
    </span>
  );
}
