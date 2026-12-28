import { Prisma } from "@prisma/client";

type CommissionLedgerTransaction = Prisma.TransactionClient;

export async function syncCommissionLedgerEntry(
  tx: CommissionLedgerTransaction,
  commission: {
    id: string;
    memberId: string;
    netAmount: Prisma.Decimal;
  },
  description: string
): Promise<void> {
  if (commission.netAmount.lte(0)) {
    await tx.memberLedgerEntry.deleteMany({
      where: { commissionId: commission.id },
    });
    return;
  }

  await tx.memberLedgerEntry.upsert({
    where: { commissionId: commission.id },
    create: {
      memberId: commission.memberId,
      commissionId: commission.id,
      direction: "CREDIT",
      source: "COMMISSION",
      amount: commission.netAmount,
      description,
    },
    update: {
      memberId: commission.memberId,
      direction: "CREDIT",
      source: "COMMISSION",
      amount: commission.netAmount,
      description,
    },
  });
}
