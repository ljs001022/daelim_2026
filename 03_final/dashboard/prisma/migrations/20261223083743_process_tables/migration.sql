-- CreateEnum
CREATE TYPE "ParameterKind" AS ENUM ('SIGNAL', 'RESULT');

-- CreateEnum
CREATE TYPE "Recipe" AS ENUM ('DRY', 'WET');

-- CreateTable
CREATE TABLE "Process" (
    "id" SERIAL NOT NULL,
    "order" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ready" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Process_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Equipment" (
    "id" SERIAL NOT NULL,
    "processId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "step" TEXT NOT NULL,

    CONSTRAINT "Equipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Parameter" (
    "id" SERIAL NOT NULL,
    "processId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "kind" "ParameterKind" NOT NULL,
    "step" TEXT,
    "recipe" "Recipe",
    "target" DOUBLE PRECISION,
    "lower" DOUBLE PRECISION,
    "upper" DOUBLE PRECISION,
    "defect" TEXT,
    "source" TEXT NOT NULL,

    CONSTRAINT "Parameter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Run" (
    "id" SERIAL NOT NULL,
    "equipmentId" INTEGER NOT NULL,
    "lotNo" TEXT NOT NULL,
    "recipe" "Recipe",
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "Run_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reading" (
    "id" SERIAL NOT NULL,
    "runId" INTEGER NOT NULL,
    "parameterId" INTEGER NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "measuredAt" TIMESTAMP(3) NOT NULL,
    "step" TEXT NOT NULL,
    "waferNo" INTEGER,
    "position" TEXT,

    CONSTRAINT "Reading_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Process_order_key" ON "Process"("order");

-- CreateIndex
CREATE UNIQUE INDEX "Process_slug_key" ON "Process"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Equipment_processId_name_key" ON "Equipment"("processId", "name");

-- CreateIndex
CREATE INDEX "Parameter_processId_idx" ON "Parameter"("processId");

-- CreateIndex
CREATE UNIQUE INDEX "Run_equipmentId_lotNo_key" ON "Run"("equipmentId", "lotNo");

-- CreateIndex
CREATE INDEX "Reading_runId_idx" ON "Reading"("runId");

-- CreateIndex
CREATE INDEX "Reading_parameterId_idx" ON "Reading"("parameterId");

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_processId_fkey" FOREIGN KEY ("processId") REFERENCES "Process"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Parameter" ADD CONSTRAINT "Parameter_processId_fkey" FOREIGN KEY ("processId") REFERENCES "Process"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Run" ADD CONSTRAINT "Run_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reading" ADD CONSTRAINT "Reading_runId_fkey" FOREIGN KEY ("runId") REFERENCES "Run"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reading" ADD CONSTRAINT "Reading_parameterId_fkey" FOREIGN KEY ("parameterId") REFERENCES "Parameter"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 행 단위 보안(RLS): Supabase 공개 API로는 읽고 쓸 수 없게 막는다.
-- 테이블 소유자로 접속하는 Prisma는 그대로 쓸 수 있다.
ALTER TABLE "Process" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Equipment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Parameter" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Run" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Reading" ENABLE ROW LEVEL SECURITY;
