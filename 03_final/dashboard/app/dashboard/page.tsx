import Clock from "@/components/Clock";
import LiveLines from "@/components/LiveLines";

export default function DashboardPage() {
  return (
    <>
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">반도체 공정 운영 대시보드</h1>
        <Clock />
      </header>
      <LiveLines />
    </>
  );
}
