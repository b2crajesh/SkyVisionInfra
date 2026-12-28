CREATE TABLE "ArchivedMember" (
    "id" TEXT NOT NULL,
    "originalMemberId" TEXT NOT NULL,
    "memberCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "deletionReason" TEXT NOT NULL,
    "deletedByUserId" TEXT NOT NULL,
    "deletedByLogin" TEXT NOT NULL,
    "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "snapshot" JSONB NOT NULL,
    "profilePhotoKey" TEXT,
    "profilePhotoWasPresent" BOOLEAN NOT NULL DEFAULT false,
    "profilePhotoCleanupPending" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ArchivedMember_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ArchivedMember_originalMemberId_key" ON "ArchivedMember"("originalMemberId");
CREATE INDEX "ArchivedMember_memberCode_idx" ON "ArchivedMember"("memberCode");
CREATE INDEX "ArchivedMember_name_idx" ON "ArchivedMember"("name");
CREATE INDEX "ArchivedMember_deletedAt_idx" ON "ArchivedMember"("deletedAt");
