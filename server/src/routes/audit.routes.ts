import { Router } from "express";
import { listAuditLogs } from "../controllers/audit.controller";
import { authenticate, authorize } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { auditLogsQuerySchema } from "../validators/audit.validators";

const router = Router();

router.get(
  "/",
  authenticate,
  authorize("ADMIN", "MEMBER"),
  validate({ query: auditLogsQuerySchema }),
  listAuditLogs
);

export default router;
