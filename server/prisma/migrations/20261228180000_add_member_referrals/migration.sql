CREATE TYPE "MemberReferralStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CONVERTED');

CREATE TABLE "MemberReferral" (
    "id" TEXT NOT NULL,
    "referrerMemberId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "status" "MemberReferralStatus" NOT NULL DEFAULT 'PENDING',
    "consentConfirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewNote" TEXT,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "convertedMemberId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberReferral_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MemberReferral_referrerMemberId_fkey" FOREIGN KEY ("referrerMemberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MemberReferral_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "MemberReferral_convertedMemberId_fkey" FOREIGN KEY ("convertedMemberId") REFERENCES "Member"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "MemberReferral_convertedMemberId_key" ON "MemberReferral"("convertedMemberId");
CREATE INDEX "MemberReferral_referrerMemberId_status_createdAt_idx" ON "MemberReferral"("referrerMemberId", "status", "createdAt");
CREATE INDEX "MemberReferral_status_createdAt_idx" ON "MemberReferral"("status", "createdAt");
