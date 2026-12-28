-- 포토 재작업: 로트가 같은 설비를 다시 거칠 수 있게 시도 횟수를 함께 적는다
ALTER TABLE "Lot" ADD COLUMN     "rework" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Run" ADD COLUMN     "attempt" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Equipment" ADD COLUMN     "faultSignal" TEXT;

DROP INDEX "Run_equipmentId_lotNo_key";

CREATE UNIQUE INDEX "Run_equipmentId_lotNo_attempt_key" ON "Run"("equipmentId", "lotNo", "attempt");
