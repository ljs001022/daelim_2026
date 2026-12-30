// 이미 쓰고 있는 DB에 공정 7 EDS와 공정 8 패키징의 설비와 기준값만 더한다. 기존 데이터는 지우지 않는다.
// 실행: npx jiti prisma/add-eds-packaging.ts (여러 번 실행해도 한 번만 들어간다)
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { edsEquipment, edsParameters } from "./eds";
import { packagingEquipment, packagingParameters } from "./packaging";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }),
});

const ADDED = [
  { order: 7, slug: "eds", name: "EDS", equipment: edsEquipment, parameters: edsParameters },
  { order: 8, slug: "packaging", name: "패키징", equipment: packagingEquipment, parameters: packagingParameters },
];

async function main() {
  await prisma.$transaction(
    async (tx) => {
      for (const { equipment, parameters, ...info } of ADDED) {
        const process = await tx.process.upsert({ where: { slug: info.slug }, create: { ...info, ready: true }, update: { ready: true } });
        const machines = await tx.equipment.createMany({
          data: equipment.map((e) => ({ ...e, processId: process.id })),
          skipDuplicates: true,
        });
        const existing = await tx.parameter.count({ where: { processId: process.id } });
        const added =
          existing > 0
            ? { count: 0 }
            : await tx.parameter.createMany({ data: parameters.map((p) => ({ ...p, processId: process.id })) });
        console.log(`${process.name}: 설비 ${machines.count}대, 기준값 ${added.count}개를 더했습니다.`);
      }
    },
    { timeout: 60_000 },
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
