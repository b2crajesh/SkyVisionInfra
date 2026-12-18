CREATE TYPE "LedgerDirection" AS ENUM ('CREDIT', 'DEBIT');
CREATE TYPE "LedgerEntrySource" AS ENUM ('OPENING_BALANCE', 'ADMIN_ADJUSTMENT');

CREATE TABLE "MemberLedgerEntry" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "createdByUserId" TEXT,
    "direction" "LedgerDirection" NOT NULL,
    "source" "LedgerEntrySource" NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MemberLedgerEntry_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MemberLedgerEntry_amount_positive" CHECK (
        "amount" > 0 OR (
            "amount" = 0
            AND "direction" = 'CREDIT'
            AND "source" = 'OPENING_BALANCE'
        )
    ),
    CONSTRAINT "MemberLedgerEntry_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MemberLedgerEntry_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "MemberLedgerEntry_memberId_createdAt_idx" ON "MemberLedgerEntry"("memberId", "createdAt");
CREATE INDEX "MemberLedgerEntry_createdByUserId_idx" ON "MemberLedgerEntry"("createdByUserId");

INSERT INTO "MemberLedgerEntry" (
    "id",
    "memberId",
    "direction",
    "source",
    "amount",
    "description",
    "createdAt"
)
SELECT
    gen_random_uuid()::text,
    "id",
    'CREDIT',
    'OPENING_BALANCE',
    "bookingAmount",
    'Opening balance from booking amount at ledger setup',
    CURRENT_TIMESTAMP
FROM "Member"
WHERE "bookingAmount" > 0;
