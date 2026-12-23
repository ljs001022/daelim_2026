export default function Notice({ children }: { children: React.ReactNode }) {
  return (
    <section className="rounded border border-dashed border-line bg-panel px-6 py-10 text-center text-muted">
      {children}
    </section>
  );
}
