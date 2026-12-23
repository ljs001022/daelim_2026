import type { ProcessDetail } from "@/lib/queries";
import { isAbnormal } from "@/lib/status";

export type WaferResult = {
  key: string;
  lotNo: string;
  waferNo: number;
  abnormal: boolean;
  cells: { parameterId: number; value: number; abnormal: boolean }[];
};

// 측정값을 웨이퍼 한 장씩 묶는다. 최근 로트가 먼저 온다
export function groupByWafer(process: ProcessDetail): WaferResult[] {
  const results = new Map(
    process.parameters.filter((p) => p.kind === "RESULT").map((p) => [p.id, p]),
  );
  const wafers = new Map<string, WaferResult>();

  const runs = [...process.runs].sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  for (const run of runs) {
    for (const r of run.readings) {
      const parameter = results.get(r.parameterId);
      if (!parameter || r.waferNo === null) continue;

      const key = `${run.id}-${r.waferNo}`;
      const wafer = wafers.get(key) ?? {
        key,
        lotNo: run.lotNo,
        waferNo: r.waferNo,
        abnormal: false,
        cells: [],
      };
      const abnormal = isAbnormal(parameter, r);
      wafer.cells.push({ parameterId: parameter.id, value: r.value, abnormal });
      wafer.abnormal ||= abnormal;
      wafers.set(key, wafer);
    }
  }
  return [...wafers.values()];
}

// 공정 하나의 핵심 수치
export function summarize(process: ProcessDetail) {
  const wafers = groupByWafer(process);
  const good = wafers.filter((w) => !w.abnormal).length;
  return {
    wafers,
    total: wafers.length,
    bad: wafers.length - good,
    yieldText: wafers.length > 0 ? `${((good / wafers.length) * 100).toFixed(1)}%` : "-",
    badLots: new Set(process.alerts.map((a) => a.lotNo)).size,
    running: process.runs.filter((r) => r.endedAt === null).length,
  };
}
