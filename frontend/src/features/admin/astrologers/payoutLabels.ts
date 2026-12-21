import type { PayoutRowStatus, PayoutStatus } from "./types";

export const PAYOUT_TONE: Record<PayoutRowStatus, "warn" | "good" | "bad"> = { PENDING: "warn", VERIFIED: "good", REJECTED: "bad" };
export const PAYOUT_LABEL: Record<PayoutStatus, string> = { NOT_SUBMITTED: "Not submitted", PENDING: "Awaiting review", VERIFIED: "Verified", REJECTED: "Rejected" };
export const PUBLISH_BLOCKED_ADMIN = "This astrologer's payout details are not verified yet.";
