import { z } from "zod";

export const propertyInputSchema = z.object({
  title: z.string().trim().min(2).max(120),
  location: z.string().trim().min(2).max(160),
  description: z.string().trim().max(3000).default(""),
  size: z.string().trim().min(1).max(120),
  price: z.string().trim().max(120).nullable().optional(),
  status: z.enum(["DRAFT", "AVAILABLE", "RESERVED", "SOLD"]),
});

export const propertyIdParamsSchema = z.object({ id: z.string().uuid() });
export type PropertyInput = z.infer<typeof propertyInputSchema>;
