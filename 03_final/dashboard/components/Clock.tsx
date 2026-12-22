"use client";

import { useEffect, useState } from "react";

// state: 스스로 기억하는 값(현재 시각)
// effect: 화면이 뜬 뒤 1초마다 시각을 갱신
export default function Clock() {
  const [now, setNow] = useState<string>("");

  useEffect(() => {
    const tick = () => setNow(new Date().toLocaleTimeString("ko-KR"));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer); // 화면에서 사라질 때 타이머 정리
  }, []);

  return <p className="text-xl tabular-nums text-accent">{now || "--:--:--"}</p>;
}
