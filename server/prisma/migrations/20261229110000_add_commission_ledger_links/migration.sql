ALTER TYPE "LedgerEntrySource" ADD VALUE 'COMMISSION';

ALTER TABLE "MemberLedgerEntry"
ADD COLUMN "commissionId" TEXT;

CREATE UNIQUE INDEX "MemberLedgerEntry_commissionId_key"
ON "MemberLedgerEntry"("commissionId");

ALTER TABLE "MemberLedgerEntry"
ADD CONSTRAINT "MemberLedgerEntry_commissionId_fkey"
FOREIGN KEY ("commissionId") REFERENCES "Commission"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
