import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSeo } from "@/hooks/useSeo";
import { AuthApiError } from "@/lib/authClient";
import { checkoutPath, orderKey, subscriptionApi, type OrderState, type PublicOffer } from "./api";
import { GIFT_ACTION, GIFT_STATUS, giftDetailsPath } from "./giftStatus";
import { fmtIst, fmtIstDate } from "./offer";
import { OfferCard } from "./OfferCard";
import { Notice, PageSkeleton, Panel, primaryButton, secondaryButton, SubscriptionPage, textLink } from "./ui";
import { useCheckout } from "./useCheckout";

/** Until the provider confirms, we do not know whether someone paid, so nothing here says that a payment is missing. */
const STATES: Record<OrderState, { title: string; text: string; canPay?: boolean; canCheck?: boolean; waiting?: boolean }> = {
  AWAITING_PAYMENT: { title: "Waiting for your payment", text: "If you have already paid, please do not pay again. Your bank can take a few minutes to confirm it.", canPay: true, canCheck: true, waiting: true },
  ATTEMPT_FAILED: { title: "Your last payment attempt did not go through", text: "You can try again. If your bank shows that the money was taken, press Check again first.", canPay: true, canCheck: true, waiting: true },
  VERIFYING: { title: "We are confirming your payment", text: "Please do not pay again. This usually takes a few minutes. We keep checking, so you can close this page.", canCheck: true, waiting: true },
  UNDER_REVIEW: { title: "We are looking into your payment", text: "The payment we received did not match this order, so our team will check it. Please do not pay again." },
  ABANDONED: { title: "This order was not completed", text: "If your bank shows that the money was taken, press Check again, or contact us with your order number.", canCheck: true },
  PAID_ACTIVATING: { title: "Payment received", text: "Thank you. We are setting up your subscription now.", waiting: true },
  ACTIVE: { title: "Your subscription is active", text: "Thank you for your purchase." },
  DUPLICATE_REVIEW: { title: "Your additional payment is under review", text: "We received this payment, but you had already bought this offer as many times as it allows. Our team will check it. Your earlier purchase is not affected." },
  REFUNDED: { title: "This order was refunded", text: "The full amount was refunded and the order is closed." },
};

/** Reads the stored state: every 3 seconds at first, then every 10, and not at all after about 5 minutes. */
const nextRead = (state: OrderState | undefined, reads: number) => (!state || !STATES[state].waiting || reads > 40 ? false : reads < 10 ? 3000 : 10_000);

export default function OrderStatusPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const { data: order, error, isPending, refetch } = useQuery({
    queryKey: orderKey(id),
    queryFn: () => subscriptionApi.order(id),
    retry: (count, err) => !(err instanceof AuthApiError && err.status === 404) && count < 1,
    refetchInterval: (q) => nextRead(q.state.data?.state, q.state.dataUpdateCount),
  });
  const { start, busy } = useCheckout();
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<{ text: string; newOffer?: PublicOffer; stop?: boolean } | null>(null);
  const notice = useRef<HTMLDivElement>(null);
  useEffect(() => { if (message) notice.current?.focus(); }, [message]);
  const state = order?.state;
  useEffect(() => { setMessage(null); }, [state]); // what we said about the previous state no longer applies
  useSeo({ title: "Your order | MyBhagya" });

  const pay = async () => {
    if (busy) return;
    setMessage(null);
    try {
      const closed = await start(() => subscriptionApi.resume(id));
      if (closed) setMessage({ text: "You closed the payment window. If your bank shows that the money was taken, please do not pay again." });
    } catch (err) {
      const data = (err instanceof AuthApiError && err.data) || {};
      setMessage({
        text: err instanceof Error ? err.message : "Something went wrong. Please try again.",
        newOffer: data.code === "OFFER_CHANGED" ? (data.offer as PublicOffer) : undefined,
        stop: ["OFFER_CHANGED", "OFFER_UNAVAILABLE", "ORDER_REPLACED", "PAYMENT_UNRESOLVED"].includes(String(data.code)),
      });
    }
  };

  const check = async () => {
    if (checking) return;
    setChecking(true);
    setMessage(null);
    try {
      const latest = await subscriptionApi.check(id);
      queryClient.setQueryData(orderKey(id), latest);
      if (latest.state === state) setMessage({ text: "No answer yet. We will keep checking, so you can come back later." });
    } catch {
      setMessage({ text: "We could not check just now. Your order is safe. Please try again in a moment." });
    } finally {
      setChecking(false);
    }
  };

  if (isPending) return <SubscriptionPage title="Your order"><PageSkeleton /></SubscriptionPage>;
  if (!order) {
    const missing = error instanceof AuthApiError && error.status === 404;
    return (
      <SubscriptionPage title={missing ? "We could not find this order" : "We could not load your order"}>
        <p className="mt-3 text-home-muted">{missing ? "Check that you are signed in to the account you used to buy it." : "Your order is safe. Check your connection and try again."}</p>
        {!missing && <button type="button" onClick={() => void refetch()} className={`${primaryButton} mt-5`}>Try again</button>}
      </SubscriptionPage>
    );
  }

  const view = STATES[order.state];
  return (
    <SubscriptionPage title="Your order">
      <p className="mt-2 text-home-muted">Order <strong className="font-semibold text-home-ink">{order.orderNumber}</strong>, placed {fmtIst(order.createdAt)}</p>
      <p role="status" className="sr-only">{view.title}</p>
      <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <Panel title={view.title}>
          <div className="mt-3">
            {message && <Notice ref={notice}><p>{message.text}</p>{message.newOffer && <Link to={checkoutPath(message.newOffer.slug)} className={textLink}>See the new details</Link>}</Notice>}
            {!message?.stop && <p className="text-sm leading-relaxed text-home-muted">{view.text}</p>}
            {order.state === "ACTIVE" && order.subscription && <p className="mt-3 text-sm leading-relaxed text-home-ink">Your subscription runs from {fmtIstDate(order.subscription.startsAt)} until {fmtIstDate(order.subscription.endsAt)}.</p>}
            {order.state === "ACTIVE" && order.giftStatus && <p className="mt-3 text-sm leading-relaxed text-home-muted">{order.giftStatus === "NEEDS_DETAILS" ? "Next, we need a few details to prepare your gifts." : `${GIFT_STATUS[order.giftStatus].title}.`}</p>}
            {order.extraPaymentUnderReview && <p className="mt-3 text-sm leading-relaxed text-home-muted">We also received an additional payment for this order. Our team is checking it, and you do not need to do anything.</p>}
            <div className="mt-4 flex flex-col gap-3 empty:hidden">
              {order.state === "ACTIVE" && order.giftStatus && (GIFT_ACTION[order.giftStatus]
                ? <Link to={giftDetailsPath(order.id)} className={primaryButton}>{GIFT_ACTION[order.giftStatus]}</Link>
                : <Link to="/dashboard/gifts" className={primaryButton}>Go to My Gifts</Link>)}
              {view.canPay && !message?.stop && <button type="button" onClick={() => void pay()} aria-disabled={busy} className={primaryButton}>Continue to payment</button>}
              {view.canCheck && <button type="button" onClick={() => void check()} aria-disabled={checking} className={secondaryButton}>Check again</button>}
            </div>
          </div>
        </Panel>
        <OfferCard title={order.offer.title} description={order.offer.description} pricePaise={order.amountPaise} compareAtPaise={null} plan={order.offer.plan} gifts={order.offer.gifts} endsAt={null} />
      </div>
    </SubscriptionPage>
  );
}
