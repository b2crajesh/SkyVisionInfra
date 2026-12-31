import { Request, Response, NextFunction } from "express";
import { prisma } from "../utils/prisma";
import { MonthlyAssociateActivityQuery } from "../validators/dashboard.validators";

export async function getSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    const currentMonth = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(
      2,
      "0"
    )}`;

    const [
      totalMembers,
      pendingReferralCount,
      recentMembers,
      totalSales,
      currentMonthMembers,
      currentMonthSales,
      newAssociateLeaders,
      salesLeaders,
      commissionLeaders,
    ] = await Promise.all([
      prisma.member.count(),
      prisma.memberReferral.count({ where: { status: "PENDING" } }),
      prisma.member.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          name: true,
          memberCode: true,
          createdAt: true,
          rank: { select: { name: true } },
        },
      }),
      prisma.sale.aggregate({ _sum: { amount: true }, _count: { _all: true } }),
      prisma.$queryRaw<Array<{ count: number }>>`
        SELECT COUNT(*)::int AS count
        FROM "Member"
        WHERE "createdAt" >= ${monthStart} AND "createdAt" < ${nextMonthStart}
      `,
      prisma.$queryRaw<Array<{ count: number; amount: string }>>`
        SELECT COUNT(*)::int AS count,
          COALESCE(SUM("amount"), 0)::text AS amount
        FROM "Sale"
        WHERE "saleDate" >= ${monthStart} AND "saleDate" < ${nextMonthStart}
      `,
      prisma.$queryRaw<
        Array<{
          id: string;
          name: string;
          memberCode: string;
          rankName: string | null;
          value: string;
          count: number;
        }>
      >`
        SELECT sponsor."id", sponsor."name", sponsor."memberCode",
          rank."name" AS "rankName",
          COUNT(new_member."id")::text AS "value",
          COUNT(new_member."id")::int AS "count"
        FROM "Member" AS new_member
        JOIN "Member" AS sponsor ON sponsor."id" = new_member."sponsorMemberId"
        LEFT JOIN "Rank" AS rank ON rank."id" = sponsor."rankId"
        WHERE new_member."createdAt" >= ${monthStart}
          AND new_member."createdAt" < ${nextMonthStart}
        GROUP BY sponsor."id", sponsor."name", sponsor."memberCode", rank."name"
        ORDER BY COUNT(new_member."id") DESC, sponsor."name" ASC, sponsor."id" ASC
        LIMIT 5
      `,
      prisma.$queryRaw<
        Array<{
          id: string;
          name: string;
          memberCode: string;
          rankName: string | null;
          value: string;
          count: number;
        }>
      >`
        SELECT member."id", member."name", member."memberCode",
          rank."name" AS "rankName",
          COALESCE(SUM(sale."amount"), 0)::text AS "value",
          COUNT(sale."id")::int AS "count"
        FROM "Sale" AS sale
        JOIN "Member" AS member ON member."id" = sale."memberId"
        LEFT JOIN "Rank" AS rank ON rank."id" = member."rankId"
        WHERE sale."saleDate" >= ${monthStart}
          AND sale."saleDate" < ${nextMonthStart}
        GROUP BY member."id", member."name", member."memberCode", rank."name"
        ORDER BY SUM(sale."amount") DESC, member."name" ASC, member."id" ASC
        LIMIT 5
      `,
      prisma.$queryRaw<
        Array<{
          id: string;
          name: string;
          memberCode: string;
          rankName: string | null;
          value: string;
          count: number;
        }>
      >`
        SELECT member."id", member."name", member."memberCode",
          rank."name" AS "rankName",
          COALESCE(SUM(commission."netAmount"), 0)::text AS "value",
          COUNT(commission."id")::int AS "count"
        FROM "Commission" AS commission
        JOIN "Member" AS member ON member."id" = commission."memberId"
        LEFT JOIN "Rank" AS rank ON rank."id" = member."rankId"
        WHERE commission."createdAt" >= ${monthStart}
          AND commission."createdAt" < ${nextMonthStart}
        GROUP BY member."id", member."name", member."memberCode", rank."name"
        ORDER BY SUM(commission."netAmount") DESC, member."name" ASC, member."id" ASC
        LIMIT 5
      `,
    ]);

    res.json({
      totalMembers,
      pendingReferralCount,
      recentMembers: recentMembers.map((m) => ({
        id: m.id,
        name: m.name,
        memberCode: m.memberCode,
        createdAt: m.createdAt.toISOString(),
        rank: m.rank,
      })),
      totalSalesCount: totalSales._count._all,
      totalSalesAmount: totalSales._sum.amount?.toString() ?? "0",
      currentMonthActivity: {
        month: currentMonth,
        memberCount: currentMonthMembers[0]?.count ?? 0,
        salesCount: currentMonthSales[0]?.count ?? 0,
        salesAmount: currentMonthSales[0]?.amount ?? "0",
      },
      monthlyRankings: {
        newAssociatesSponsored: newAssociateLeaders,
        topSales: salesLeaders,
        topNetCommissions: commissionLeaders,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getMemberSummary(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user?.memberId) {
      res.status(404).json({ message: "No associate profile linked to this account" });
      return;
    }

    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    const [totalSales, monthSales, totalCommissions, monthCommissions] = await Promise.all([
      prisma.sale.aggregate({
        where: { memberId: req.user.memberId },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.sale.aggregate({
        where: {
          memberId: req.user.memberId,
          saleDate: { gte: monthStart, lt: nextMonthStart },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.commission.aggregate({
        where: { memberId: req.user.memberId },
        _sum: { netAmount: true },
        _count: { _all: true },
      }),
      prisma.commission.aggregate({
        where: {
          memberId: req.user.memberId,
          createdAt: { gte: monthStart, lt: nextMonthStart },
        },
        _sum: { netAmount: true },
        _count: { _all: true },
      }),
    ]);

    res.json({
      month: `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`,
      sales: {
        totalAmount: totalSales._sum.amount?.toString() ?? "0",
        totalCount: totalSales._count._all,
        monthAmount: monthSales._sum.amount?.toString() ?? "0",
        monthCount: monthSales._count._all,
      },
      commissions: {
        totalNetAmount: totalCommissions._sum.netAmount?.toString() ?? "0",
        totalCount: totalCommissions._count._all,
        monthNetAmount: monthCommissions._sum.netAmount?.toString() ?? "0",
        monthCount: monthCommissions._count._all,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listAssociateOptions(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const members = await prisma.member.findMany({
      orderBy: [{ name: "asc" }, { memberCode: "asc" }],
      select: { id: true, name: true, memberCode: true },
    });
    res.json({ members });
  } catch (error) {
    next(error);
  }
}

async function buildMonthlyAssociateActivity(memberId: string) {
  const member = await prisma.member.findUnique({
      where: { id: memberId },
      select: { id: true, name: true, memberCode: true },
    });
  if (!member) return null;

  const now = new Date();
  const currentMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
  const nextMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const [sales, referrals] = await Promise.all([
    prisma.$queryRaw<Array<{ month: string; count: number; amount: string }>>`
        SELECT TO_CHAR(DATE_TRUNC('month', "saleDate"), 'YYYY-MM') AS "month",
          COUNT(*)::int AS "count",
          COALESCE(SUM("amount"), 0)::text AS "amount"
        FROM "Sale"
        WHERE "memberId" = ${member.id}
          AND "saleDate" >= ${start}
          AND "saleDate" < ${nextMonthStart}
        GROUP BY DATE_TRUNC('month', "saleDate")
      `,
    prisma.$queryRaw<Array<{
        month: string;
        submitted: number;
        converted: number;
      }>>`
        SELECT TO_CHAR(DATE_TRUNC('month', "createdAt"), 'YYYY-MM') AS "month",
          COUNT(*)::int AS "submitted",
          COUNT(*) FILTER (WHERE "status" = 'CONVERTED')::int AS "converted"
        FROM "MemberReferral"
        WHERE "referrerMemberId" = ${member.id}
          AND "createdAt" >= ${start}
          AND "createdAt" < ${nextMonthStart}
        GROUP BY DATE_TRUNC('month', "createdAt")
      `,
  ]);

  const salesByMonth = new Map(sales.map((row) => [row.month, row]));
  const referralsByMonth = new Map(referrals.map((row) => [row.month, row]));
  const months = Array.from({ length: 12 }, (_, index) => {
    const monthStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1));
    const key = `${monthStart.getUTCFullYear()}-${String(monthStart.getUTCMonth() + 1).padStart(2, "0")}`;
    const sale = salesByMonth.get(key);
    const referral = referralsByMonth.get(key);
    return {
      month: key,
      salesCount: sale?.count ?? 0,
      salesAmount: sale?.amount ?? "0",
      referralsSubmitted: referral?.submitted ?? 0,
      referralsConverted: referral?.converted ?? 0,
    };
  });

  return {
    associate: member,
    months,
    currentMonth: `${currentMonthStart.getUTCFullYear()}-${String(currentMonthStart.getUTCMonth() + 1).padStart(2, "0")}`,
  };
}

export async function getMonthlyAssociateActivity(
  req: Request<unknown, unknown, unknown, MonthlyAssociateActivityQuery>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const activity = await buildMonthlyAssociateActivity(req.query.memberId);
    if (!activity) {
      res.status(404).json({ message: "Associate not found" });
      return;
    }
    res.json(activity);
  } catch (error) {
    next(error);
  }
}

export async function getMyMonthlyAssociateActivity(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const memberId = req.user?.memberId;
    if (!memberId) {
      res.status(404).json({ message: "No associate profile linked to this account" });
      return;
    }
    const activity = await buildMonthlyAssociateActivity(memberId);
    if (!activity) {
      res.status(404).json({ message: "Associate not found" });
      return;
    }
    res.json(activity);
  } catch (error) {
    next(error);
  }
}
