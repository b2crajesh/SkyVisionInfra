import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";
import { getMemberSummary, getSummary } from "../controllers/dashboard.controller";

const router = Router();

router.get("/summary", authenticate, authorize("ADMIN"), getSummary);
router.get("/member-summary", authenticate, authorize("MEMBER"), getMemberSummary);

export default router;
