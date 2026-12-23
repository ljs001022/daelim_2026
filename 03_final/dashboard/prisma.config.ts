import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "jiti prisma/seed.ts" },
  // 마이그레이션 접속 주소. env()는 값이 없으면 generate까지 실패하므로 process.env를 쓴다
  datasource: { url: process.env.DIRECT_URL ?? "" },
});
