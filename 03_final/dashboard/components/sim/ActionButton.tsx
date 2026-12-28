"use client";

import { useState, useTransition } from "react";

type ActionButtonProps = {
  action: () => Promise<string | null>; // 문제가 있으면 안내 문구를 돌려준다
  children: React.ReactNode;
  label?: string; // 화면 낭독기용 이름
  tone?: "main" | "warn" | "plain";
  confirm?: string; // 있으면 한 번 더 묻는다
};

const tones = {
  main: "bg-accent font-bold text-background",
  warn: "bg-warn font-bold text-background",
  plain: "border border-line text-muted hover:text-foreground",
};

export default function ActionButton({ action, children, label, tone = "plain", confirm }: ActionButtonProps) {
  const [pending, startTransition] = useTransition();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = () => {
    setAsking(false);
    setError(null);
    startTransition(async () => setError(await action()));
  };

  const style = "whitespace-nowrap rounded px-2 py-0.5 text-xs disabled:opacity-50";

  return (
    <span className="inline-flex items-center gap-1.5">
      {asking ? (
        <>
          <span className="text-xs">{confirm}</span>
          <button onClick={run} className={`${style} ${tones.warn}`}>
            예
          </button>
          <button onClick={() => setAsking(false)} className={`${style} ${tones.plain}`}>
            아니요
          </button>
        </>
      ) : (
        <button
          disabled={pending}
          aria-label={label}
          title={label}
          onClick={() => (confirm ? setAsking(true) : run())}
          className={`${style} ${tones[tone]}`}
        >
          {pending ? "처리 중..." : children}
        </button>
      )}
      <span role="status" className="text-xs text-warn">
        {error}
      </span>
    </span>
  );
}
