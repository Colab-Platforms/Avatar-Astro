import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { loadRazorpayScript } from "@/features/wallet/hooks/useWallet";
import { orderKey, orderPath, subscriptionApi, type CheckoutSession, type CheckoutStart, type CustomerOrder, type PaymentProof } from "./api";

interface RazorpayWindow { Razorpay: new (options: object) => { open: () => void } }

/**
 * Resolves with Razorpay's proof when the customer paid, or "closed" when they close the window. Neither settles anything: only
 * the server decides whether an order is paid. A failed attempt does not end it, because Razorpay lets the customer try again.
 */
async function openRazorpay(checkout: CheckoutSession, order: CustomerOrder): Promise<PaymentProof | "mock" | "closed"> {
  if (checkout.provider === "MOCK") return "mock";
  if (!checkout.keyId || !(await loadRazorpayScript())) throw new Error("We could not open the payment window. Check your connection and try again.");
  return new Promise((resolve) => {
    const { Razorpay } = window as unknown as RazorpayWindow;
    new Razorpay({
      key: checkout.keyId,
      order_id: checkout.providerOrderId,
      amount: checkout.amountPaise,
      currency: checkout.currency,
      timeout: checkout.timeoutSeconds,
      name: "MyBhagya",
      description: `${order.offer.title} (${order.orderNumber})`.slice(0, 250),
      prefill: { name: order.contact.name, email: order.contact.email, contact: `+91${order.contact.phone}` },
      theme: { color: "#54202e" },
      modal: { ondismiss: () => resolve("closed") },
      handler: ({ razorpay_payment_id, razorpay_order_id, razorpay_signature }: PaymentProof) => resolve({ razorpay_payment_id, razorpay_order_id, razorpay_signature }),
    }).open();
  });
}

/** Runs one checkout at a time: asks the server for the order, opens Razorpay, then shows the order page. */
export function useCheckout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  /** Returns the order if the customer closed the payment window, otherwise null. Rejects if checkout could not start. */
  const start = useCallback(async (request: () => Promise<CheckoutStart>): Promise<CustomerOrder | null> => {
    if (running.current) return null;
    running.current = true;
    setBusy(true);
    try {
      const { order, checkout } = await request();
      const result = checkout && (await openRazorpay(checkout, order));
      if (result === "closed") return order;
      let latest = order;
      if (result) {
        try {
          latest = await subscriptionApi.verify(order.id, result === "mock" ? null : result);
        } catch {
          // They may well have paid. The order page keeps asking, and the server hears from Razorpay directly as well.
          latest = { ...order, state: "VERIFYING" };
        }
      }
      queryClient.setQueryData(orderKey(order.id), latest);
      navigate(orderPath(order.id));
      return null;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, [navigate, queryClient]);

  return { start, busy };
}
