type PanelProps = {
  title: string;
  note?: React.ReactNode; // 제목 옆의 작은 설명
  warn?: boolean;
  className?: string;
  children: React.ReactNode;
};

// 촘촘한 화면을 이루는 칸 하나. 내용이 칸보다 길면 칸 안에서만 스크롤된다
export default function Panel({ title, note, warn = false, className = "", children }: PanelProps) {
  return (
    <section
      className={`flex min-h-0 min-w-0 flex-col rounded border bg-panel ${warn ? "border-warn" : "border-line"} ${className}`}
    >
      <h2 className="flex shrink-0 items-baseline whitespace-nowrap gap-2 border-b border-line px-3 py-1.5 text-sm font-bold">
        {title}
        {note && <span className="truncate text-xs font-normal text-muted">{note}</span>}
      </h2>
      <div className="relative min-h-0 flex-1 overflow-auto">{children}</div>
    </section>
  );
}
