import { redirect } from "next/navigation";

// 첫 화면은 대시보드로 보낸다
export default function Home() {
  redirect("/dashboard");
}
