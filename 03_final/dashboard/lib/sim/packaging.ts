// 패키징 결과 계산. DB도 화면도 모른다. 웨이퍼 한 장에서 나온 칩 묶음마다 자른 면, 붙인 면, 연결선, 감싼 수지를 살핀다
import { CHIPS } from "./eds";

export const PACKAGING_SIGNALS = ["dicing_feed", "attach_force", "bond_power", "mold_pressure"];
export const PACKAGING_CLUES = ["eds_yield", "eds_escape"]; // EDS에서 넘어온 칩 수와 놓친 불량

// 특허 US6008069의 두 값(60mm/s 아래 20㎛, 100mm/s 아래 30㎛)을 이은 어림식. 두 값은 서로 다른 날로 잰 것이다
const CHIPPING = { at: 60, size: 20, power: 0.79 };

// 아래 비율은 방향만 실제와 같은 실습용 설정이다
const ATTACH = { base: 1, needed: 0.9, loss: 50 }; // 누르는 힘이 90%보다 모자란 만큼 붙인 면에 빈 곳이 생긴다
const WIRE = { strength: 8, needed: 0.95, loss: 18 }; // 초음파가 약하면 선이 약하게 붙는다 (gf)
const MOLD = { base: 0.2, needed: 0.9, loss: 20 }; // 미는 압력이 모자라면 수지 속에 공기가 남는다

export type PackagingResult = { chipping: number; attachVoid: number; pull: number; moldVoid: number; yield: number };

export function packagingResult(signal: (code: string) => number, random: () => number): PackagingResult {
  const short = (code: string, target: number, needed: number) => Math.max(0, needed - signal(code) / target);
  const chipping = CHIPPING.size * (signal("dicing_feed") / CHIPPING.at) ** CHIPPING.power;
  const attachVoid = ATTACH.base + short("attach_force", 2, ATTACH.needed) * ATTACH.loss;
  const pull = WIRE.strength - short("bond_power", 100, WIRE.needed) * WIRE.loss;
  const moldVoid = MOLD.base + short("mold_pressure", 7, MOLD.needed) * MOLD.loss;

  // 최종 검사: EDS가 놓친 칩은 여기서 드러난다. 포장하다가 망가진 칩도 더한다
  const chips = Math.max(1, Math.round(((signal("eds_yield") || 100) / 100) * CHIPS.length));
  const escaped = Math.round((signal("eds_escape") / 100) * CHIPS.length);
  const damage = Math.max(0, chipping - 25) / 50 + Math.max(0, attachVoid - 5) / 50 + Math.max(0, 3 - pull) / 5 + Math.max(0, moldVoid - 1) / 20;
  const broken = Math.round(chips * damage) + (random() < 0.1 ? 1 : 0);
  return { chipping, attachVoid, pull, moldVoid, yield: (Math.max(0, chips - escaped - broken) / chips) * 100 };
}
