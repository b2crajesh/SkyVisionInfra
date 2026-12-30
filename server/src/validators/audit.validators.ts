import { z } from "zod";

export const auditLogsQuerySchema = z.object({
  page: z.coerce.number().int().positive().max(1000).optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().trim().max(100).optional(),
  dateFrom: z.string().datetime().optional(),
  dateBefore: z.string().datetime().optional(),
});

export type AuditLogsQuery = z.infer<typeof auditLogsQuerySchema>;
