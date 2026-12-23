"use client";

import { useEffect } from "react";
import { tick } from "@/lib/sim/actions";

const INTERVAL = 1_500;

// 화면이 열려 있는 동안 시뮬레이션 시간을 진행시킨다. 보이는 것은 없다
export default function SimTicker() {
  useEffect(() => {
    let stopped = false;
    let seen = -1;
    let timer: ReturnType<typeof setTimeout>;

    // 앞의 요청이 끝난 뒤에 다음 요청을 보내서 요청이 쌓이지 않게 한다
    async function loop() {
      if (!document.hidden) {
        try {
          seen = await tick(seen);
        } catch {
          // 잠깐 연결이 끊긴 것은 다음 차례에 다시 시도한다
        }
      }
      if (!stopped) timer = setTimeout(loop, INTERVAL);
    }

    timer = setTimeout(loop, INTERVAL);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, []);

  return null;
}
