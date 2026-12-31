import { z } from "zod";

export const monthlyAssociateActivityQuerySchema = z.object({
  memberId: z.string().uuid(),
});

export type MonthlyAssociateActivityQuery = z.infer<
  typeof monthlyAssociateActivityQuerySchema
>;
