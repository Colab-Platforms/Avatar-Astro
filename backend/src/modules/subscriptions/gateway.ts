// The payment provider as offer purchases need it: every call has a time limit, and "could not ask" is always an error.
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { getPaymentProvider, mockPaymentProvider, type PaymentLookup, type PaymentProviderAdapter } from "@/modules/payment/payment.provider.js";
import { isMockPaymentsEnabled } from "@/modules/payment/mockPayments.js";

export type Gateway = PaymentProviderAdapter & PaymentLookup;
const TIMEOUT_MS = 10_000;

export function paymentGateway(): { provider: "RAZORPAY" | "MOCK"; api: Gateway } {
  const active = getPaymentProvider();
  if (active.isConfigured()) return { provider: "RAZORPAY", api: active as Gateway };
  if (isMockPaymentsEnabled()) return { provider: "MOCK", api: mockPaymentProvider };
  throw new ApiError("Payments are not available right now. Please try again later.", STATUS_CODES.SERVICE_UNAVAILABLE, { code: "PAYMENTS_UNAVAILABLE" });
}

/** Rejects if the provider has not answered in time. The request itself may still succeed there, so a timeout is "unknown". */
export async function inTime<T>(call: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([call, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("payment provider timed out")), TIMEOUT_MS); })]);
  } finally {
    clearTimeout(timer);
  }
}
