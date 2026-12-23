import Clock from "@/components/Clock";

// 화면 맨 위 한 줄: 제목, 핵심 수치, 현재 시각
export default function PageBar({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-1 rounded border border-line bg-panel px-3 py-1.5">
      <h1 className="font-bold">{title}</h1>
      {children}
      <div className="ml-auto">
        <Clock />
      </div>
    </header>
  );
}

type StatProps = { label: string; value: string; warn?: boolean };

export function Stat({ label, value, warn = false }: StatProps) {
  return (
    <p className="flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-xs text-muted">{label}</span>
      <strong className={warn ? "text-warn" : "text-accent"}>{value}</strong>
    </p>
  );
}
