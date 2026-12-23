import Sidebar from "@/components/Sidebar";
import SimTicker from "@/components/sim/SimTicker";

// 안쪽 페이지가 바뀌어도 사이드바는 그대로 남는 틀
// 넓은 화면에서는 높이를 창에 맞춰서 페이지 스크롤 없이 한눈에 보이게 한다
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex min-h-screen flex-col lg:h-screen lg:flex-row">
      <Sidebar />
      <SimTicker />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 p-2 lg:overflow-auto">{children}</main>
    </div>
  );
}
