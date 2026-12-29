import type { PaymentOrder, PaymentRefund } from "@prisma/client";

export type PaymentWithRefunds = PaymentOrder & { refunds: PaymentRefund[] };

const FINAL = new Set(["processed", "failed", "won", "lost", "closed"]);
/** Events can arrive out of order: once something is final, an older "created" or "pending" must not reopen it. */
export const isStepBack = (from: string, to: string) => FINAL.has(from) && !FINAL.has(to);

/** Always added up from the stored refunds, so the order in which we heard about them does not matter. */
export function refundTotals(payment: PaymentWithRefunds): { processedPaise: number; pending: boolean } {
  const refunds = payment.refunds.filter((r) => r.kind === "REFUND");
  return {
    processedPaise: refunds.filter((r) => r.providerStatus === "processed").reduce((sum, r) => sum + r.amountPaise, 0),
    pending: refunds.some((r) => !FINAL.has(r.providerStatus)),
  };
}
export const isFullyRefunded = (p: PaymentWithRefunds) => refundTotals(p).processedPaise >= p.amountPaise;

export const mainPayment = <P extends { duplicateOfId: string | null }>(o: { payments: P[] }): P => o.payments.find((p) => !p.duplicateOfId)!;
/** Captured payments beyond the one that counted, not yet given back in full. */
export const openExtras = (o: { payments: PaymentWithRefunds[] }) => o.payments.filter((p) => p.duplicateOfId && !isFullyRefunded(p));
