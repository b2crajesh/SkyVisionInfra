import { z } from "zod";

export const ledgerQuerySchema = z.object({
  page: z.coerce.number().int().positive().max(1000).optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  dateFrom: z.string().datetime().optional(),
  dateBefore: z.string().datetime().optional(),
});

export const createLedgerEntrySchema = z.object({
  direction: z.enum(["CREDIT", "DEBIT"]),
  amount: z
    .string()
    .regex(/^\d{1,12}(?:\.\d{1,2})?$/, "amount must have up to 12 whole digits and 2 decimals")
    .refine((value) => Number(value) > 0, "amount must be greater than zero"),
  description: z.string().trim().min(3, "description is required").max(500),
});

export const updateLedgerEntrySchema = createLedgerEntrySchema;

export const ledgerEntryParamsSchema = z.object({
  id: z.string().uuid("Invalid associate id"),
  entryId: z.string().uuid("Invalid ledger entry id"),
});

export type CreateLedgerEntryInput = z.infer<typeof createLedgerEntrySchema>;
export type UpdateLedgerEntryInput = z.infer<typeof updateLedgerEntrySchema>;
