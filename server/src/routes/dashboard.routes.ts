import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";
import {
  getMemberSummary,
  getMyMonthlyAssociateActivity,
  getMonthlyAssociateActivity,
  getSummary,
  listAssociateOptions,
} from "../controllers/dashboard.controller";
import { validate } from "../middleware/validate";
import { monthlyAssociateActivityQuerySchema } from "../validators/dashboard.validators";

const router = Router();

router.get("/summary", authenticate, authorize("ADMIN"), getSummary);
router.get("/associates", authenticate, authorize("ADMIN"), listAssociateOptions);
router.get(
  "/monthly-associate-activity",
  authenticate,
  authorize("ADMIN"),
  validate({ query: monthlyAssociateActivityQuerySchema }),
  getMonthlyAssociateActivity
);
router.get("/member-summary", authenticate, authorize("MEMBER"), getMemberSummary);
router.get(
  "/my-monthly-associate-activity",
  authenticate,
  authorize("MEMBER"),
  getMyMonthlyAssociateActivity
);

export default router;
