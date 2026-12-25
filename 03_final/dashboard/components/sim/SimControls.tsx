import ActionButton from "@/components/sim/ActionButton";
import { formatTime } from "@/lib/format";
import type { SimulationDetail } from "@/lib/queries";
import { addLot, resetSimulation, setRunning } from "@/lib/sim/actions";
import { RECIPE_NAMES } from "@/lib/sim/steps";

export default function SimControls({ sim }: { sim: SimulationDetail }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* 산화 방식은 재료를 넣을 때 고른다 */}
      {(["DRY", "WET"] as const).map((recipe) => (
        <ActionButton key={recipe} action={addLot.bind(null, recipe)} tone="main" label={`${RECIPE_NAMES[recipe]} 산화용 재료 투입`}>
          + {RECIPE_NAMES[recipe]} 투입
        </ActionButton>
      ))}
      <ActionButton key={String(sim.running)} action={setRunning.bind(null, !sim.running)}>
        {sim.running ? "정지" : "실행"}
      </ActionButton>
      <ActionButton action={resetSimulation} confirm="투입한 로트를 모두 지울까요?">
        처음부터
      </ActionButton>
      <span className="whitespace-nowrap text-xs text-muted">
        공장 시각 <strong className="tabular-nums text-foreground">{formatTime(sim.now)}</strong>
        {!sim.running && " · 정지됨"}
      </span>
    </div>
  );
}
