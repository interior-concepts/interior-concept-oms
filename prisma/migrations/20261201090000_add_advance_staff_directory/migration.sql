CREATE TABLE "AdvanceStaffMember" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AdvanceStaffMember_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "AdvanceAccount" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "AdvanceTransaction" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "AdvanceAccount" ADD COLUMN "staffMemberId" TEXT;
ALTER TABLE "AdvanceTransaction" ADD COLUMN "staffMemberId" TEXT;

INSERT INTO "AdvanceStaffMember" ("id", "name", "createdAt", "updatedAt")
SELECT 'advstaff_' || a."id", u."fullName", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "AdvanceAccount" a
JOIN "User" u ON u."id" = a."userId";

UPDATE "AdvanceAccount" SET "staffMemberId" = 'advstaff_' || "id";
UPDATE "AdvanceTransaction" t
SET "staffMemberId" = a."staffMemberId"
FROM "AdvanceAccount" a
WHERE a."id" = t."advanceAccountId";

CREATE INDEX "AdvanceStaffMember_name_idx" ON "AdvanceStaffMember"("name");
CREATE UNIQUE INDEX "AdvanceAccount_staffMemberId_key" ON "AdvanceAccount"("staffMemberId");
CREATE INDEX "AdvanceAccount_staffMemberId_idx" ON "AdvanceAccount"("staffMemberId");
CREATE INDEX "AdvanceTransaction_staffMemberId_idx" ON "AdvanceTransaction"("staffMemberId");

ALTER TABLE "AdvanceAccount" ADD CONSTRAINT "AdvanceAccount_staffMemberId_fkey"
FOREIGN KEY ("staffMemberId") REFERENCES "AdvanceStaffMember"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdvanceTransaction" ADD CONSTRAINT "AdvanceTransaction_staffMemberId_fkey"
FOREIGN KEY ("staffMemberId") REFERENCES "AdvanceStaffMember"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
