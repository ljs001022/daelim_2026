// 이미 쓰고 있는 DB에 공정 2 산화의 설비와 기준값만 더한다. 기존 데이터는 지우지 않는다.
// 실행: npx jiti prisma/add-oxidation.ts (여러 번 실행해도 한 번만 들어간다)
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../lib/generated/prisma/client";
import { oxidationEquipment, oxidationParameters } from "./oxidation";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }),
});

async function main() {
  const result = await prisma.$transaction(
    async (tx) => {
      const process = await tx.process.findUniqueOrThrow({ where: { slug: "oxidation" } });
      const equipment = await tx.equipment.createMany({
        data: oxidationEquipment.map((e) => ({ ...e, processId: process.id })),
        skipDuplicates: true,
      });
      const existing = await tx.parameter.count({ where: { processId: process.id } });
      const parameters =
        existing > 0
          ? { count: 0 }
          : await tx.parameter.createMany({
              data: oxidationParameters.map((p) => ({ ...p, processId: process.id })),
            });
      await tx.process.update({ where: { id: process.id }, data: { ready: true } });
      return { equipment: equipment.count, parameters: parameters.count };
    },
    { timeout: 60_000 },
  );
  console.log(`설비 ${result.equipment}대, 기준값 ${result.parameters}개를 더했습니다.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
