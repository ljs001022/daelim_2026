import Sidebar from "@/components/Sidebar";

// 안쪽 페이지가 바뀌어도 사이드바는 그대로 남는 틀
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex flex-1 flex-col gap-6 p-8">{children}</main>
    </div>
  );
}
