import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Relationship } from "@prisma/client";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { generateTempPassword } from "../src/utils/password";

dotenv.config();

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("Missing required environment variable: DATABASE_URL");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

const RANKS = [
  { name: "Junior Executive", sortOrder: 1, commissionPercentage: 5 },
  { name: "Executive", sortOrder: 2, commissionPercentage: 6 },
  { name: "Senior Executive", sortOrder: 3, commissionPercentage: 7 },
  { name: "Manager", sortOrder: 4, commissionPercentage: 8 },
  { name: "Senior Manager", sortOrder: 5, commissionPercentage: 9 },
  { name: "Ambassador", sortOrder: 6, commissionPercentage: 10 },
];

const ADMIN_USER_ID = process.env.SEED_ADMIN_USER_ID ?? "admin";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD;

if (process.env.NODE_ENV === "production") {
  throw new Error("The development seed is disabled in production");
}
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
  throw new Error("Set SEED_ADMIN_PASSWORD to a unique password of at least 12 characters");
}

async function hash(pw: string) {
  return bcrypt.hash(pw, 10);
}

async function main() {
  console.log("Seeding ranks...");
  const rankRecords: Record<string, string> = {};
  for (const r of RANKS) {
    const rank = await prisma.rank.upsert({
      where: { name: r.name },
      create: {
        name: r.name,
        sortOrder: r.sortOrder,
        commissionPercentage: r.commissionPercentage,
      },
      update: { sortOrder: r.sortOrder, commissionPercentage: r.commissionPercentage },
    });
    rankRecords[r.name] = rank.id;
  }

  console.log("Seeding member code counter...");
  await prisma.memberCodeCounter.upsert({
    where: { id: 1 },
    create: { id: 1, current: 0 },
    update: {},
  });

  console.log("Seeding admin user...");
  const adminPasswordHash = await hash(ADMIN_PASSWORD);
  await prisma.user.upsert({
    where: { userId: ADMIN_USER_ID },
    create: {
      userId: ADMIN_USER_ID,
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      status: "ACTIVE",
      mustChangePassword: true,
    },
    update: {},
  });

  console.log("Seeding demo members...");

  const demoMembers = [
    {
      code: "SVI000001",
      name: "Rajesh Kumar Sharma",
      address: "12/4, MG Road, Andheri East, Mumbai, Maharashtra 400069",
      dateOfBirth: new Date("1985-04-12"),
      aadhaarNumber: "234567890123",
      panNumber: "ABCPS1234F",
      bookingAmount: "500000.00",
      nomineeName: "Sunita Sharma",
      relationship: Relationship.SPOUSE,
      rank: "Senior Executive",
      sponsorCode: null as string | null,
    },
    {
      code: "SVI000002",
      name: "Priya Venkatesh Iyer",
      address: "45, Anna Nagar 2nd Street, Chennai, Tamil Nadu 600040",
      dateOfBirth: new Date("1990-09-23"),
      aadhaarNumber: "345678901234",
      panNumber: "BXYPI5678K",
      bookingAmount: "250000.00",
      nomineeName: "Venkatesh Iyer",
      relationship: Relationship.FATHER,
      rank: "Executive",
      sponsorCode: "SVI000001",
    },
    {
      code: "SVI000003",
      name: "Amit Baburao Patil",
      address: "Flat 302, Kothrud Heights, Pune, Maharashtra 411038",
      dateOfBirth: new Date("1988-01-30"),
      aadhaarNumber: "456789012345",
      panNumber: "CQWPP9012L",
      bookingAmount: "750000.00",
      nomineeName: "Rekha Patil",
      relationship: Relationship.MOTHER,
      rank: "Manager",
      sponsorCode: "SVI000001",
    },
  ];

  const memberIdByCode: Record<string, string> = {};

  for (const dm of demoMembers) {
    const tempPassword = generateTempPassword(24);
    const passwordHash = await hash(tempPassword);

    const existingUser = await prisma.user.findUnique({ where: { userId: dm.code } });
    let userId: string;
    if (existingUser) {
      userId = existingUser.id;
    } else {
      const user = await prisma.user.create({
        data: {
          userId: dm.code,
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          mustChangePassword: true,
        },
      });
      userId = user.id;
    }

    const sponsorMemberId = dm.sponsorCode ? memberIdByCode[dm.sponsorCode] ?? null : null;

    const member = await prisma.member.upsert({
      where: { memberCode: dm.code },
      create: {
        userId,
        memberCode: dm.code,
        name: dm.name,
        address: dm.address,
        dateOfBirth: dm.dateOfBirth,
        aadhaarNumber: dm.aadhaarNumber,
        panNumber: dm.panNumber,
        bookingAmount: dm.bookingAmount,
        nomineeName: dm.nomineeName,
        relationship: dm.relationship,
        rankId: rankRecords[dm.rank],
        sponsorMemberId,
      },
      update: {},
    });

    memberIdByCode[dm.code] = member.id;
  }

  await prisma.memberCodeCounter.update({ where: { id: 1 }, data: { current: demoMembers.length } });

  console.log("Seeding demo sales...");
  const adminUser = await prisma.user.findUnique({ where: { userId: ADMIN_USER_ID } });
  if (adminUser) {
    const salesData = [
      { code: "SVI000001", plotReference: "PLT-A-101", area: "1200.50", amount: "500000.00", saleDate: new Date("2025-02-10") },
      { code: "SVI000002", plotReference: "PLT-B-207", area: "800.00", amount: "250000.00", saleDate: new Date("2025-04-18") },
      { code: "SVI000003", plotReference: "PLT-C-315", area: "1500.75", amount: "750000.00", saleDate: new Date("2025-06-05") },
    ];
    for (const s of salesData) {
      const memberId = memberIdByCode[s.code];
      if (!memberId) continue;
      const already = await prisma.sale.findFirst({ where: { memberId, plotReference: s.plotReference } });
      if (already) continue;
      await prisma.sale.create({
        data: {
          memberId,
          plotReference: s.plotReference,
          area: s.area,
          amount: s.amount,
          saleDate: s.saleDate,
          createdByUserId: adminUser.id,
        },
      });
    }
  }

  console.log("Seed complete. Credentials are not printed; use the configured admin secret and reset demo accounts through the admin UI.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
