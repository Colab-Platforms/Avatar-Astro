import prisma from "@root/prisma.js";
import type { Prisma, AstrologerPayoutAccount } from "@prisma/client";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { encryptField, decryptField, isFieldCryptoConfigured } from "@/utils/fieldCrypto.js";
import { getSignedDocumentUrl } from "@/config/cloudinary.js";
import { maskTail, type PayoutInput } from "./payout.validation.js";
import { canPublish, derivePayoutState, planSubmission, type PayoutState, type PayoutStatus, type SubmissionKind } from "./payout.state.js";

type Db = Prisma.TransactionClient | typeof prisma;

export interface StoredFile {
  publicId: string;
  resourceType: "image" | "raw";
  fileName: string;
}

export const PUBLISH_BLOCKED_ASTROLOGER = "Add your payout details and wait for them to be verified before publishing.";
export const PUBLISH_BLOCKED_ADMIN = "This astrologer's payout details are not verified yet.";

async function loadRows(profileId: string, db: Db = prisma): Promise<AstrologerPayoutAccount[]> {
  return db.astrologerPayoutAccount.findMany({ where: { astrologerProfileId: profileId }, orderBy: { submittedAt: "desc" } });
}

export async function getPayoutState(profileId: string, db: Db = prisma): Promise<PayoutState<AstrologerPayoutAccount>> {
  return derivePayoutState(await loadRows(profileId, db));
}

export async function getPayoutStatusForProfile(profileId: string, db: Db = prisma): Promise<PayoutStatus> {
  const current = await db.astrologerPayoutAccount.findFirst({ where: { astrologerProfileId: profileId, isCurrent: true }, select: { status: true } });
  return current?.status ?? "NOT_SUBMITTED";
}

/** Astrologer-facing view of a row: plain fields plus masks. Never encrypted values, storage ids or internal notes. */
function toMasked(r: AstrologerPayoutAccount) {
  return {
    id: r.id,
    status: r.status,
    accountHolderName: r.accountHolderName,
    accountNumberMasked: maskTail(r.accountNumberLast4),
    ifsc: r.ifsc,
    accountType: r.accountType,
    bankName: r.bankName,
    branchName: r.branchName,
    panMasked: maskTail(r.panLast4),
    nameOnPan: r.nameOnPan,
    gstinMasked: r.gstinLast4 ? maskTail(r.gstinLast4) : null,
    bankProofType: r.bankProofType,
    panCardFileName: r.panCardFileName,
    bankProofFileName: r.bankProofFileName,
    submittedAt: r.submittedAt,
    reviewedAt: r.reviewedAt,
    rejectionReason: r.rejectionReason,
  };
}
export type MaskedPayout = ReturnType<typeof toMasked>;

const summary = (r: AstrologerPayoutAccount) => ({ status: r.status, submittedAt: r.submittedAt, rejectionReason: r.rejectionReason });

export async function getOwnPayout(profileId: string) {
  const rows = await loadRows(profileId);
  const state = derivePayoutState(rows);
  return {
    status: state.status,
    current: state.current ? toMasked(state.current) : null,
    pendingChange: state.pendingChange ? summary(state.pendingChange) : null,
    history: rows.map(summary),
  };
}

export async function submitPayout(
  profileId: string,
  input: PayoutInput,
  files: { panCard: StoredFile; bankProof: StoredFile },
  ip: string | null,
): Promise<{ id: string; status: "PENDING"; kind: SubmissionKind }> {
  const data = {
    astrologerProfileId: profileId,
    accountHolderName: input.accountHolderName,
    accountNumberEnc: encryptField(input.accountNumber),
    accountNumberLast4: input.accountNumber.slice(-4),
    ifsc: input.ifsc,
    accountType: input.accountType,
    bankName: input.bankName,
    branchName: input.branchName,
    panEnc: encryptField(input.pan),
    panLast4: input.pan.slice(-4),
    nameOnPan: input.nameOnPan,
    gstinEnc: input.gstin ? encryptField(input.gstin) : null,
    gstinLast4: input.gstin ? input.gstin.slice(-4) : null,
    panCardPublicId: files.panCard.publicId,
    panCardResourceType: files.panCard.resourceType,
    panCardFileName: files.panCard.fileName.slice(0, 200),
    bankProofType: input.bankProofType,
    bankProofPublicId: files.bankProof.publicId,
    bankProofResourceType: files.bankProof.resourceType,
    bankProofFileName: files.bankProof.fileName.slice(0, 200),
    declarationAcceptedAt: new Date(),
    declarationIp: ip,
  };
  try {
    return await prisma.$transaction(async (tx) => {
      // Serialise concurrent submissions for the same profile.
      await tx.$queryRaw`SELECT id FROM astrologer_profiles WHERE id = ${profileId} FOR UPDATE`;
      const kind = planSubmission(await getPayoutState(profileId, tx));
      if (kind === "BECOMES_CURRENT") {
        await tx.astrologerPayoutAccount.updateMany({ where: { astrologerProfileId: profileId, isCurrent: true }, data: { isCurrent: false } });
      }
      const row = await tx.astrologerPayoutAccount.create({ data: { ...data, isCurrent: kind === "BECOMES_CURRENT" } });
      return { id: row.id, status: "PENDING" as const, kind };
    });
  } catch (err: any) {
    if (err?.code === "P2002" || err?.code === "23505") {
      throw new ApiError("Your payout details are already under review.", STATUS_CODES.CONFLICT);
    }
    throw err;
  }
}

/** The publish gate, shared by the astrologer's own publish and the SUPERADMIN publish. */
export async function assertPayoutVerifiedForPublish(
  profile: { id: string; isPublished: boolean; isDemo: boolean },
  who: "ASTROLOGER" | "ADMIN",
  db: Db = prisma,
): Promise<void> {
  if (profile.isPublished || profile.isDemo) return;
  if (canPublish(profile, await getPayoutStatusForProfile(profile.id, db))) return;
  throw new ApiError(who === "ADMIN" ? PUBLISH_BLOCKED_ADMIN : PUBLISH_BLOCKED_ASTROLOGER, STATUS_CODES.CONFLICT);
}

const PROFILE_SELECT = { id: true, displayName: true, slug: true, applicationId: true, userId: true } as const;

/** A row is a "change" when it is not current while a verified current row exists that it was submitted after. */
async function isChangeRow(row: AstrologerPayoutAccount, db: Db = prisma): Promise<boolean> {
  if (row.isCurrent) return false;
  const current = await db.astrologerPayoutAccount.findFirst({ where: { astrologerProfileId: row.astrologerProfileId, isCurrent: true } });
  return Boolean(current && current.status === "VERIFIED" && row.submittedAt > current.submittedAt);
}

export async function listPayoutsForAdmin(filters: { status?: "PENDING" | "VERIFIED" | "REJECTED"; page: number; pageSize: number }) {
  const where: Prisma.AstrologerPayoutAccountWhereInput = { status: filters.status ?? "PENDING" };
  const [rows, total] = await Promise.all([
    prisma.astrologerPayoutAccount.findMany({
      where,
      orderBy: { submittedAt: "desc" },
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
      include: { profile: { select: PROFILE_SELECT } },
    }),
    prisma.astrologerPayoutAccount.count({ where }),
  ]);
  const items = await Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      status: r.status,
      isCurrent: r.isCurrent,
      isChange: await isChangeRow(r),
      submittedAt: r.submittedAt,
      profile: { id: r.profile.id, displayName: r.profile.displayName, slug: r.profile.slug, applicationId: r.profile.applicationId },
    })),
  );
  return { items, total };
}

const PAYOUT_UNAVAILABLE = "Payout details are temporarily unavailable. Please try again later.";

/** Decrypts for admin review; a missing or wrong key is a 503 with a clear server log, never a generic 500. */
function decryptForAdmin(stored: string): string {
  if (!isFieldCryptoConfigured()) {
    console.error("[payout] PAYOUT_ENCRYPTION_KEY missing or invalid — cannot decrypt payout details");
    throw new ApiError(PAYOUT_UNAVAILABLE, STATUS_CODES.SERVICE_UNAVAILABLE);
  }
  try {
    return decryptField(stored);
  } catch {
    console.error("[payout] payout details could not be decrypted — PAYOUT_ENCRYPTION_KEY does not match the stored data");
    throw new ApiError(PAYOUT_UNAVAILABLE, STATUS_CODES.SERVICE_UNAVAILABLE);
  }
}

export async function getPayoutForAdmin(id: string, opts: { signUrl?: (publicId: string, resourceType: "image" | "raw") => string } = {}) {
  const sign = opts.signUrl ?? getSignedDocumentUrl;
  const row = await prisma.astrologerPayoutAccount.findUnique({ where: { id }, include: { profile: { select: PROFILE_SELECT } } });
  if (!row) throw new ApiError("Payout submission not found.", STATUS_CODES.NOT_FOUND);
  const history = await prisma.astrologerPayoutAccount.findMany({
    where: { astrologerProfileId: row.astrologerProfileId },
    orderBy: { submittedAt: "desc" },
    select: { id: true, status: true, isCurrent: true, submittedAt: true, reviewedAt: true, rejectionReason: true },
  });
  return {
    id: row.id,
    status: row.status,
    isCurrent: row.isCurrent,
    isChange: await isChangeRow(row),
    accountHolderName: row.accountHolderName,
    accountNumber: decryptForAdmin(row.accountNumberEnc),
    ifsc: row.ifsc,
    accountType: row.accountType,
    bankName: row.bankName,
    branchName: row.branchName,
    pan: decryptForAdmin(row.panEnc),
    nameOnPan: row.nameOnPan,
    gstin: row.gstinEnc ? decryptForAdmin(row.gstinEnc) : null,
    bankProofType: row.bankProofType,
    panCardFileName: row.panCardFileName,
    bankProofFileName: row.bankProofFileName,
    panCardUrl: sign(row.panCardPublicId, row.panCardResourceType as "image" | "raw"),
    bankProofUrl: sign(row.bankProofPublicId, row.bankProofResourceType as "image" | "raw"),
    declarationAcceptedAt: row.declarationAcceptedAt,
    submittedAt: row.submittedAt,
    reviewedAt: row.reviewedAt,
    rejectionReason: row.rejectionReason,
    reviewNotes: row.reviewNotes,
    profile: { id: row.profile.id, displayName: row.profile.displayName, slug: row.profile.slug, applicationId: row.profile.applicationId },
    history,
  };
}

const ALREADY_REVIEWED = "This submission has already been reviewed.";

export async function verifyPayout(id: string, reviewerId: string): Promise<{ profileId: string; userId: string; isChange: boolean }> {
  return prisma.$transaction(async (tx) => {
    const row = await tx.astrologerPayoutAccount.findUnique({ where: { id }, include: { profile: { select: { userId: true } } } });
    if (!row) throw new ApiError("Payout submission not found.", STATUS_CODES.NOT_FOUND);
    const isChange = await isChangeRow(row, tx);
    const claimed = await tx.astrologerPayoutAccount.updateMany({
      where: { id, status: "PENDING" },
      data: { status: "VERIFIED", reviewedById: reviewerId, reviewedAt: new Date(), rejectionReason: null },
    });
    if (claimed.count === 0) throw new ApiError(ALREADY_REVIEWED, STATUS_CODES.CONFLICT);
    if (!row.isCurrent) {
      await tx.astrologerPayoutAccount.updateMany({ where: { astrologerProfileId: row.astrologerProfileId, isCurrent: true }, data: { isCurrent: false } });
      await tx.astrologerPayoutAccount.update({ where: { id }, data: { isCurrent: true } });
    }
    return { profileId: row.astrologerProfileId, userId: row.profile.userId, isChange };
  });
}

export async function rejectPayout(id: string, reviewerId: string, reason: string, notes?: string | null): Promise<{ profileId: string; userId: string; reason: string }> {
  const cleanReason = typeof reason === "string" ? reason.trim() : "";
  if (!cleanReason || cleanReason.length > 500) throw new ApiError("Give a reason for rejecting (up to 500 characters).", STATUS_CODES.BAD_REQUEST);
  const cleanNotes = typeof notes === "string" && notes.trim() ? notes.trim() : null;
  if (cleanNotes && cleanNotes.length > 1000) throw new ApiError("Internal notes must be at most 1000 characters.", STATUS_CODES.BAD_REQUEST);
  const row = await prisma.astrologerPayoutAccount.findUnique({ where: { id }, include: { profile: { select: { userId: true } } } });
  if (!row) throw new ApiError("Payout submission not found.", STATUS_CODES.NOT_FOUND);
  const claimed = await prisma.astrologerPayoutAccount.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "REJECTED", reviewedById: reviewerId, reviewedAt: new Date(), rejectionReason: cleanReason, reviewNotes: cleanNotes },
  });
  if (claimed.count === 0) throw new ApiError(ALREADY_REVIEWED, STATUS_CODES.CONFLICT);
  return { profileId: row.astrologerProfileId, userId: row.profile.userId, reason: cleanReason };
}

export async function countPendingPayouts(): Promise<number> {
  return prisma.astrologerPayoutAccount.count({ where: { status: "PENDING" } });
}
