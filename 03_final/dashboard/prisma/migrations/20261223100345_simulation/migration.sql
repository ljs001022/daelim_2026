-- CreateEnum
CREATE TYPE "EquipmentStatus" AS ENUM ('NORMAL', 'FAULT', 'REPAIR');

-- CreateEnum
CREATE TYPE "LotStatus" AS ENUM ('WAITING', 'PROCESSING', 'DONE');

-- AlterTable
ALTER TABLE "Equipment" ADD COLUMN     "status" "EquipmentStatus" NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "statusSince" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Run" ADD COLUMN     "doneMinutes" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Simulation" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "now" TIMESTAMP(3) NOT NULL,
    "running" BOOLEAN NOT NULL DEFAULT true,
    "lastTickAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Simulation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lot" (
    "id" SERIAL NOT NULL,
    "lotNo" TEXT NOT NULL,
    "step" INTEGER NOT NULL DEFAULT 0,
    "status" "LotStatus" NOT NULL DEFAULT 'WAITING',
    "defect" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "Lot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fault" (
    "id" SERIAL NOT NULL,
    "equipmentId" INTEGER NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "repairAt" TIMESTAMP(3),
    "repairedAt" TIMESTAMP(3),

    CONSTRAINT "Fault_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lot_lotNo_key" ON "Lot"("lotNo");

-- CreateIndex
CREATE INDEX "Fault_equipmentId_idx" ON "Fault"("equipmentId");

-- AddForeignKey
ALTER TABLE "Fault" ADD CONSTRAINT "Fault_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 행 단위 보안(RLS): Supabase 공개 API로는 읽고 쓸 수 없게 막는다
ALTER TABLE "Simulation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Lot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Fault" ENABLE ROW LEVEL SECURITY;
