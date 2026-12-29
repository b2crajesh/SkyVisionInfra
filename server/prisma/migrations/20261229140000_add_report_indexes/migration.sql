DROP INDEX IF EXISTS "Member_sponsorMemberId_idx";
CREATE INDEX "Member_sponsorMemberId_createdAt_idx" ON "Member"("sponsorMemberId", "createdAt");
CREATE INDEX "Member_createdAt_idx" ON "Member"("createdAt");

DROP INDEX IF EXISTS "Sale_memberId_idx";
CREATE INDEX "Sale_memberId_saleDate_idx" ON "Sale"("memberId", "saleDate");
CREATE INDEX "Sale_amount_idx" ON "Sale"("amount");
CREATE INDEX "Sale_area_idx" ON "Sale"("area");
CREATE INDEX "Sale_rate_idx" ON "Sale"("rate");

DROP INDEX IF EXISTS "Commission_memberId_idx";
CREATE INDEX "Commission_memberId_createdAt_idx" ON "Commission"("memberId", "createdAt");
CREATE INDEX "Commission_createdAt_idx" ON "Commission"("createdAt");
CREATE INDEX "Commission_type_createdAt_idx" ON "Commission"("type", "createdAt");
