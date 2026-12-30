import { Router } from "express";
import { validate } from "../middleware/validate";
import { createContactSchema } from "../validators/contact.validators";
import { createContactMessage } from "../controllers/contact.controller";
import { limitContactSubmissions } from "../middleware/rateLimit";

const router = Router();

router.post("/", validate({ body: createContactSchema }), limitContactSubmissions, createContactMessage);

export default router;
