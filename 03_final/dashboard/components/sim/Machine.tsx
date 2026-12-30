import type { ReactNode } from "react";
import type { Recipe } from "@/lib/sim/steps";

export type MachineProps = {
  id: number; // 설비 번호. 그림 안의 clipPath 이름이 겹치지 않게 한다
  step: string;
  active: boolean; // 로트가 들어 있는지
  progress: number; // 0~1
  status: "NORMAL" | "FAULT" | "REPAIR";
  phase: "heat" | "main" | "cool";
  recipe: Recipe | null;
  lotCount: number;
  temps: { position: string; value: number }[]; // 확산로의 위치별 최근 온도
};

// 서버가 1.5초쯤마다 새 진행률을 보내므로, 그 사이를 이어서 움직인다
const GLIDE = "transition-transform duration-[1600ms] ease-linear";
const SPIN = "animate-spin origin-center [transform-box:fill-box]";

const ART: Record<string, (props: MachineProps) => ReactNode> = {
  "잉곳 성장": Grower,
  절단: WireSaw,
  연마: Polisher,
  세정: Cleaner,
  검사: Inspector,
  산화: Furnace,
  "두께 측정": Gauge,
  도포: Coater,
  노광: Scanner,
  현상: Developer,
  "무늬 검사": Metrology,
  식각: Etcher,
  "감광액 제거": Asher,
  "깎기 검사": SectionScope,
  증착: Depositor,
  이온주입: Implanter,
  열처리: Annealer,
  "막·저항 검사": Prober,
  "막 입히기": Sputter,
  "구리 채우기": Plater,
  "구리 갈기": Polisher,
  "배선 검사": LineInspector,
  "전기 검사": ProbeCard,
  "온도 검사": HotProbeCard,
  "칩 수리": LaserRepair,
  "수율 판정": MapReader,
  자르기: Dicer,
  "칩 붙이기": DieBonder,
  "선 잇기": WireBonder,
  감싸기: Molder,
  "최종 검사": FinalTester,
};

// 설비 한 대의 단면 그림. 하는 일마다 다르게 움직인다
export default function Machine(props: MachineProps) {
  const Art = ART[props.step] ?? Generic;
  const { status } = props;
  return (
    <svg viewBox="0 0 200 100" className="h-full w-full overflow-visible" aria-hidden>
      <Art {...props} />
      {/* 경광등 */}
      <g transform="translate(188 8)">
        {status === "FAULT" && <circle r={6} className="origin-center animate-ping fill-warn [transform-box:fill-box]" />}
        <circle
          r={4}
          className={status === "FAULT" ? "fill-warn" : status === "NORMAL" && props.active ? "fill-accent" : "fill-line"}
        />
      </g>
      {status === "FAULT" &&
        [0, 1, 2].map((i) => (
          <circle
            key={i}
            cx={92 + i * 9}
            cy={24}
            r={5 + i}
            className="animate-smoke fill-muted"
            style={{ animationDelay: `${i * 0.6}s` }}
          />
        ))}
      {status === "REPAIR" && (
        <text x={100} y={58} textAnchor="middle" className="text-3xl">
          🔧
        </text>
      )}
    </svg>
  );
}

// 녹은 실리콘에서 결정을 천천히 끌어올린다
function Grower({ id, active, progress }: MachineProps) {
  return (
    <>
      <clipPath id={`grow-${id}`}>
        <rect x={62} y={4} width={76} height={68} />
      </clipPath>
      <rect x={56} y={2} width={88} height={94} rx={10} className="fill-background stroke-line" strokeWidth={2} />
      <g clipPath={`url(#grow-${id})`}>
        <line x1={100} x2={100} y1={4} y2={72} className="stroke-muted" />
        {active && (
          <g className={GLIDE} style={{ transform: `translateY(${(1 - progress) * 54}px)` }}>
            <path d="M100 12 L114 22 V90 H86 V22 Z" className="fill-steel" />
            <rect x={98} y={22} width={4} height={68} className="animate-sweep fill-foreground/50 [--sweep:10px]" />
          </g>
        )}
      </g>
      <path d="M68 68 H132 V80 Q132 92 118 92 H82 Q68 92 68 80 Z" className="fill-line" />
      <path
        d="M72 72 H128 V79 Q128 88 117 88 H83 Q72 88 72 79 Z"
        className={active ? "animate-glow fill-heat" : "fill-muted/30"}
      />
      {[72, 80, 88].map((y) => (
        <g key={y} className={active ? "animate-glow fill-heat" : "fill-line"}>
          <circle cx={62} cy={y} r={2.5} />
          <circle cx={138} cy={y} r={2.5} />
        </g>
      ))}
    </>
  );
}

// 달리는 와이어 사이로 잉곳이 내려오며 얇게 잘린다
function WireSaw({ id, active, progress }: MachineProps) {
  const move = { transform: `translateY(${progress * 34}px)` };
  return (
    <>
      <clipPath id={`above-${id}`}>
        <rect x={50} y={0} width={100} height={52} />
      </clipPath>
      <clipPath id={`below-${id}`}>
        <rect x={50} y={52} width={100} height={48} />
      </clipPath>
      {active && (
        <>
          <g clipPath={`url(#above-${id})`}>
            <g className={GLIDE} style={move}>
              <rect x={95} y={-30} width={10} height={48} className="fill-line" />
              <rect x={62} y={17} width={76} height={34} rx={3} className="fill-steel" />
            </g>
          </g>
          <g clipPath={`url(#below-${id})`}>
            <g className={GLIDE} style={move}>
              {Array.from({ length: 13 }, (_, i) => (
                <rect key={i} x={62 + i * 6} y={17} width={4} height={34} className="fill-steel" />
              ))}
            </g>
          </g>
        </>
      )}
      {[50, 54].map((y) => (
        <line
          key={y}
          x1={36}
          x2={164}
          y1={y}
          y2={y}
          strokeDasharray="6 3"
          className={active ? "animate-dash stroke-foreground" : "stroke-muted"}
        />
      ))}
      {[36, 164].map((x) => (
        <g key={x}>
          <circle cx={x} cy={64} r={14} className="fill-line stroke-muted" />
          <circle cx={x} cy={64} r={9} strokeDasharray="7 7" fill="none" strokeWidth={3} className={`stroke-muted ${active ? SPIN : ""}`} />
        </g>
      ))}
      <path d="M44 90 H156" strokeWidth={5} strokeLinecap="round" className="stroke-line" />
      {active && <Drops xs={[78, 100, 122]} y={56} className="fill-accent" />}
    </>
  );
}

// 도는 정반 위에서 연마 헤드가 좌우로 움직인다
function Polisher({ active, progress }: MachineProps) {
  return (
    <>
      <path d="M88 82 H112 V97 H88 Z" className="fill-line" />
      <ellipse cx={100} cy={76} rx={74} ry={16} className="fill-line" />
      <ellipse cx={100} cy={71} rx={74} ry={16} className="fill-background stroke-muted" />
      {[60, 42, 24].map((rx) => (
        <ellipse
          key={rx}
          cx={100}
          cy={71}
          rx={rx}
          ry={rx * 0.21}
          fill="none"
          strokeDasharray="12 8"
          className={active ? "animate-dash stroke-muted" : "stroke-line"}
        />
      ))}
      <g className={active ? "animate-sweep [--sweep:26px]" : ""}>
        <rect x={96} y={4} width={8} height={42} className="fill-muted" />
        <rect x={76} y={44} width={48} height={14} rx={3} className="fill-line stroke-muted" />
        {active && (
          <>
            <ellipse cx={100} cy={64} rx={25} ry={5} className="fill-steel" />
            {/* 연마할수록 표면이 밝아진다 */}
            <ellipse
              cx={100}
              cy={64}
              rx={25}
              ry={5}
              className="fill-foreground transition-opacity duration-[1600ms]"
              style={{ opacity: progress }}
            />
          </>
        )}
      </g>
      <path d="M22 18 H40 V34" fill="none" strokeWidth={5} className="stroke-line" />
      {active && <Drops xs={[40]} y={38} className="fill-accent" />}
    </>
  );
}

// 물에 담근 웨이퍼에서 입자가 떨어져 나간다
function Cleaner({ active, progress }: MachineProps) {
  return (
    <>
      {active &&
        [70, 85, 100, 115, 130].map((x, i) => (
          <g key={x}>
            <ellipse cx={x} cy={58} rx={5} ry={26} className="fill-steel" />
            <g className="fill-background transition-opacity duration-[1600ms]" style={{ opacity: 1 - progress }}>
              <circle cx={x - 1} cy={46 + i * 3} r={1.6} />
              <circle cx={x + 1} cy={68 - i * 2} r={1.6} />
            </g>
          </g>
        ))}
      <rect x={36} y={34} width={128} height={56} className={active ? "fill-accent/25" : "fill-accent/10"} />
      <line x1={36} x2={164} y1={34} y2={34} strokeDasharray="10 5" strokeWidth={2} className={`stroke-accent ${active ? "animate-dash" : ""}`} />
      <path d="M32 24 V94 H168 V24" fill="none" strokeWidth={4} strokeLinejoin="round" className="stroke-line" />
      {active &&
        [48, 62, 78, 93, 108, 122, 138, 152].map((x, i) => (
          <circle
            key={x}
            cx={x}
            cy={86}
            r={1.5 + (i % 3)}
            className="animate-rise fill-foreground/60"
            style={{ animationDelay: `${(i * 0.37) % 1.8}s` }}
          />
        ))}
      <path d="M14 10 H48 V22" fill="none" strokeWidth={5} className="stroke-line" />
      {active && <Drops xs={[48]} y={24} className="fill-accent" />}
    </>
  );
}

// 레이저가 웨이퍼를 훑고, 끝난 장마다 아래 칸이 켜진다
function Inspector({ active, progress }: MachineProps) {
  return (
    <>
      <rect x={82} y={2} width={36} height={16} rx={3} className="fill-line stroke-muted" />
      <rect x={92} y={18} width={16} height={6} className="fill-muted" />
      <ellipse cx={100} cy={68} rx={62} ry={14} className="fill-line" />
      {active && (
        <>
          <ellipse cx={100} cy={64} rx={56} ry={12} className="fill-steel" />
          {[-28, -14, 0, 14, 28].map((dx) => (
            <line key={dx} x1={100 + dx * 1.2} x2={100 + dx * 1.2} y1={54} y2={74} className="stroke-background/40" />
          ))}
          <line x1={46} x2={154} y1={64} y2={64} className="stroke-background/40" />
          <path d="M100 24 L94 72 H106 Z" className="animate-sweep fill-accent/60 [--sweep:44px]" />
        </>
      )}
      <WaferDots active={active} progress={progress} />
    </>
  );
}

// 보트에 실린 웨이퍼가 뜨거운 관에 들어가고, 산소가 흐르며 막이 자란다
function Furnace({ active, progress, status, phase, recipe, lotCount, temps }: MachineProps) {
  const oxidizing = active && phase === "main";
  const hot = active && phase !== "cool";
  const film = recipe === "WET" ? "fill-oxide-wet" : "fill-oxide-dry";
  // 산화 구간에서만 막이 자란다. 데울 때 0, 식힐 때 1
  const grown = phase === "heat" ? 0 : phase === "cool" ? 1 : progress;
  return (
    <>
      <rect x={44} y={30} width={146} height={44} rx={8} className="fill-background stroke-muted" strokeWidth={2} />
      <rect
        x={46}
        y={32}
        width={142}
        height={40}
        rx={7}
        className="fill-heat transition-opacity duration-[1600ms]"
        style={{ opacity: oxidizing ? 0.35 : hot ? 0.2 : active ? 0.1 : 0 }}
      />
      {/* 전기로 코일. 고장 나면 입구 쪽이 꺼진다 */}
      {Array.from({ length: 12 }, (_, i) => {
        const lit = hot && !(status === "FAULT" && i < 4);
        return (
          <g key={i} className={lit ? "animate-glow fill-heat" : "fill-line"}>
            <circle cx={54 + i * 11.5} cy={24} r={4} />
            <circle cx={54 + i * 11.5} cy={80} r={4} />
          </g>
        );
      })}
      {active && (
        <g className="animate-load">
          <rect x={54} y={66} width={128} height={3} className="fill-muted" />
          {Array.from({ length: lotCount * 5 }, (_, i) => {
            const x = 60 + (i + 0.5) * (116 / (lotCount * 5)) - 1.5;
            return (
              <g key={i}>
                <rect x={x} y={40} width={3} height={26} className="fill-steel" />
                <rect
                  x={x}
                  y={40}
                  width={3}
                  height={26}
                  className={`${film} transition-opacity duration-[1600ms]`}
                  style={{ opacity: grown }}
                />
              </g>
            );
          })}
        </g>
      )}
      <path d="M2 52 H42" strokeWidth={5} className="stroke-line" />
      {oxidizing &&
        [0, 1, 2, 3, 4, 5].map((i) => (
          <circle
            key={i}
            cx={10}
            cy={44 + ((i * 7) % 20)}
            r={2}
            className="animate-gas fill-foreground"
            style={{ animationDelay: `${i * 0.4}s` }}
          />
        ))}
      <text x={2} y={44} className="fill-muted text-[9px]">
        {recipe === "WET" ? "H₂O" : "O₂"}
      </text>
      {temps.map((t, i) => (
        <text key={t.position} x={62 + i * 55} y={96} textAnchor="middle" className="fill-foreground text-[8px] tabular-nums">
          <tspan className="fill-muted">{t.position} </tspan>
          {Math.round(t.value)}℃
        </text>
      ))}
    </>
  );
}

// 빛을 비스듬히 쏘고 반사된 빛으로 막 두께를 잰다
function Gauge({ active, progress }: MachineProps) {
  return (
    <>
      <rect x={18} y={6} width={34} height={16} rx={3} transform="rotate(35 35 14)" className="fill-line stroke-muted" />
      <rect x={148} y={6} width={34} height={16} rx={3} transform="rotate(-35 165 14)" className="fill-line stroke-muted" />
      <ellipse cx={100} cy={70} rx={62} ry={13} className="fill-line" />
      {active && (
        <>
          <ellipse cx={100} cy={66} rx={56} ry={11} className="fill-steel" />
          <ellipse cx={100} cy={65} rx={56} ry={11} className="fill-accent/30" />
          <g className="animate-sweep [--sweep:16px]">
            <polyline
              points="46,22 100,65 154,22"
              fill="none"
              strokeWidth={2}
              strokeDasharray="6 3"
              className="animate-dash stroke-accent"
            />
            <circle cx={100} cy={65} r={4} className="animate-glow fill-foreground" />
          </g>
        </>
      )}
      <WaferDots active={active} progress={progress} />
    </>
  );
}

// 도는 웨이퍼 위에 감광액을 떨어뜨려 얇게 편다. 한 장씩 처리한다
function Coater({ active, progress }: MachineProps) {
  return (
    <>
      <path d="M44 52 V88 H156 V52" fill="none" strokeWidth={4} strokeLinejoin="round" className="stroke-line" />
      <rect x={96} y={66} width={8} height={24} className="fill-muted" />
      <ellipse cx={100} cy={64} rx={48} ry={10} className={active ? "fill-steel" : "fill-line"} />
      {active && (
        <>
          <ellipse cx={100} cy={63} rx={48} ry={10} className="animate-glow fill-resist" />
          <ellipse cx={100} cy={63} rx={32} ry={6} fill="none" strokeDasharray="12 8" className="animate-dash stroke-background/60" />
          <Drops xs={[100]} y={30} className="fill-resist" />
        </>
      )}
      <path d="M150 8 H100 V26" fill="none" strokeWidth={5} strokeLinejoin="round" className="stroke-muted" />
      <WaferDots active={active} progress={progress} y={97} />
    </>
  );
}

// 마스크의 무늬를 렌즈로 줄여 웨이퍼에 찍는다. 고장 나면 빛이 흔들린다
function Scanner({ active, progress, status }: MachineProps) {
  return (
    <>
      <rect x={84} y={0} width={32} height={10} rx={3} className={active ? "animate-glow fill-beam" : "fill-line"} />
      {active && (
        <g className={status === "FAULT" ? "animate-sweep [--sweep:5px]" : ""}>
          <path d="M88 10 H112 L122 24 H78 Z" className="fill-beam/30" />
          <path d="M80 28 H120 L112 46 H88 Z" className="fill-beam/30" />
          <path d="M90 54 H110 L104 72 H96 Z" className="animate-glow fill-beam/70" />
        </g>
      )}
      {/* 마스크 */}
      <rect x={70} y={24} width={60} height={4} className="fill-steel" />
      {[76, 86, 96, 106, 116].map((x) => (
        <rect key={x} x={x} y={24} width={5} height={4} className="fill-background" />
      ))}
      {/* 렌즈 */}
      <ellipse cx={100} cy={50} rx={26} ry={6} className="fill-line stroke-muted" />
      <path d="M30 86 H170" strokeWidth={4} className="stroke-line" />
      <g className={active ? "animate-sweep [--sweep:22px]" : ""}>
        <ellipse cx={100} cy={77} rx={42} ry={7} className={active ? "fill-steel" : "fill-line"} />
        {active && <ellipse cx={100} cy={76} rx={42} ry={7} className="fill-resist/70" />}
      </g>
      <WaferDots active={active} progress={progress} y={97} />
    </>
  );
}

// 현상액을 뿌리면 빛을 받은 곳이 녹아 무늬가 드러난다
function Developer({ active, progress }: MachineProps) {
  return (
    <>
      <path d="M44 52 V88 H156 V52" fill="none" strokeWidth={4} strokeLinejoin="round" className="stroke-line" />
      <ellipse cx={100} cy={66} rx={48} ry={10} className={active ? "fill-steel" : "fill-line"} />
      {active && (
        <>
          <ellipse
            cx={100}
            cy={65}
            rx={48}
            ry={10}
            className="fill-resist transition-opacity duration-[1600ms]"
            style={{ opacity: 1 - progress * 0.8 }}
          />
          {[-30, -18, -6, 6, 18, 30].map((dx) => (
            <line
              key={dx}
              x1={100 + dx}
              x2={100 + dx}
              y1={58}
              y2={72}
              strokeWidth={4}
              className="stroke-resist transition-opacity duration-[1600ms]"
              style={{ opacity: progress }}
            />
          ))}
          <Drops xs={[72, 91, 109, 128]} y={28} className="fill-accent" />
        </>
      )}
      <path d="M62 20 H138" strokeWidth={6} strokeLinecap="round" className="stroke-muted" />
      <path d="M100 2 V18" strokeWidth={5} className="stroke-line" />
      <WaferDots active={active} progress={progress} y={97} />
    </>
  );
}

// 무늬를 크게 비춰 굵기와 위치를 잰다
function Metrology({ active, progress }: MachineProps) {
  return (
    <>
      <ellipse cx={74} cy={66} rx={50} ry={11} className={active ? "fill-steel" : "fill-line"} />
      <rect x={64} y={2} width={20} height={26} rx={3} className="fill-line stroke-muted" />
      {active && <path d="M74 28 L68 66 H80 Z" className="animate-sweep fill-accent/60 [--sweep:30px]" />}
      <rect x={134} y={14} width={50} height={44} rx={3} className="fill-background stroke-muted" />
      {active && (
        <>
          {[140, 152, 164, 176].map((x) => (
            <rect key={x} x={x - 2} y={18} width={5} height={36} className="fill-resist" />
          ))}
          <line x1={136} x2={182} y1={36} y2={36} strokeDasharray="4 2" className="animate-dash stroke-foreground" />
        </>
      )}
      <WaferDots active={active} progress={progress} />
    </>
  );
}

// 진공 챔버에서 플라즈마의 이온이 가려지지 않은 막을 아래로 깎는다
function Etcher({ active, progress }: MachineProps) {
  const wafer = (progress * 5) % 1; // 지금 장을 얼마나 깎았는지
  return (
    <>
      <rect x={40} y={8} width={120} height={78} rx={8} className="fill-background stroke-muted" strokeWidth={2} />
      <path d="M100 0 V12 M66 14 H134" strokeWidth={5} className="stroke-line" />
      <path d="M160 74 H184 V90" fill="none" strokeWidth={6} className="stroke-line" />
      {active && (
        <>
          <ellipse cx={100} cy={34} rx={50} ry={14} className="animate-glow fill-beam/60" />
          <ellipse cx={100} cy={34} rx={30} ry={8} className="animate-glow fill-beam" />
          <Drops xs={[64, 82, 100, 118, 136]} y={44} className="fill-beam" />
        </>
      )}
      <rect x={52} y={76} width={96} height={6} className={active ? "fill-steel" : "fill-line"} />
      {active &&
        [54, 72, 90, 108, 126].map((x) => (
          <g key={x}>
            <rect x={x} y={68} width={18} height={8} className="fill-oxide-dry" />
            <rect x={x} y={63} width={11} height={5} className="fill-resist" />
            <rect x={x + 11} y={68} width={7} height={8 * wafer} className="fill-background" />
          </g>
        ))}
      <WaferDots active={active} progress={progress} y={95} />
    </>
  );
}

// 산소 플라즈마로 남은 감광액을 태워 없앤다
function Asher({ active, progress }: MachineProps) {
  return (
    <>
      <rect x={44} y={10} width={112} height={74} rx={8} className="fill-background stroke-muted" strokeWidth={2} />
      <path d="M20 26 H44" strokeWidth={5} className="stroke-line" />
      <text x={16} y={20} className="fill-muted text-[9px]">
        O₂
      </text>
      {active && <ellipse cx={100} cy={34} rx={44} ry={12} className="animate-glow fill-accent/50" />}
      <rect x={56} y={72} width={88} height={6} className={active ? "fill-steel" : "fill-line"} />
      {active &&
        [60, 78, 96, 114, 132].map((x, i) => (
          <g key={x}>
            <rect x={x} y={64} width={9} height={8} className="fill-oxide-dry" />
            <rect
              x={x}
              y={57}
              width={9}
              height={7}
              className="fill-resist transition-opacity duration-[1600ms]"
              style={{ opacity: 1 - progress }}
            />
            <circle cx={x + 4} cy={56} r={2} className="animate-rise fill-resist" style={{ animationDelay: `${i * 0.35}s` }} />
          </g>
        ))}
      <WaferDots active={active} progress={progress} y={95} />
    </>
  );
}

// 깎인 홈의 단면을 크게 비춰 깊이와 옆면을 잰다
function SectionScope({ active, progress }: MachineProps) {
  return (
    <>
      <ellipse cx={62} cy={66} rx={44} ry={10} className={active ? "fill-steel" : "fill-line"} />
      <path d="M50 2 H74 V22 L66 32 H58 L50 22 Z" className="fill-line stroke-muted" />
      {active && <path d="M62 32 L57 66 H67 Z" className="animate-sweep fill-accent/60 [--sweep:26px]" />}
      <rect x={118} y={10} width={68} height={56} rx={3} className="fill-background stroke-muted" />
      {active && (
        <>
          <rect x={122} y={48} width={60} height={14} className="fill-steel" />
          {[122, 146, 170].map((x) => (
            <rect key={x} x={x} y={26} width={12} height={22} className="fill-oxide-dry" />
          ))}
          <line x1={120} x2={184} y1={48} y2={48} strokeDasharray="4 2" className="animate-dash stroke-foreground" />
        </>
      )}
      <WaferDots active={active} progress={progress} />
    </>
  );
}

// 위에서 가스를 뿌려 웨이퍼에 막을 쌓는다. 한 장마다 막이 두꺼워진다
function Depositor({ active, progress }: MachineProps) {
  const film = (progress * 5) % 1;
  return (
    <>
      <rect x={40} y={8} width={120} height={78} rx={8} className="fill-background stroke-muted" strokeWidth={2} />
      <path d="M100 0 V14" strokeWidth={5} className="stroke-line" />
      <rect x={58} y={14} width={84} height={9} rx={2} className="fill-line stroke-muted" />
      {active && <Drops xs={[66, 80, 94, 108, 122, 136]} y={28} className="fill-film" />}
      {active && <rect x={56} y={68 - 10 * film} width={88} height={10 * film} className="fill-film" />}
      <rect x={56} y={68} width={88} height={5} className={active ? "fill-steel" : "fill-line"} />
      <rect x={50} y={74} width={100} height={6} rx={2} className={active ? "animate-glow fill-heat" : "fill-line"} />
      <WaferDots active={active} progress={progress} y={95} />
    </>
  );
}

// 이온을 빠르게 쏘아 웨이퍼를 훑으며 넣는다
function Implanter({ active, progress }: MachineProps) {
  return (
    <>
      <rect x={6} y={30} width={34} height={36} rx={4} className="fill-line stroke-muted" />
      <path d="M40 40 H110 M40 56 H110" strokeWidth={3} className="stroke-line" />
      <path d="M62 30 V66 M80 30 V66" strokeWidth={6} className={active ? "animate-glow stroke-beam" : "stroke-line"} />
      {active && (
        <>
          <line x1={40} x2={146} y1={48} y2={48} strokeWidth={4} strokeDasharray="6 6" className="animate-dash stroke-beam" />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={30} cy={48} r={3} className="animate-gas fill-foreground [--gas:120px]" style={{ animationDelay: `${i * 0.7}s` }} />
          ))}
        </>
      )}
      <rect x={120} y={8} width={70} height={78} rx={6} fill="none" className="stroke-muted" strokeWidth={2} />
      <ellipse cx={156} cy={48} rx={9} ry={32} className={active ? "fill-steel" : "fill-line"} />
      <WaferDots active={active} progress={progress} y={95} />
    </>
  );
}

// 램프로 짧고 뜨겁게 달궈, 흐트러진 원자를 제자리로 돌린다
function Annealer({ active, progress }: MachineProps) {
  return (
    <>
      <rect x={40} y={8} width={120} height={78} rx={8} className="fill-background stroke-muted" strokeWidth={2} />
      {[56, 74, 92, 110, 128].map((x) => (
        <rect key={x} x={x} y={14} width={14} height={7} rx={3} className={active ? "animate-glow fill-heat" : "fill-line"} />
      ))}
      {active && <path d="M54 24 H146 L138 60 H62 Z" className="animate-glow fill-heat/30" />}
      <ellipse cx={100} cy={66} rx={44} ry={8} className={active ? "fill-heat" : "fill-line"} />
      <path d="M72 74 V82 M128 74 V82" strokeWidth={4} className="stroke-line" />
      <WaferDots active={active} progress={progress} y={95} />
    </>
  );
}

// 바늘 네 개를 대고 전기를 흘려, 겉으로 보이지 않는 이온의 양을 저항으로 잰다
function Prober({ active, progress }: MachineProps) {
  return (
    <>
      <ellipse cx={80} cy={70} rx={62} ry={12} className={active ? "fill-steel" : "fill-line"} />
      <g className={active ? "animate-sweep [--sweep:22px]" : ""}>
        <rect x={58} y={10} width={44} height={16} rx={3} className="fill-line stroke-muted" />
        {[64, 75, 86, 97].map((x) => (
          <path key={x} d={`M${x - 1.5} 26 H${x + 1.5} L${x} ${active ? 66 : 50} Z`} className="fill-muted" />
        ))}
        {active && <path d="M64 66 Q80 80 97 66" fill="none" strokeWidth={2} strokeDasharray="4 3" className="animate-dash stroke-accent" />}
      </g>
      <rect x={150} y={16} width={42} height={28} rx={3} className="fill-background stroke-muted" />
      <text x={171} y={36} textAnchor="middle" className={`text-[15px] font-bold ${active ? "animate-glow fill-accent" : "fill-line"}`}>
        Ω
      </text>
      <WaferDots active={active} progress={progress} />
    </>
  );
}

// 구리 덩어리에서 알갱이를 떼어 내, 홈의 벽을 따라 얇은 막을 입힌다
function Sputter({ active, progress }: MachineProps) {
  return (
    <>
      <rect x={40} y={8} width={120} height={78} rx={8} className="fill-background stroke-muted" strokeWidth={2} />
      <rect x={60} y={14} width={80} height={9} rx={2} className={active ? "fill-copper" : "fill-line"} />
      {active && <Drops xs={[68, 84, 100, 116, 132]} y={30} className="fill-copper" />}
      <Trenches active={active} />
      {active && (
        <path
          d="M56 60 H66 V74 H80 V60 H93 V74 H107 V60 H120 V74 H134 V60 H144"
          fill="none"
          strokeWidth={2.5}
          className="stroke-copper transition-opacity duration-[1600ms]"
          style={{ opacity: 0.3 + 0.7 * progress }}
        />
      )}
      <WaferDots active={active} progress={progress} y={95} />
    </>
  );
}

// 도금액에 담그고 전류를 흘려, 홈을 구리로 채운다
function Plater({ active, progress }: MachineProps) {
  const filled = 14 * ((progress * 5) % 1);
  return (
    <>
      <path d="M36 18 V86 H164 V18" fill="none" strokeWidth={4} strokeLinejoin="round" className="stroke-line" />
      <rect x={38} y={30} width={124} height={54} className={active ? "fill-accent/25" : "fill-accent/10"} />
      <path d="M16 6 H100 V30" fill="none" strokeWidth={3} strokeDasharray="6 3" className={active ? "animate-dash stroke-copper" : "stroke-line"} />
      <rect x={66} y={30} width={68} height={6} className={active ? "fill-copper" : "fill-line"} />
      {active && <Drops xs={[74, 91, 109, 126]} y={40} className="fill-copper" />}
      <Trenches active={active} />
      {active && [66, 93, 120].map((x) => <rect key={x} x={x} y={74 - filled} width={14} height={filled} className="fill-copper" />)}
      <WaferDots active={active} progress={progress} y={95} />
    </>
  );
}

// 배선을 위에서 비춰, 끊기거나 붙은 곳을 찾는다
function LineInspector({ active, progress }: MachineProps) {
  return (
    <>
      <rect x={34} y={12} width={132} height={68} rx={4} className="fill-background stroke-muted" strokeWidth={2} />
      {[24, 38, 52, 66].map((y, i) => (
        <path
          key={y}
          d={`M42 ${y} H${92 + i * 8} V${y + 4} H158`}
          fill="none"
          strokeWidth={5}
          className={active ? "stroke-copper" : "stroke-line"}
        />
      ))}
      {active && (
        <g className="animate-sweep [--sweep:44px]">
          <circle cx={100} cy={46} r={18} fill="none" strokeWidth={3} className="stroke-accent" />
          <path d="M113 59 L124 70" strokeWidth={5} strokeLinecap="round" className="stroke-accent" />
        </g>
      )}
      <WaferDots active={active} progress={progress} y={92} />
    </>
  );
}

// 수많은 바늘을 칩에 대고 전기를 보낸다. 받침대가 움직이며 칩을 차례로 잰다
function ProbeCard({ active, progress }: MachineProps) {
  return <Probing active={active} progress={progress} hot={false} />;
}

// 받침대를 뜨겁게 달군 채로 다시 잰다
function HotProbeCard({ active, progress }: MachineProps) {
  return <Probing active={active} progress={progress} hot />;
}

function Probing({ active, progress, hot }: { active: boolean; progress: number; hot: boolean }) {
  return (
    <>
      <rect x={60} y={4} width={80} height={14} rx={3} className="fill-line stroke-muted" />
      <rect x={48} y={20} width={104} height={6} rx={2} className={active ? "fill-accent" : "fill-line"} />
      {[70, 80, 90, 100, 110, 120, 130].map((x) => (
        <path key={x} d={`M${x - 1.5} 26 H${x + 1.5} L${x} ${active ? 54 : 44} Z`} className="fill-muted" />
      ))}
      <g className={active ? "animate-sweep [--sweep:18px]" : ""}>
        <rect x={44} y={56} width={112} height={6} className={active ? "fill-steel" : "fill-line"} />
        {active && [50, 64, 78, 92, 106, 120, 134].map((x) => <rect key={x} x={x} y={56} width={11} height={3} className="fill-accent" />)}
        <rect x={52} y={64} width={96} height={12} rx={2} className={hot && active ? "animate-glow fill-heat" : "fill-line"} />
      </g>
      <WaferDots active={active} progress={progress} />
    </>
  );
}

// 레이저로 불량 회로를 끊고 예비 회로로 바꾼다
function LaserRepair({ active, progress }: MachineProps) {
  return (
    <>
      <path d="M84 2 H116 V20 L108 28 H92 L84 20 Z" className="fill-line stroke-muted" />
      <rect x={36} y={64} width={128} height={14} rx={2} className={active ? "fill-steel" : "fill-line"} />
      {[44, 60, 76, 92, 108, 124, 140].map((x, i) => (
        <rect key={x} x={x} y={58} width={12} height={6} className={active ? (i === 3 ? "animate-glow fill-warn" : "fill-accent") : "fill-line"} />
      ))}
      {active && (
        <>
          <path d="M95 28 H105 L100 58 Z" className="animate-glow fill-beam" />
          <circle cx={100} cy={57} r={5} className="animate-ping fill-beam [transform-box:fill-box] origin-center" />
        </>
      )}
      <WaferDots active={active} progress={progress} />
    </>
  );
}

// 칩마다 나온 결과를 웨이퍼 지도로 그린다
function MapReader({ active, progress }: MachineProps) {
  const cells = Array.from({ length: 21 }, (_, i) => ({ x: i % 7, y: Math.floor(i / 7) }));
  return (
    <>
      <ellipse cx={100} cy={44} rx={66} ry={38} className="fill-background stroke-muted" strokeWidth={2} />
      {cells.map(({ x, y }, i) => {
        const seen = active && i / cells.length < (progress * 5) % 1;
        return (
          <rect
            key={i}
            x={52 + x * 14}
            y={22 + y * 16}
            width={11}
            height={12}
            className={!seen ? "fill-line" : i % 8 === 5 ? "fill-warn" : "fill-accent"}
          />
        );
      })}
      <WaferDots active={active} progress={progress} y={94} />
    </>
  );
}

// 얇은 날이 돌며 웨이퍼를 칩으로 자른다
function Dicer({ active, progress }: MachineProps) {
  return (
    <>
      <path d="M30 80 H170" strokeWidth={5} strokeLinecap="round" className="stroke-line" />
      {[34, 53, 72, 91, 110, 129, 148].map((x) => (
        <rect key={x} x={x} y={66} width={17} height={9} className={active ? "fill-steel" : "fill-line"} />
      ))}
      <g className={active ? "animate-sweep [--sweep:42px]" : ""}>
        <rect x={94} y={2} width={12} height={34} className="fill-line" />
        <circle cx={100} cy={42} r={27} className="fill-background stroke-muted" strokeWidth={2} />
        <circle cx={100} cy={42} r={21} fill="none" strokeWidth={4} strokeDasharray="8 7" className={`stroke-muted ${active ? SPIN : ""}`} />
        {active && <Drops xs={[82, 118]} y={62} className="fill-accent" />}
      </g>
      <WaferDots active={active} progress={progress} y={94} />
    </>
  );
}

// 양품 칩만 집어 기판에 눌러 붙인다
function DieBonder({ active, progress }: MachineProps) {
  return (
    <>
      <rect x={30} y={72} width={140} height={8} rx={2} className={active ? "fill-oxide-wet" : "fill-line"} />
      {[42, 126].map((x) => (
        <rect key={x} x={x} y={62} width={32} height={8} className={active ? "fill-steel" : "fill-line"} />
      ))}
      {active && <rect x={82} y={69} width={36} height={3} className="fill-copper" />}
      <g className={active ? "animate-press" : ""}>
        <rect x={94} y={2} width={12} height={32} className="fill-muted" />
        <rect x={84} y={34} width={32} height={8} rx={2} className="fill-line stroke-muted" />
        {active && <rect x={84} y={42} width={32} height={8} className="fill-steel" />}
      </g>
      <WaferDots active={active} progress={progress} />
    </>
  );
}

// 가는 금선으로 칩과 기판을 잇는다
function WireBonder({ active, progress }: MachineProps) {
  return (
    <>
      <rect x={24} y={74} width={152} height={7} rx={2} className={active ? "fill-oxide-wet" : "fill-line"} />
      <rect x={70} y={58} width={60} height={16} className={active ? "fill-steel" : "fill-line"} />
      {[0, 1, 2].map((i) => (
        <g key={i} fill="none" strokeWidth={2} className={active ? "stroke-oxide-dry" : "stroke-line"}>
          <path d={`M${76 + i * 7} 58 Q${58 + i * 5} ${30 + i * 6} ${36 + i * 9} 74`} />
          <path d={`M${124 - i * 7} 58 Q${142 - i * 5} ${30 + i * 6} ${164 - i * 9} 74`} />
        </g>
      ))}
      <g className={active ? "animate-sweep [--sweep:40px]" : ""}>
        <path d="M92 2 H108 V24 L101 44 H99 L92 24 Z" className="fill-line stroke-muted" />
        {active && <circle cx={100} cy={47} r={3} className="animate-glow fill-oxide-dry" />}
      </g>
      <WaferDots active={active} progress={progress} />
    </>
  );
}

// 틀을 닫고 녹인 수지를 밀어 넣어 칩을 감싼다
function Molder({ active, progress }: MachineProps) {
  const filled = 104 * ((progress * 5) % 1);
  return (
    <>
      <rect x={34} y={4} width={132} height={24} rx={3} className="fill-line stroke-muted" />
      <rect x={34} y={68} width={132} height={14} rx={3} className="fill-line stroke-muted" />
      <rect x={48} y={28} width={104} height={40} className="fill-background" />
      {[66, 114].map((x) => (
        <g key={x}>
          <rect x={x} y={56} width={22} height={7} className={active ? "fill-steel" : "fill-line"} />
          <path d={`M${x + 4} 56 Q${x - 6} 42 ${x - 8} 66`} fill="none" strokeWidth={1.5} className={active ? "stroke-oxide-dry" : "stroke-line"} />
        </g>
      ))}
      {active && <rect x={48} y={28} width={filled} height={40} className="fill-muted/60" />}
      <path d="M6 48 H48" strokeWidth={7} strokeDasharray="6 3" className={active ? "animate-dash stroke-muted" : "stroke-line"} />
      <WaferDots active={active} progress={progress} y={94} />
    </>
  );
}

// 포장이 끝난 제품을 소켓에 꽂아 마지막으로 검사한다
function FinalTester({ active, progress }: MachineProps) {
  return (
    <>
      <rect x={30} y={72} width={140} height={9} rx={2} className="fill-line stroke-muted" />
      {[40, 84, 128].map((x, i) => (
        <g key={x}>
          {[4, 12, 20, 28].map((dx) => (
            <rect key={dx} x={x + dx - 1} y={62} width={3} height={10} className="fill-muted" />
          ))}
          <rect x={x} y={44} width={32} height={18} rx={2} className={active ? "fill-steel" : "fill-line"} />
          <circle cx={x + 16} cy={53} r={4} className={active ? "animate-glow fill-accent" : "fill-muted"} style={{ animationDelay: `${i * 0.4}s` }} />
        </g>
      ))}
      <rect x={62} y={4} width={76} height={26} rx={3} className="fill-background stroke-muted" />
      <path d="M68 18 H84 L89 9 L96 25 L102 14 L106 18 H132" fill="none" strokeWidth={2} strokeDasharray="6 3" className={active ? "animate-dash stroke-accent" : "stroke-line"} />
      <WaferDots active={active} progress={progress} y={94} />
    </>
  );
}

// 절연막에 파 둔 홈의 단면
function Trenches({ active }: { active: boolean }) {
  return <path d="M56 60 H66 V74 H80 V60 H93 V74 H107 V60 H120 V74 H134 V60 H144 V82 H56 Z" className={active ? "fill-film" : "fill-line"} />;
}

// 그림이 없는 단계 (직접 등록한 설비)
function Generic({ active }: MachineProps) {
  return (
    <>
      <rect x={50} y={16} width={100} height={74} rx={6} className="fill-background stroke-line" strokeWidth={2} />
      <circle cx={100} cy={53} r={20} fill="none" strokeWidth={8} strokeDasharray="12 9" className={`stroke-muted ${active ? SPIN : ""}`} />
    </>
  );
}

function Drops({ xs, y, className }: { xs: number[]; y: number; className: string }) {
  return xs.map((x, i) => (
    <circle key={x} cx={x} cy={y} r={2} className={`animate-drip ${className}`} style={{ animationDelay: `${i * 0.3}s` }} />
  ));
}

// 웨이퍼 5장 중 몇 장을 끝냈는지
function WaferDots({ active, progress, y = 92 }: { active: boolean; progress: number; y?: number }) {
  return [1, 2, 3, 4, 5].map((n) => (
    <circle
      key={n}
      cx={64 + n * 12}
      cy={y}
      r={3.5}
      className={`transition-colors duration-500 ${active && progress * 5 >= n - 0.5 ? "fill-accent" : "fill-line"}`}
    />
  ));
}
