import { FactoryFloor, RoomLink } from "@/components/sim/FactoryRoom";
import LotBox from "@/components/sim/LotBox";
import Machine from "@/components/sim/Machine";
import { machineProps } from "@/components/sim/machineProps";
import { PROCESSES } from "@/lib/processes";
import type { ProcessDetail, SimulationDetail } from "@/lib/queries";
import { STEPS } from "@/lib/sim/steps";
import { summarize } from "@/lib/wafers";

type Lots = SimulationDetail["lots"];
type Slot = { index: number; equipment: ProcessDetail["equipment"][number] };
type Room = {
  order: number;
  slug: string;
  name: string;
  row: number;
  column: number;
  detail: ProcessDetail | undefined; // 아직 준비 중인 공정이면 없다
  slots: Slot[]; // 단계 순서대로 놓은 설비
};

const COLUMNS = 4;
const BOX = 26;
const VISIBLE_WAITING = 4;
const RECENT_GONE = 6; // 막 끝난 로트는 사라지는 움직임을 위해 잠시 남긴다

// 윗줄은 왼쪽에서 오른쪽으로, 아랫줄은 오른쪽에서 왼쪽으로 흐른다 (ㄷ자 배치)
const backward = (room: Room) => room.row % 2 === 1;

function toRooms(processes: ProcessDetail[]): Room[] {
  return PROCESSES.map(({ order, slug, name }, i) => {
    const row = Math.floor(i / COLUMNS);
    const detail = processes.find((p) => p.slug === slug);
    return {
      order,
      slug,
      name,
      row,
      column: row % 2 === 0 ? i % COLUMNS : COLUMNS - 1 - (i % COLUMNS),
      detail,
      slots: STEPS.flatMap((step, index) =>
        step.process === slug
          ? (detail?.equipment ?? []).filter((e) => e.step === step.name).map((equipment) => ({ index, equipment }))
          : [],
      ),
    };
  });
}

// 위에서 내려다본 공장. 공정마다 구역이 하나이고, 로트 상자가 구역 사이를 옮겨 다닌다.
// 구역을 누르면 아래에 그 공정의 대시보드가 나온다
export default function Factory({ processes, sim }: { processes: ProcessDetail[]; sim: SimulationDetail }) {
  const rooms = toRooms(processes);
  const done = sim.lots.filter((l) => l.status === "DONE");
  const bad = done.filter((l) => l.defect !== null).length;

  return (
    <section
      aria-label="공장"
      className={`shrink-0 overflow-x-auto overflow-y-hidden rounded border border-line bg-panel text-xs motion-reduce:[&_*]:animate-none ${sim.running ? "" : "[&_*]:[animation-play-state:paused]"}`}
    >
      <p className="flex justify-between gap-4 px-3 py-0.5 text-muted">
        <span>구역을 누르면 아래에 그 공정의 대시보드가 나와요</span>
        <span className="whitespace-nowrap">
          끝난 로트 <strong className="text-accent">양품 {done.length - bad}</strong>{" "}
          <strong className={bad > 0 ? "text-warn" : ""}>불량 {bad}</strong>
        </span>
      </p>
      <FactoryFloor>
        {rooms.map((room, i) => (
          <RoomView key={room.slug} room={room} last={i === rooms.length - 1} lots={sim.lots} />
        ))}
        {placeLots(rooms, sim.lots).map(({ lot, left, top, gone }) => (
          <LotBox key={lot.lotNo} lot={lot} left={left} top={top} size={BOX} gone={gone} />
        ))}
      </FactoryFloor>
    </section>
  );
}

function RoomView({ room, last, lots }: { room: Room; last: boolean; lots: Lots }) {
  const { order, name, slug, detail, slots } = room;
  const title = `${order}. ${name}`;
  const summary = detail && summarize(detail);
  const inside = lots.filter((l) => l.status !== "DONE" && STEPS[l.step]?.process === slug).length;
  const broken = slots.filter((s) => s.equipment.status !== "NORMAL").map((s) => s.equipment);
  const faults = broken.filter((e) => e.status === "FAULT");
  const direction = backward(room) ? "flex-row-reverse" : "";

  return (
    <div className="relative border-2 border-line" style={{ gridRow: room.row + 1, gridColumn: room.column + 1 }}>
      {detail && summary ? (
        <RoomLink
          slug={slug}
          warn={faults.length > 0}
          label={`${title} 대시보드 보기. 로트 ${inside}개, 양품률 ${summary.yieldText}${broken.map((e) => `, ${e.name} ${e.status === "FAULT" ? "고장" : "수리 중"}`).join("")}`}
        >
          <span className="flex shrink-0 items-baseline gap-1 whitespace-nowrap px-1.5 pt-1">
            <strong className="text-sm">{title}</strong>
            {/* 자리가 좁아서 고장이나 수리 중에는 양품률 대신 그 상태를 적는다 */}
            {broken.length > 0 ? (
              <strong className={`ml-auto ${faults.length > 0 ? "text-warn" : "text-muted"}`}>
                {faults.length > 0 ? `⚠ 고장 ${faults.length}대` : "🔧 수리 중"}
              </strong>
            ) : (
              <span className="ml-auto text-muted">
                양품률 <strong className={summary.bad > 0 ? "text-warn" : "text-accent"}>{summary.yieldText.replace(".0%", "%")}</strong>
              </span>
            )}
          </span>
          <span className={`flex min-h-0 flex-1 ${direction}`} style={{ marginBottom: BOX + 6 }}>
            {slots.map(({ index, equipment }) => {
              const { props, runs } = machineProps(equipment, STEPS[index], lots);
              return (
                <span key={equipment.id} title={equipment.name} className="flex min-w-0 flex-1 flex-col items-center px-0.5">
                  <span className={`min-h-0 w-full flex-1 pt-1 ${slots.length > 3 ? "[&>svg]:scale-125" : ""}`}>
                    {/* 아래 라인에도 같은 설비가 나오므로 그림 안의 이름이 겹치지 않게 번호를 바꾼다 */}
                    <Machine key={runs[0]?.id ?? "empty"} {...props} id={-equipment.id} temps={[]} />
                  </span>
                  <span className="max-w-full shrink-0 break-keep text-center text-[10px] leading-tight text-muted group-data-[compact=true]/floor:sr-only">{equipment.step}</span>
                </span>
              );
            })}
          </span>
        </RoomLink>
      ) : (
        <div className="flex h-full flex-col bg-panel/70 px-2 pt-1 text-muted/70">
          <strong className="text-sm">{title}</strong>
          <span>준비 중</span>
        </div>
      )}
      {detail && <Lane active={inside > 0} reverse={backward(room)} />}
      <Door room={room} last={last} />
    </div>
  );
}

// 구역 바닥의 컨베이어. 로트가 있을 때만 움직인다
function Lane({ active, reverse }: { active: boolean; reverse: boolean }) {
  return (
    <div className={`pointer-events-none absolute inset-x-0 bottom-0 h-1.5 overflow-hidden bg-line ${reverse ? "-scale-x-100" : ""}`}>
      <div
        className={`h-full w-[calc(100%+16px)] bg-[repeating-linear-gradient(90deg,var(--color-background)_0_3px,transparent_3px_16px)] ${active ? "animate-belt" : ""}`}
      />
    </div>
  );
}

// 다음 구역으로 나가는 문. 마지막 구역의 문은 건물 밖으로 이어진다
function Door({ room, last }: { room: Room; last: boolean }) {
  const down = !backward(room) && room.column === COLUMNS - 1;
  const place = down ? "-bottom-2 right-3 h-3.5 w-9" : `bottom-1.5 h-8 w-3.5 ${last ? "left-0" : backward(room) ? "-left-2" : "-right-2"}`;
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute z-10 flex items-center justify-center rounded-sm border border-accent/60 bg-background text-[9px] leading-none text-accent ${place}`}
    >
      {down ? "▼" : backward(room) ? "◀" : "▶"}
    </span>
  );
}

// 로트마다 지금 있어야 할 자리
function placeLots(rooms: Room[], lots: Lots) {
  // along은 구역에 들어와서 나갈 때까지의 위치 (0~1)
  const at = (room: Room, along: number, shift = 0) => {
    const x = (room.column + (backward(room) ? 1 - along : along)) / COLUMNS;
    return `calc(${(x * 100).toFixed(2)}% + ${(backward(room) ? -shift : shift) - BOX / 2}px)`;
  };
  const floor = (room: Room, drop = 0) => `calc(${room.row + 1} * var(--room) - ${BOX + 9 - drop}px)`;
  const slotOf = (room: Room, step: number) => Math.max(0, room.slots.findIndex((s) => s.index === step));

  const recentlyGone = new Set(
    lots
      .filter((l) => l.status === "DONE")
      .sort((a, b) => (b.finishedAt?.getTime() ?? 0) - (a.finishedAt?.getTime() ?? 0) || b.id - a.id)
      .slice(0, RECENT_GONE),
  );

  return lots.flatMap((lot) => {
    const room = rooms.find((r) => r.slug === STEPS[lot.step]?.process);
    if (!room || room.slots.length === 0) return [];
    const count = room.slots.length;

    if (lot.status === "DONE") {
      if (!recentlyGone.has(lot)) return [];
      // 폐기는 검사한 자리에서 아래로 떨어지고, 통과한 로트는 문으로 나간다
      const scrapped = lot.defect !== null;
      const along = scrapped ? (slotOf(room, lot.step) + 0.5) / count : 1;
      return [{ lot, left: at(room, along), top: floor(room, scrapped ? 14 : 0), gone: true }];
    }

    if (lot.status === "WAITING") {
      const queue = lots.filter((l) => l.status === "WAITING" && l.step === lot.step);
      const order = Math.min(queue.indexOf(lot), VISIBLE_WAITING - 1);
      const first = slotOf(room, lot.step) / count;
      return [{ lot, left: at(room, first, BOX / 2 + 2 + (VISIBLE_WAITING - 1 - order) * 4), top: floor(room), gone: false }];
    }

    const slot = room.slots.findIndex(({ equipment }) =>
      equipment.runs.some((r) => r.lotNo === lot.lotNo && r.endedAt === null),
    );
    const batch = room.slots[slot]?.equipment.runs.filter((r) => r.endedAt === null).map((r) => r.lotNo) ?? [lot.lotNo];
    const offset = (batch.indexOf(lot.lotNo) - (batch.length - 1) / 2) * (BOX - 6);
    return [{ lot, left: at(room, (Math.max(0, slot) + 0.5) / count, offset), top: floor(room), gone: false }];
  });
}
