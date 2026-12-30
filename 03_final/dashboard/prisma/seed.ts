// 기본 데이터(공정, 설비, 기준값). 로트는 넣지 않는다. 실행: npx prisma db seed
// 주의: 공정 테이블을 모두 비우고 다시 채운다. 투입한 로트와 직접 등록한 설비도 지워진다
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "../lib/generated/prisma/client";
import { PROCESSES } from "../lib/processes";
import { START_TIME } from "../lib/sim/steps";
import { depositionEquipment, depositionParameters } from "./deposition";
import { edsEquipment, edsParameters } from "./eds";
import { etchEquipment, etchParameters } from "./etch";
import { metalEquipment, metalParameters } from "./metal";
import { oxidationEquipment, oxidationParameters } from "./oxidation";
import { packagingEquipment, packagingParameters } from "./packaging";
import { photoEquipment, photoParameters } from "./photo";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }),
});

const FLATNESS = "두께 · 평탄도 불량";

const waferEquipment = [
  { order: 1, name: "단결정 성장로", step: "잉곳 성장" },
  { order: 2, name: "와이어 쏘", step: "절단" },
  { order: 3, name: "연마 장비", step: "연마" },
  { order: 4, name: "세정 장비", step: "세정" },
  { order: 5, name: "검사 장비", step: "검사" },
];

const waferParameters = [
  { code: "pull_speed", name: "인상 속도", unit: "mm/분", kind: "SIGNAL", step: "잉곳 성장", target: 0.5, lower: 0.3, upper: 0.7, defect: "결정 결함", source: "특허 US6689209: 300mm 결정의 일반적인 인상 속도" },
  { code: "slurry_temp", name: "슬러리 온도", unit: "℃", kind: "SIGNAL", step: "절단", target: 23.5, lower: 22, upper: 25, defect: FLATNESS, source: "특허 US8167681: 기존 절단 방식의 공급 온도 (약 22~25℃)" },
  { code: "wire_tension", name: "와이어 장력", unit: "N", kind: "SIGNAL", step: "절단", target: 25, lower: 23, upper: 27, defect: FLATNESS, source: "특허 US10589446: 300mm 실시예 25N (허용 폭 ±2N은 실습용 설정)" },
  { code: "polish_pressure", name: "연마 압력", unit: "bar", kind: "SIGNAL", step: "연마", target: 0.15, lower: 0.12, upper: 0.18, defect: FLATNESS, source: "특허 US6861360: 300mm 양면 연마 압력 0.12~0.18bar" },
  { code: "water_flow", name: "초순수 유량", unit: "L/분", kind: "SIGNAL", step: "세정", target: 17, lower: 14.5, upper: 19.5, defect: "표면 결함", source: "Okuyama 외(2016): 300mm 6장 세정조 17L/분 (허용 폭 ±15%는 실습용 설정)" },
  { code: "thickness", name: "두께", unit: "㎛", kind: "RESULT", step: "검사", target: 775, lower: 750, upper: 800, defect: FLATNESS, source: "300mm 표준 두께, 판매사 사양 ±25㎛" },
  { code: "ttv", name: "두께 편차", unit: "㎛", kind: "RESULT", step: "검사", target: null, lower: null, upper: 10, defect: FLATNESS, source: "판매사 사양 (5~10㎛ 이하)" },
  { code: "warp", name: "휨", unit: "㎛", kind: "RESULT", step: "검사", target: null, lower: null, upper: 30, defect: FLATNESS, source: "판매사 사양 (30㎛ 이하)" },
  { code: "defect_count", name: "결함 수", unit: "개", kind: "RESULT", step: "검사", target: null, lower: null, upper: 50, defect: "결정 · 표면 결함", source: "SVMI 사양서 SV029: 0.12㎛ 입자 · 결정 결함 50개" },
] satisfies Omit<Prisma.ParameterCreateManyInput, "processId">[];

async function main() {
  // 하나의 트랜잭션이라 중간에 실패하면 이전 데이터가 그대로 남는다
  await prisma.$transaction(
    async (tx) => {
      await tx.lot.deleteMany();
      await tx.simulation.deleteMany();
      await tx.process.deleteMany(); // 연결된 설비, 항목, 작업, 측정값도 함께 지워진다
      const processes = await tx.process.createManyAndReturn({ data: PROCESSES });
      await tx.simulation.create({ data: { id: 1, now: START_TIME } });
      const id = (slug: string) => processes.find((p) => p.slug === slug)!.id;
      await tx.equipment.createMany({
        data: [
          ...waferEquipment.map((e) => ({ ...e, processId: id("wafer") })),
          ...oxidationEquipment.map((e) => ({ ...e, processId: id("oxidation") })),
          ...photoEquipment.map((e) => ({ ...e, processId: id("photo") })),
          ...etchEquipment.map((e) => ({ ...e, processId: id("etch") })),
          ...depositionEquipment.map((e) => ({ ...e, processId: id("deposition") })),
          ...metalEquipment.map((e) => ({ ...e, processId: id("metal") })),
          ...edsEquipment.map((e) => ({ ...e, processId: id("eds") })),
          ...packagingEquipment.map((e) => ({ ...e, processId: id("packaging") })),
        ],
      });
      await tx.parameter.createMany({
        data: [
          ...waferParameters.map((p) => ({ ...p, processId: id("wafer") })),
          ...oxidationParameters.map((p) => ({ ...p, processId: id("oxidation") })),
          ...photoParameters.map((p) => ({ ...p, processId: id("photo") })),
          ...etchParameters.map((p) => ({ ...p, processId: id("etch") })),
          ...depositionParameters.map((p) => ({ ...p, processId: id("deposition") })),
          ...metalParameters.map((p) => ({ ...p, processId: id("metal") })),
          ...edsParameters.map((p) => ({ ...p, processId: id("eds") })),
          ...packagingParameters.map((p) => ({ ...p, processId: id("packaging") })),
        ],
      });
    },
    { timeout: 60_000 },
  );
  console.log(`공정 ${PROCESSES.length}개의 설비와 기준값을 넣었습니다.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
