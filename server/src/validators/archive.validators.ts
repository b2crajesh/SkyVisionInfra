import { z } from "zod";

export const deleteMemberSchema = z.object({
  reason: z.string().trim().min(10, "reason must be at least 10 characters").max(1000),
});

export const archivedMembersQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().positive().max(1000).optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
});

export type DeleteMemberInput = z.infer<typeof deleteMemberSchema>;
