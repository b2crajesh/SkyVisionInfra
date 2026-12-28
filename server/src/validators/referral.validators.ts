import { z } from "zod";

export const createReferralSchema = z.object({
  name: z.string().trim().min(2, "name must be at least 2 characters").max(120),
  phone: z.string().regex(/^\d{10}$/, "phone must be exactly 10 digits"),
  email: z.union([z.string().trim().email("email must be valid").max(254), z.literal("")]).optional(),
  consentConfirmed: z.literal(true, {
    errorMap: () => ({ message: "consentConfirmed must be true" }),
  }),
});

export const reviewReferralSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(500).optional(),
});

export const listReferralsQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "CONVERTED"]).optional(),
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
});

export const myReferralsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
});

export type CreateReferralInput = z.infer<typeof createReferralSchema>;
export type ReviewReferralInput = z.infer<typeof reviewReferralSchema>;
