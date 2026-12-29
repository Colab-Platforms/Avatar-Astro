import { Router, Request, Response, NextFunction } from "express";
import { auth, type AuthRequest } from "@/middleware/authMiddleware.js";
import { requireAstrologer, type AstrologerRequest } from "@/middleware/astrologerAuth.js";
import { noStore } from "@/middleware/noStore.js";
import { createRateLimiter } from "@/utils/rateLimit.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { sendResponse } from "@/utils/responseUtils.js";
import { uploadSingleImage } from "@/middleware/upload.js";
import { uploadSingleDocument, uploadPayoutDocuments } from "@/middleware/documentUpload.js";
import { isFieldCryptoConfigured } from "@/utils/fieldCrypto.js";
import { checkPayoutFiles, validatePayoutInput, type UploadedPayoutFile } from "./payout/payout.validation.js";
import { planSubmission } from "./payout/payout.state.js";
import * as payoutSvc from "./payout/payout.service.js";
import { uploadImageBufferWithRetry, deleteImageByPublicId, uploadPrivateDocumentBuffer, deletePrivateDocument } from "@/config/cloudinary.js";
import { matchesDeclaredType } from "@/utils/fileSignature.js";
import { isDocumentScanningEnabled, scanBuffer } from "@/services/malwareScan.js";
import { writeAudit } from "@/modules/admin/audit.js";
import { sendAstrologerAdminAlertEmail } from "@/utils/mailer.js";
import * as svc from "./astrologer.service.js";

const PROFILE_PHOTO_FOLDER = "astrologers/profile-photos";
const DOCUMENT_FOLDER = "astrologers/verification-documents";
const PAYOUT_FOLDER = "astrologers/payout-documents";
const PAYOUT_UNAVAILABLE = "Payout details are temporarily unavailable. Please try again later.";

/** Same malware handling as /application/documents: INFECTED → 400 + audit, SCAN_FAILED → 500, scanning off → allowed. */
async function scanPayoutFile(req: Request, file: UploadedPayoutFile, profileId: string): Promise<void> {
  if (!(await isDocumentScanningEnabled())) return;
  const result = await scanBuffer(file.buffer);
  if (result.status === "INFECTED") {
    void writeAudit(req, { action: "astrologer.payout.infected_upload_blocked", entityType: "AstrologerProfile", entityId: profileId, summary: "An uploaded payout document was blocked after testing positive for malware.", metadata: { detail: result.detail } }).catch(() => {});
    throw new ApiError("This file was rejected by security scanning and was not stored.", STATUS_CODES.BAD_REQUEST);
  }
  if (result.status === "SCAN_FAILED") {
    throw new ApiError("Document scanning is temporarily unavailable. Please try again shortly.", STATUS_CODES.SERVER_ERROR);
  }
}

const wrap =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req as AuthRequest, res).catch((err) => {
      if (err instanceof ApiError) return next(err);
      console.error("[astrologer] unexpected error:", err);
      next(new ApiError("Something went wrong. Please try again.", STATUS_CODES.SERVER_ERROR));
    });

const wrapAstrologer =
  (fn: (req: AstrologerRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req as AstrologerRequest, res).catch((err) => {
      if (err instanceof ApiError) return next(err);
      console.error("[astrologer] unexpected error:", err);
      next(new ApiError("Something went wrong. Please try again.", STATUS_CODES.SERVER_ERROR));
    });

export function createAstrologerRouter(): Router {
  const router = Router();
  router.use(noStore, createRateLimiter({ windowMs: 60_000, max: 60 }), auth("USER"));

  router.get(
    "/config",
    wrap(async (_req, res) => sendResponse(res, true, await svc.getPublicConfig())),
  );

  router.get(
    "/application",
    wrap(async (req, res) => {
      const app = await svc.getLatestApplicationForUser(req.user!.id);
      sendResponse(res, true, app ? svc.toApplicantSafe(app) : null);
    }),
  );

  router.post(
    "/application",
    wrap(async (req, res) => {
      const app = await svc.startOrContinueDraft(req.user!.id);
      sendResponse(res, true, svc.toApplicantSafe(app), "Application ready", STATUS_CODES.CREATED);
    }),
  );

  router.patch(
    "/application",
    wrap(async (req, res) => {
      const app = await svc.updateDraftFields(req.user!.id, req.body ?? {});
      sendResponse(res, true, svc.toApplicantSafe(app), "Application updated");
    }),
  );

  router.put(
    "/application/specialties",
    wrap(async (req, res) => {
      const items = Array.isArray(req.body?.specialties) ? req.body.specialties : [];
      const app = await svc.setSpecialties(req.user!.id, items);
      sendResponse(res, true, svc.toApplicantSafe(app), "Specialties updated");
    }),
  );

  router.post(
    "/application/agreements",
    wrap(async (req, res) => {
      const items = Array.isArray(req.body?.agreements) ? req.body.agreements : [];
      await svc.acceptAgreements(req.user!.id, items, req.ip ?? null);
      sendResponse(res, true, { accepted: true }, "Agreements recorded");
    }),
  );

  router.post(
    "/application/photo",
    uploadSingleImage,
    wrap(async (req, res) => {
      const file = (req as Request & { file?: { buffer: Buffer } }).file;
      if (!file) throw new ApiError("Select a profile photograph to upload", STATUS_CODES.BAD_REQUEST);
      const uploaded = await uploadImageBufferWithRetry(file.buffer, PROFILE_PHOTO_FOLDER);
      try {
        await svc.setProfilePhoto(req.user!.id, uploaded.url, uploaded.publicId);
      } catch (err) {
        void deleteImageByPublicId(uploaded.publicId).catch((e) => console.error("[astrologer] cleanup failed for orphaned photo:", uploaded.publicId, e));
        throw err;
      }
      sendResponse(res, true, { profilePhotoUrl: uploaded.url }, "Profile photograph updated");
    }),
  );

  router.delete(
    "/application/photo",
    wrap(async (req, res) => {
      const app = await svc.getLatestApplicationForUser(req.user!.id);
      const publicId = (app as any)?.profilePhotoPublicId as string | null | undefined;
      await svc.setProfilePhoto(req.user!.id, null, null);
      if (publicId) void deleteImageByPublicId(publicId).catch((e) => console.error("[astrologer] failed to remove profile photo:", e));
      sendResponse(res, true, { removed: true }, "Profile photograph removed");
    }),
  );

  router.post(
    "/application/documents",
    uploadSingleDocument,
    wrap(async (req, res) => {
      const file = (req as Request & { file?: { buffer: Buffer; mimetype: string; originalname: string; size: number } }).file;
      if (!file) throw new ApiError("Select a document to upload", STATUS_CODES.BAD_REQUEST);
      const requirementId = typeof req.body?.requirementId === "string" && req.body.requirementId ? req.body.requirementId : null;

      if (!matchesDeclaredType(file.buffer, file.mimetype)) {
        throw new ApiError("The file's content does not match its declared type.", STATUS_CODES.BAD_REQUEST);
      }

      const app = await svc.getLatestApplicationForUser(req.user!.id);
      if (!app) throw new ApiError("No astrologer application found. Start one first.", STATUS_CODES.NOT_FOUND);

      const previous = await svc.assertDocumentReplaceable(app.id, app.status, requirementId);

      let scanStatus: "CLEAN" | "SKIPPED";
      const scanningEnabled = await isDocumentScanningEnabled();
      if (scanningEnabled) {
        const result = await scanBuffer(file.buffer);
        if (result.status === "INFECTED") {
          void writeAudit(req, { action: "astrologer.document.infected_upload_blocked", entityType: "AstrologerApplication", entityId: app.id, summary: "An uploaded document was blocked after testing positive for malware.", metadata: { detail: result.detail } }).catch(() => {});
          throw new ApiError("This file was rejected by security scanning and was not stored.", STATUS_CODES.BAD_REQUEST);
        }
        if (result.status === "SCAN_FAILED") {
          throw new ApiError("Document scanning is temporarily unavailable. Please try again shortly.", STATUS_CODES.SERVER_ERROR);
        }
        scanStatus = "CLEAN";
      } else {
        scanStatus = "SKIPPED";
      }

      const uploaded = await uploadPrivateDocumentBuffer(file.buffer, DOCUMENT_FOLDER, file.mimetype);
      let saved;
      try {
        saved = await svc.recordDocumentUpload({
          applicationId: app.id,
          requirementId,
          previousCurrentId: previous?.id ?? null,
          fileName: file.originalname.slice(0, 200),
          mimeType: file.mimetype,
          sizeBytes: file.size,
          storagePublicId: uploaded.publicId,
          storageResourceType: uploaded.resourceType,
          scanStatus,
        });
      } catch (err) {
        void deletePrivateDocument(uploaded.publicId, uploaded.resourceType).catch((e) => console.error("[astrologer] cleanup failed for orphaned document:", uploaded.publicId, e));
        throw err;
      }
      if (previous?.verificationStatus === "RESUBMISSION_REQUIRED") {
        void sendAstrologerAdminAlertEmail(
          "Astrologer document resubmitted",
          "A requested document was resubmitted",
          `${app.displayName ?? app.fullLegalName ?? "An applicant"} (${app.email ?? "no email on file"}) resubmitted "${saved.fileName}" after a resubmission request.`,
          app.id,
        ).catch(() => {});
      }
      sendResponse(
        res,
        true,
        { id: saved.id, requirementId: saved.requirementId, fileName: saved.fileName, version: saved.version, verificationStatus: saved.verificationStatus },
        "Document uploaded",
        STATUS_CODES.CREATED,
      );
    }),
  );

  router.delete(
    "/application/documents/:id",
    wrap(async (req, res) => {
      const removed = await svc.removeExtraDocument(req.user!.id, String(req.params.id));
      if (removed.storagePublicId) {
        void deletePrivateDocument(removed.storagePublicId, removed.storageResourceType as "image" | "raw").catch((e) => console.error("[astrologer] failed to purge removed document:", e));
      }
      sendResponse(res, true, { removed: true }, "Document removed");
    }),
  );

  router.post(
    "/application/submit",
    wrap(async (req, res) => {
      const app = await svc.submitApplication(req.user!.id);
      sendResponse(res, true, { status: app.status, submittedAt: app.submittedAt }, "Application submitted");
    }),
  );

  router.post(
    "/application/withdraw",
    wrap(async (req, res) => {
      const app = await svc.withdrawApplication(req.user!.id);
      sendResponse(res, true, { status: app.status }, "Application withdrawn");
    }),
  );

  // ── Astrologer workspace — only reachable once approved (requireAstrologer
  // re-checks role + active account + not-suspended on every request, live, no
  // caching). A 403 here is how the frontend tells "not an astrologer" apart from
  // a real error — see features/astrologer/workspace/hooks.ts's useAstrologerAccess().
  router.get(
    "/profile",
    requireAstrologer,
    wrapAstrologer(async (req, res) => sendResponse(res, true, await svc.getOwnAstrologerProfile(req.user!.id))),
  );

  router.patch(
    "/profile",
    requireAstrologer,
    wrapAstrologer(async (req, res) => {
      const profile = await svc.updateOwnAstrologerProfile(req.user!.id, req.body ?? {});
      sendResponse(res, true, profile, "Profile updated");
    }),
  );

  // ── Payout details (manual KYC) ────────────────────────────────────────────
  router.get(
    "/payout",
    requireAstrologer,
    wrapAstrologer(async (req, res) => sendResponse(res, true, await payoutSvc.getOwnPayout(req.astrologerProfileId!))),
  );

  router.post(
    "/payout",
    requireAstrologer,
    uploadPayoutDocuments,
    wrapAstrologer(async (req, res) => {
      if (!isFieldCryptoConfigured()) {
        console.error("[astrologer] PAYOUT_ENCRYPTION_KEY missing or invalid — payout submission refused");
        throw new ApiError(PAYOUT_UNAVAILABLE, STATUS_CODES.SERVICE_UNAVAILABLE);
      }
      const profileId = req.astrologerProfileId!;
      // Everything that can be checked without side effects runs first: nothing is scanned,
      // uploaded or written until the whole submission is known to be acceptable.
      const files = checkPayoutFiles((req as Request & { files?: Record<string, UploadedPayoutFile[]> }).files);
      const input = validatePayoutInput(req.body ?? {});
      planSubmission(await payoutSvc.getPayoutState(profileId));
      await scanPayoutFile(req, files.panCard, profileId);
      await scanPayoutFile(req, files.bankProof, profileId);

      const uploaded: { publicId: string; resourceType: "image" | "raw" }[] = [];
      let result;
      try {
        const pan = await uploadPrivateDocumentBuffer(files.panCard.buffer, PAYOUT_FOLDER, files.panCard.mimetype);
        uploaded.push(pan);
        const proof = await uploadPrivateDocumentBuffer(files.bankProof.buffer, PAYOUT_FOLDER, files.bankProof.mimetype);
        uploaded.push(proof);
        result = await payoutSvc.submitPayout(
          profileId,
          input,
          {
            panCard: { ...pan, fileName: files.panCard.originalname },
            bankProof: { ...proof, fileName: files.bankProof.originalname },
          },
          req.ip ?? null,
        );
      } catch (err) {
        for (const u of uploaded) {
          void deletePrivateDocument(u.publicId, u.resourceType).catch((e) => console.error("[astrologer] cleanup failed for orphaned payout document:", u.publicId, e));
        }
        throw err;
      }

      const profile = await svc.getOwnAstrologerProfile(req.user!.id);
      void sendAstrologerAdminAlertEmail(
        result.kind === "PENDING_CHANGE" ? "Astrologer payout details change requested" : "Astrologer payout details submitted",
        result.kind === "PENDING_CHANGE" ? "Payout details change awaiting review" : "Payout details awaiting review",
        `${profile.displayName} has submitted payout details for manual verification.`,
        profile.applicationId,
        `/admin/astrologers/payouts/${result.id}`,
      ).catch(() => {});
      sendResponse(res, true, result, "Payout details submitted for review", STATUS_CODES.CREATED);
    }),
  );

  router.patch(
    "/profile/publish",
    requireAstrologer,
    wrapAstrologer(async (req, res) => {
      const profile = await svc.setOwnPublication(req.user!.id, Boolean(req.body?.isPublished));
      sendResponse(res, true, profile, profile.isPublished ? "Profile published" : "Profile unpublished");
    }),
  );

  router.post(
    "/profile/photo",
    requireAstrologer,
    uploadSingleImage,
    wrapAstrologer(async (req, res) => {
      const file = (req as Request & { file?: { buffer: Buffer } }).file;
      if (!file) throw new ApiError("Select a profile photograph to upload", STATUS_CODES.BAD_REQUEST);
      const existing = await svc.getOwnAstrologerProfile(req.user!.id);
      const uploaded = await uploadImageBufferWithRetry(file.buffer, PROFILE_PHOTO_FOLDER);
      let profile;
      try {
        profile = await svc.setOwnProfilePhoto(req.user!.id, uploaded.url, uploaded.publicId);
      } catch (err) {
        void deleteImageByPublicId(uploaded.publicId).catch((e) => console.error("[astrologer] cleanup failed for orphaned photo:", uploaded.publicId, e));
        throw err;
      }
      if (existing.profilePhotoPublicId) {
        void deleteImageByPublicId(existing.profilePhotoPublicId).catch((e) => console.error("[astrologer] failed to remove previous profile photo:", e));
      }
      sendResponse(res, true, profile, "Profile photograph updated");
    }),
  );

  return router;
}

export default createAstrologerRouter;
