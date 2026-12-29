// Why a person needs to look at an order. Worked out from stored facts, so a solved problem clears by itself. A person can also
// close a flag: the same fact then stays quiet, and only a new fact raises it again.
import type { SubscriptionOrder } from "@prisma/client";
import { isFullyRefunded, mainPayment, refundTotals, type PaymentWithRefunds } from "./refunds.js";

export const REVIEW_LABEL = {
  PAYMENT_MISMATCH: "payment that does not match", DUPLICATE_PAYMENT: "extra payment", OVER_PURCHASE_LIMIT: "over the purchase limit", DISPUTE: "dispute", REFUND_AFTER_DISPATCH: "refund after sending",
  PARTIAL_REFUND: "partial refund", REFUND_FAILED: "refund failed", PAYMENT_NOT_CAPTURED: "payment not captured", CHECK_FAILED: "could not check the payment", ACTIVATION_FAILED: "activation failed",
} as const;
export type ReviewReason = keyof typeof REVIEW_LABEL;
export interface Flag { reason: ReviewReason; detail: string | null }

type Reviewed = Pick<SubscriptionOrder, "paymentState" | "activationState" | "reviewReason" | "reviewDetail" | "reviewClosed"> & { payments: PaymentWithRefunds[] };

/** One key per fact. A stored mismatch can hold several facts, one on each line. */
export const flagKeys = (f: Flag) => (f.detail ?? "").split("\n").map((line) => `${f.reason}:${line}`);
const isClosed = (o: Pick<Reviewed, "reviewClosed">, f: Flag) => flagKeys(f).every((k) => o.reviewClosed.includes(k));

const extraFlag = (p: PaymentWithRefunds): Flag => ({ reason: "DUPLICATE_PAYMENT", detail: `Extra payment: ${p.providerPaymentId}` });
/** Captured payments beyond the one that counted, not given back in full and not yet settled by a person. */
export const openExtras = (o: Pick<Reviewed, "payments" | "reviewClosed">) => o.payments.filter((p) => p.duplicateOfId && !isFullyRefunded(p) && !isClosed(o, extraFlag(p)));

/** Flags that say how the work itself is going. Nothing in the payments repeats them, so the stored one is the only record. */
const holdsNow = (o: Reviewed) =>
  o.reviewReason === "PAYMENT_MISMATCH" || (o.reviewReason === "ACTIVATION_FAILED" ? o.activationState === "PENDING" : (o.reviewReason === "CHECK_FAILED" || o.reviewReason === "PAYMENT_NOT_CAPTURED") && o.paymentState === "AWAITING");
export const isStoredOnly = (reason: string) => ["PAYMENT_MISMATCH", "ACTIVATION_FAILED", "CHECK_FAILED", "PAYMENT_NOT_CAPTURED"].includes(reason);

/** Everything a person still has to settle, the most important first. */
export function flagsOf(o: Reviewed): Flag[] {
  const stored: Flag | null = o.reviewReason && holdsNow(o) ? { reason: o.reviewReason as ReviewReason, detail: o.reviewDetail } : null;
  const main = mainPayment(o);
  const { processedPaise } = refundTotals(main);
  const full = isFullyRefunded(main);
  const refunds = o.payments.flatMap((p) => p.refunds);
  const facts: Flag[] = [
    ...openExtras(o).map(extraFlag),
    ...(o.activationState === "DUPLICATE_REVIEW" ? [{ reason: "OVER_PURCHASE_LIMIT", detail: null } as const] : []),
    // A lost dispute is news even if the dispute itself was already closed here.
    ...refunds.filter((r) => r.kind === "DISPUTE" && !["won", "closed"].includes(r.providerStatus)).map((r) => ({ reason: "DISPUTE", detail: `Dispute ${r.providerDisputeId}${r.providerStatus === "lost" ? " lost" : ""}` }) as const),
    ...(full && o.activationState === "ACTIVE" ? [{ reason: "REFUND_AFTER_DISPATCH", detail: null } as const] : []),
    ...(!full && processedPaise > 0 ? [{ reason: "PARTIAL_REFUND", detail: `${processedPaise} of ${main.amountPaise} paise refunded` } as const] : []),
    ...(full ? [] : refunds.filter((r) => r.kind === "REFUND" && r.providerStatus === "failed").map((r) => ({ reason: "REFUND_FAILED", detail: `Refund ${r.providerRefundId}` }) as const)),
  ];
  const open = facts.filter((f) => !isClosed(o, f));
  return stored?.reason === "PAYMENT_MISMATCH" ? [stored, ...open] : stored ? [...open, stored] : open;
}

/** Money is moving or in question, so the parcel must not leave yet. */
export function heldBy(o: Reviewed): "REFUND_PENDING" | "PARTIAL_REFUND" | "DISPUTE" | null {
  if (refundTotals(mainPayment(o)).pending) return "REFUND_PENDING";
  const flags = flagsOf(o).map((f) => f.reason);
  return flags.includes("DISPUTE") ? "DISPUTE" : flags.includes("PARTIAL_REFUND") ? "PARTIAL_REFUND" : null;
}
