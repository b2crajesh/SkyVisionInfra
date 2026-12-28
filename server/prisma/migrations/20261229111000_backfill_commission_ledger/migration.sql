INSERT INTO "MemberLedgerEntry" (
    "id",
    "memberId",
    "commissionId",
    "direction",
    "source",
    "amount",
    "description",
    "createdAt"
)
SELECT
    gen_random_uuid()::text,
    commission."memberId",
    commission."id",
    'CREDIT',
    'COMMISSION',
    commission."netAmount",
    CASE commission."type"
        WHEN 'JOINING' THEN 'Joining commission from associate ' || source_member."memberCode"
        ELSE 'Sale commission from associate ' || source_member."memberCode"
    END,
    commission."createdAt"
FROM "Commission" AS commission
JOIN "Member" AS source_member ON source_member."id" = commission."sourceMemberId"
WHERE commission."netAmount" > 0
ON CONFLICT ("commissionId") DO NOTHING;
