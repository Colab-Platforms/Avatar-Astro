import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";

/** Pure rules for an astrologer's payout-details lifecycle. No database access here. */

export type PayoutStatus = "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED";

export interface PayoutRowLite {
  id: string;
  status: "PENDING" | "VERIFIED" | "REJECTED";
  isCurrent: boolean;
  submittedAt: Date;
  rejectionReason: string | null;
}

export interface PayoutState<R extends PayoutRowLite = PayoutRowLite> {
  status: PayoutStatus;
  current: R | null;
  /** A change requested after verification (PENDING or REJECTED). Never alters `status`. */
  pendingChange: R | null;
}

export function derivePayoutState<R extends PayoutRowLite>(rows: R[]): PayoutState<R> {
  const current = rows.find((r) => r.isCurrent) ?? null;
  if (!current) return { status: "NOT_SUBMITTED", current: null, pendingChange: null };
  let pendingChange: R | null = null;
  if (current.status === "VERIFIED") {
    const newer = rows
      .filter((r) => !r.isCurrent && r.status !== "VERIFIED" && r.submittedAt.getTime() > current.submittedAt.getTime())
      .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
    pendingChange = newer[0] ?? null;
  }
  return { status: current.status, current, pendingChange };
}

export type SubmissionKind = "BECOMES_CURRENT" | "PENDING_CHANGE";

export function planSubmission(state: PayoutState): SubmissionKind {
  if (state.status === "PENDING" || state.pendingChange?.status === "PENDING") {
    throw new ApiError("Your payout details are already under review.", STATUS_CODES.CONFLICT);
  }
  return state.status === "VERIFIED" ? "PENDING_CHANGE" : "BECOMES_CURRENT";
}

/** Already-published profiles keep their one-time pass until they unpublish; demo rows are exempt. */
export function canPublish(profile: { isPublished: boolean; isDemo: boolean }, status: PayoutStatus): boolean {
  return profile.isPublished || profile.isDemo || status === "VERIFIED";
}
