-- CreateEnum
CREATE TYPE "SimpleRequisitionCategory" AS ENUM ('WALL_PANELLING', 'CABINETS');

-- CreateEnum
CREATE TYPE "SimpleRequisitionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'FULFILLED', 'CANCELLED');

-- CreateTable
CREATE TABLE "SimpleRequisition" (
    "id" TEXT NOT NULL,
    "requisitionNo" TEXT NOT NULL,
    "leadId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "status" "SimpleRequisitionStatus" NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SimpleRequisition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SimpleRequisitionItem" (
    "id" TEXT NOT NULL,
    "simpleRequisitionId" TEXT NOT NULL,
    "category" "SimpleRequisitionCategory" NOT NULL DEFAULT 'WALL_PANELLING',
    "itemName" TEXT NOT NULL,
    "specification" TEXT,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "unit" TEXT NOT NULL DEFAULT 'Pcs',
    "remarks" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SimpleRequisitionItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SimpleRequisition_requisitionNo_key" ON "SimpleRequisition"("requisitionNo");

-- CreateIndex
CREATE INDEX "SimpleRequisition_leadId_idx" ON "SimpleRequisition"("leadId");

-- CreateIndex
CREATE INDEX "SimpleRequisition_createdById_idx" ON "SimpleRequisition"("createdById");

-- CreateIndex
CREATE INDEX "SimpleRequisition_status_idx" ON "SimpleRequisition"("status");

-- CreateIndex
CREATE INDEX "SimpleRequisition_createdAt_idx" ON "SimpleRequisition"("createdAt");

-- CreateIndex
CREATE INDEX "SimpleRequisitionItem_simpleRequisitionId_idx" ON "SimpleRequisitionItem"("simpleRequisitionId");

-- CreateIndex
CREATE INDEX "SimpleRequisitionItem_category_idx" ON "SimpleRequisitionItem"("category");

-- AddForeignKey
ALTER TABLE "SimpleRequisition" ADD CONSTRAINT "SimpleRequisition_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SimpleRequisition" ADD CONSTRAINT "SimpleRequisition_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SimpleRequisitionItem" ADD CONSTRAINT "SimpleRequisitionItem_simpleRequisitionId_fkey" FOREIGN KEY ("simpleRequisitionId") REFERENCES "SimpleRequisition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
