// 이미 쓰고 있는 DB에 공정 5 증착·이온주입과 공정 6 금속 배선의 설비와 기준값만 더한다. 기존 데이터는 지우지 않는다.
// 실행: npx jiti prisma/add-deposition-metal.ts (여러 번 실행해도 한 번만 들어간다)
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { depositionEquipment, depositionParameters } from "./deposition";
import { metalEquipment, metalParameters } from "./metal";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }),
});

const ADDED = [
  { slug: "deposition", equipment: depositionEquipment, parameters: depositionParameters },
  { slug: "metal", equipment: metalEquipment, parameters: metalParameters },
];

async function main() {
  await prisma.$transaction(
    async (tx) => {
      for (const { slug, equipment, parameters } of ADDED) {
        const process = await tx.process.findUniqueOrThrow({ where: { slug } });
        const machines = await tx.equipment.createMany({
          data: equipment.map((e) => ({ ...e, processId: process.id })),
          skipDuplicates: true,
        });
        const existing = await tx.parameter.count({ where: { processId: process.id } });
        const added =
          existing > 0
            ? { count: 0 }
            : await tx.parameter.createMany({ data: parameters.map((p) => ({ ...p, processId: process.id })) });
        await tx.process.update({ where: { id: process.id }, data: { ready: true } });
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
