type KpiCardProps = {
  title: string;
  value: string;
  warn?: boolean; // true면 주황색으로 강조
};

// 같은 모양, 다른 값: props로 제목과 값을 받는다
export default function KpiCard({ title, value, warn = false }: KpiCardProps) {
  return (
    <article className="rounded-xl border border-line bg-panel px-6 py-5">
      <p className="text-sm text-muted">{title}</p>
      <p className={`mt-2 text-4xl font-bold ${warn ? "text-warn" : "text-accent"}`}>
        {value}
      </p>
    </article>
  );
}
