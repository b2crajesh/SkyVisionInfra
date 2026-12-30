import { z } from "zod";
import { relationshipEnum } from "./member.validators";

export const createReferralSchema = z.object({
  name: z.string().trim().min(2, "name must be at least 2 characters").max(120),
  phone: z.string().regex(/^\d{10}$/, "phone must be exactly 10 digits"),
  email: z.string().trim().email("email must be valid").max(254),
  address: z.string().trim().min(3, "address is required").max(1000),
  dateOfBirth: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), "dateOfBirth must be a valid date")
    .refine((value) => new Date(value).getTime() < Date.now(), "dateOfBirth must be in the past"),
  aadhaarNumber: z.string().regex(/^\d{12}$/, "aadhaarNumber must be exactly 12 digits"),
  panNumber: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "panNumber must match standard PAN format"),
  nomineeName: z.string().trim().min(2, "nomineeName is required").max(120),
  relationship: relationshipEnum,
  consentConfirmed: z.literal(true, {
    errorMap: () => ({ message: "Consent to share the applicant's information is required" }),
  }),
});

export const reviewReferralSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().max(500).optional(),
  rankId: z.string().uuid("rankId must be a valid id").optional(),
  bookingAmount: z.number({ invalid_type_error: "bookingAmount must be a number" })
    .nonnegative("bookingAmount must not be negative")
    .optional(),
});

export const listReferralsQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "CONVERTED"]).optional(),
  page: z.coerce.number().int().positive().max(1000).optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
});

export const myReferralsQuerySchema = z.object({
  page: z.coerce.number().int().positive().max(1000).optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
});

export type CreateReferralInput = z.infer<typeof createReferralSchema>;
export type ReviewReferralInput = z.infer<typeof reviewReferralSchema>;
