import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth";
import { parseProfilePhotoUpload } from "../middleware/profilePhotoUpload";
import { validate } from "../middleware/validate";
import {
  getArchivedMember,
  listArchivedMembers,
  retryArchivedProfilePhotoCleanup,
} from "../controllers/archivedMember.controller";
import {
  createLedgerEntrySchema,
  ledgerEntryParamsSchema,
  ledgerQuerySchema,
  updateLedgerEntrySchema,
} from "../validators/ledger.validators";
import {
  createMemberSchema,
  idParamSchema,
  listMembersQuerySchema,
  updateMemberSchema,
} from "../validators/member.validators";
import { archivedMembersQuerySchema, deleteMemberSchema } from "../validators/archive.validators";
import {
  createMember,
  deleteMember,
  downloadAssociateIdCard,
  downloadMyAssociateIdCard,
  getMemberById,
  getMemberProfilePhoto,
  getMyMember,
  getMyNetwork,
  getMyProfilePhoto,
  listMembers,
  resetMemberPassword,
  updateMember,
  uploadMemberProfilePhoto,
  uploadMyProfilePhoto,
} from "../controllers/member.controller";
import {
  createMyReferral,
  getPendingReferralCount,
  getReferralPhoto,
  getMyReferrals,
  listReferralRequests,
  reviewReferral,
  uploadMyReferralPhoto,
} from "../controllers/referral.controller";
import {
  createReferralSchema,
  listReferralsQuerySchema,
  myReferralsQuerySchema,
  reviewReferralSchema,
} from "../validators/referral.validators";
import {
  createMemberLedgerEntry,
  deleteMemberLedgerEntry,
  getMemberLedger,
  getMyLedger,
  updateMemberLedgerEntry,
} from "../controllers/ledger.controller";

const router = Router();

router.use(authenticate);

router.get("/me/ledger", authorize("MEMBER"), validate({ query: ledgerQuerySchema }), getMyLedger);
router.get(
  "/me/referrals",
  authorize("MEMBER"),
  validate({ query: myReferralsQuerySchema }),
  getMyReferrals
);
router.post(
  "/me/referrals",
  authorize("MEMBER"),
  validate({ body: createReferralSchema }),
  createMyReferral
);
router.post(
  "/me/referrals/:id/photo",
  authorize("MEMBER"),
  validate({ params: idParamSchema }),
  parseProfilePhotoUpload,
  uploadMyReferralPhoto
);
router.get("/me/network", authorize("MEMBER"), getMyNetwork);
router.get("/me", authorize("MEMBER"), getMyMember);
router.get("/me/photo", authorize("MEMBER"), getMyProfilePhoto);
router.get("/me/id-card", authorize("MEMBER"), downloadMyAssociateIdCard);
router.post("/me/photo", authorize("MEMBER"), parseProfilePhotoUpload, uploadMyProfilePhoto);
router.get("/", authorize("ADMIN"), validate({ query: listMembersQuerySchema }), listMembers);
router.get(
  "/archived",
  authorize("ADMIN"),
  validate({ query: archivedMembersQuerySchema }),
  listArchivedMembers
);
router.get(
  "/archived/:id",
  authorize("ADMIN"),
  validate({ params: idParamSchema }),
  getArchivedMember
);
router.post(
  "/archived/:id/retry-photo-cleanup",
  authorize("ADMIN"),
  validate({ params: idParamSchema }),
  retryArchivedProfilePhotoCleanup
);
router.get("/referrals/pending-count", authorize("ADMIN"), getPendingReferralCount);
router.get(
  "/referrals",
  authorize("ADMIN"),
  validate({ query: listReferralsQuerySchema }),
  listReferralRequests
);
router.get(
  "/referrals/:id/photo",
  authorize("ADMIN"),
  validate({ params: idParamSchema }),
  getReferralPhoto
);
router.patch(
  "/referrals/:id/review",
  authorize("ADMIN"),
  validate({ params: idParamSchema, body: reviewReferralSchema }),
  reviewReferral
);
router.get(
  "/:id/id-card",
  authorize("ADMIN"),
  validate({ params: idParamSchema }),
  downloadAssociateIdCard
);
router.get(
  "/:id/ledger",
  authorize("ADMIN"),
  validate({ params: idParamSchema, query: ledgerQuerySchema }),
  getMemberLedger
);
router.post(
  "/:id/ledger",
  authorize("ADMIN"),
  validate({ params: idParamSchema, body: createLedgerEntrySchema }),
  createMemberLedgerEntry
);
router.put(
  "/:id/ledger/:entryId",
  authorize("ADMIN"),
  validate({ params: ledgerEntryParamsSchema, body: updateLedgerEntrySchema }),
  updateMemberLedgerEntry
);
router.delete(
  "/:id/ledger/:entryId",
  authorize("ADMIN"),
  validate({ params: ledgerEntryParamsSchema }),
  deleteMemberLedgerEntry
);
router.get(
  "/:id/photo",
  authorize("ADMIN"),
  validate({ params: idParamSchema }),
  getMemberProfilePhoto
);
router.post(
  "/:id/photo",
  authorize("ADMIN"),
  validate({ params: idParamSchema }),
  parseProfilePhotoUpload,
  uploadMemberProfilePhoto
);
router.get("/:id", authorize("ADMIN"), validate({ params: idParamSchema }), getMemberById);
router.post("/", authorize("ADMIN"), validate({ body: createMemberSchema }), createMember);
router.patch(
  "/:id",
  authorize("ADMIN"),
  validate({ params: idParamSchema, body: updateMemberSchema }),
  updateMember
);
router.delete(
  "/:id",
  authorize("ADMIN"),
  validate({ params: idParamSchema, body: deleteMemberSchema }),
  deleteMember
);
router.post(
  "/:id/reset-password",
  authorize("ADMIN"),
  validate({ params: idParamSchema }),
  resetMemberPassword
);

export default router;
