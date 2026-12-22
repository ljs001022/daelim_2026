import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "반도체 공정 대시보드",
  description: "풀스택 특강 실습 프로젝트",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
