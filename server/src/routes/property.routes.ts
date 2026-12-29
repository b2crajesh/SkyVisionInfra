import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { parsePropertyImageUpload } from "../middleware/propertyImageUpload";
import { createProperty, deleteProperty, listAdminProperties, listPublicProperties, updateProperty, uploadPropertyImage, rejectInvalidImage } from "../controllers/property.controller";
import { propertyIdParamsSchema, propertyInputSchema } from "../validators/property.validators";

const router = Router();
router.get("/", listPublicProperties);
router.use(authenticate, authorize("ADMIN"));
router.get("/manage", listAdminProperties);
router.post("/", validate({ body: propertyInputSchema }), createProperty);
router.put("/:id", validate({ params: propertyIdParamsSchema, body: propertyInputSchema }), updateProperty);
router.delete("/:id", validate({ params: propertyIdParamsSchema }), deleteProperty);
router.post("/:id/image", validate({ params: propertyIdParamsSchema }), parsePropertyImageUpload, rejectInvalidImage, uploadPropertyImage);
export default router;
