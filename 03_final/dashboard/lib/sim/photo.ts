// 포토 결과 계산. DB도 화면도 모른다. 신호에서 웨이퍼마다의 선폭, 정렬 오차, 무늬 선명도를 구한다
export const PHOTO_SIGNALS = ["spin_speed", "dose", "focus", "align", "develop_time"] as const;
export type PhotoSignal = (typeof PHOTO_SIGNALS)[number];
export type PhotoHistory = Record<PhotoSignal, number[]>; // 웨이퍼 순서대로 한 장에 하나씩

export const emptyPhoto = (): PhotoHistory => ({
  spin_speed: [],
  dose: [],
  focus: [],
  align: [],
  develop_time: [],
});

export const isPhotoSignal = (code: string): code is PhotoSignal =>
  (PHOTO_SIGNALS as readonly string[]).includes(code);

// 레시피대로일 때의 값 (UCSB의 KrF 200nm 레시피)
const RECIPE = { spin: 3500, dose: 17, develop: 45, cd: 200 };

// 아래 비율은 방향만 실제와 같은 실습용 설정이다
const DOSE_EFFECT = 0.5; // 노광량이 1% 늘면 선이 0.5% 가늘어진다
const DEVELOP_EFFECT = 0.012; // 현상이 1초 모자라면 선이 1.2% 굵게 남는다
const FOCUS_BLUR = 0.51; // 초점이 0.3㎛ 어긋나면 선명도가 약 70%가 된다

export type PhotoResult = { cd: number; overlay: number; contrast: number };

// 웨이퍼 한 장의 결과. 신호가 하나라도 없으면 계산할 수 없다
export function photoResult(history: PhotoHistory, waferNo: number): PhotoResult | null {
  const at = (code: PhotoSignal) => history[code][waferNo - 1] ?? history[code].at(-1);
  const [spin, dose, focus, align, develop] = PHOTO_SIGNALS.map(at);
  if (
    spin === undefined ||
    dose === undefined ||
    focus === undefined ||
    align === undefined ||
    develop === undefined
  ) {
    return null;
  }

  const thicker = Math.sqrt(RECIPE.spin / spin) - 1; // 천천히 돌수록 감광액이 두껍고, 그만큼 선이 굵게 남는다
  const underDose = (1 - dose / RECIPE.dose) * DOSE_EFFECT;
  const underDevelop = (RECIPE.develop - develop) * DEVELOP_EFFECT;
  return {
    cd: RECIPE.cd * (1 + thicker + underDose + underDevelop),
    overlay: align,
    contrast: 100 * Math.exp(-((focus / FOCUS_BLUR) ** 2)),
  };
}
