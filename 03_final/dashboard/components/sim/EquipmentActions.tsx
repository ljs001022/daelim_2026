import ActionButton from "@/components/sim/ActionButton";
import { breakEquipment, repairEquipment } from "@/lib/sim/actions";
import { STEPS, stepIndexOf } from "@/lib/sim/steps";

type EquipmentActionsProps = {
  equipment: { id: number; name: string; step: string; status: "NORMAL" | "FAULT" | "REPAIR" };
  process: string; // 공정의 slug
  compact?: boolean; // 좁은 칸에서는 버튼을 그림만 보여 준다
};

// 고장이면 수리 버튼, 정상이면 시연용 고장 내기 버튼
export default function EquipmentActions({ equipment, process, compact = false }: EquipmentActionsProps) {
  const { id, name, status } = equipment;
  if (status === "REPAIR") return <span className="text-xs text-muted">수리 중...</span>;
  if (status === "FAULT") {
    return (
      <ActionButton key="repair" action={repairEquipment.bind(null, id)} tone="warn" label={`${name} 수리`}>
        {compact ? "🔧" : "🔧 수리"}
      </ActionButton>
    );
  }
  if (!STEPS[stepIndexOf(process, equipment.step)]?.faults.length) return null;
  return (
    <ActionButton key="break" action={breakEquipment.bind(null, id)} label={`${name} 고장 내기`}>
      {compact ? "⚡" : "고장 내기"}
    </ActionButton>
  );
}
