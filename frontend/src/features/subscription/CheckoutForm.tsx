import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Loader2 } from "lucide-react";
import { AuthApiError } from "@/lib/authClient";
import type { AuthUser } from "@/features/auth/types";
import { offerKey, orderPath, subscriptionApi, type CurrentSubscription, type PublicOffer } from "./api";
import { fmtIstDate, formatPaise } from "./offer";
import { Notice, Panel, primaryButton, textLink } from "./ui";
import { useCheckout } from "./useCheckout";

type Field = "name" | "email" | "phone" | "terms";
type Errors = Partial<Record<Field, string>>;
type Message = { kind: "changed"; oldPricePaise: number } | { kind: "closed" | "checking"; orderId: string } | { kind: "stop" | "error"; text: string };

const inputClass = "mt-1 block w-full rounded-xl border border-home-gerua/25 bg-white px-3.5 py-2.5 text-[16px] text-home-ink focus:border-home-gold focus:outline-none focus:ring-2 focus:ring-home-gold/35 aria-[invalid=true]:border-[#9B2C1D]";
const mobileDigits = (v: string) => v.replace(/[\s()-]/g, "").replace(/^(?:\+91|0091|91(?=\d{10}$)|0)/, "");
/** Not randomUUID, which does not exist on plain http pages. */
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

/** `current` is null when we could not find out which subscriptions the customer already has. */
export function CheckoutForm({ offer, user, current }: { offer: PublicOffer; user: AuthUser; current: CurrentSubscription[] | null }) {
  const queryClient = useQueryClient();
  const { start, busy } = useCheckout();
  const [name, setName] = useState([user.firstName, user.lastName].filter(Boolean).join(" "));
  const [email, setEmail] = useState(user.email ?? "");
  const [phone, setPhone] = useState(user.phoneNo ?? "");
  // Acceptance and the retry key belong to the exact version on screen, so a changed offer starts again with neither.
  const [acceptedVersion, setAcceptedVersion] = useState<string | null>(null);
  const attempt = useRef({ versionId: "", key: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<Message | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const notice = useRef<HTMLDivElement>(null);

  useEffect(() => { if (message) notice.current?.focus(); }, [message]);

  const showErrors = (found: Errors) => {
    setErrors(found);
    const first = (["name", "email", "phone", "terms"] as const).find((f) => found[f]);
    if (first) form.current?.querySelector<HTMLElement>(`#checkout-${first}`)?.focus();
    return !!first;
  };

  const explain = (err: unknown): Message | null => {
    if (!(err instanceof AuthApiError)) return { kind: "error", text: err instanceof Error ? err.message : "Something went wrong. Please try again." };
    const data = err.data ?? {};
    if (data.fields) {
      const f = data.fields as Record<string, string>;
      if (showErrors({ name: f["contact.name"], email: f["contact.email"], phone: f["contact.phone"], terms: f.acceptedTerms })) return null;
    }
    if (data.code === "OFFER_CHANGED") {
      queryClient.setQueryData(offerKey(offer.slug), data.offer);
      return { kind: "changed", oldPricePaise: offer.pricePaise };
    }
    if (data.code === "PAYMENT_UNRESOLVED") return { kind: "checking", orderId: String(data.orderId) };
    if (data.code === "OFFER_UNAVAILABLE" || data.code === "PURCHASE_LIMIT") return { kind: "stop", text: err.message };
    return { kind: "error", text: err.message };
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const contact = { name: name.trim(), email: email.trim(), phone: mobileDigits(phone) };
    const found: Errors = {};
    if (contact.name.length < 2) found.name = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email)) found.email = "Enter a valid email address.";
    if (!/^[6-9]\d{9}$/.test(contact.phone)) found.phone = "Enter a 10-digit Indian mobile number.";
    if (acceptedVersion !== offer.versionId) found.terms = "Accept the terms to continue.";
    setMessage(null);
    if (showErrors(found)) return;
    if (attempt.current.versionId !== offer.versionId) attempt.current = { versionId: offer.versionId, key: newKey() };
    try {
      const closed = await start(() => subscriptionApi.create({ offerId: offer.id, versionId: offer.versionId, contact, acceptedTerms: true, idempotencyKey: attempt.current.key }));
      if (closed) setMessage({ kind: "closed", orderId: closed.id });
    } catch (err) {
      setMessage(explain(err));
    }
  };

  const field = (id: Exclude<Field, "terms">, label: string, value: string, set: (v: string) => void, props: object) => (
    <div>
      <label htmlFor={`checkout-${id}`} className="text-sm font-semibold">{label}</label>
      <input id={`checkout-${id}`} name={id} value={value} onChange={(e) => { set(e.target.value); setErrors((x) => ({ ...x, [id]: undefined })); }} aria-invalid={!!errors[id]} aria-describedby={errors[id] ? `checkout-${id}-error` : undefined} className={inputClass} {...props} />
      {errors[id] && <p id={`checkout-${id}-error`} className="mt-1 text-[13px] font-medium text-[#9B2C1D]">{errors[id]}</p>}
    </div>
  );

  const finished = message?.kind === "checking" || message?.kind === "stop";
  return (
    <Panel title="Your details">
      <div className="mt-3">
        {message && (
          <Notice ref={notice}>
            {message.kind === "changed" && <p>This offer has changed. {message.oldPricePaise !== offer.pricePaise && `The price is now ${formatPaise(offer.pricePaise)}. It was ${formatPaise(message.oldPricePaise)}. `}Nothing has been charged. Check the details, then accept the terms again.</p>}
            {message.kind === "closed" && <p>You closed the payment window. If your bank shows that the money was taken, do not pay again. <Link to={orderPath(message.orderId)} className={textLink}>See your order</Link></p>}
            {message.kind === "checking" && <p>We are still checking your earlier payment for this offer. Please do not pay again. <Link to={orderPath(message.orderId)} className={textLink}>See your order</Link></p>}
            {(message.kind === "stop" || message.kind === "error") && <p>{message.text}</p>}
          </Notice>
        )}
        {!finished && (
          <form ref={form} onSubmit={submit} noValidate className="space-y-4">
            <p className="text-sm leading-relaxed text-home-muted">We use these for your receipt and for questions about your order.</p>
            {field("name", "Full name", name, setName, { autoComplete: "name", maxLength: 80 })}
            {field("email", "Email", email, setEmail, { type: "email", autoComplete: "email", maxLength: 254 })}
            {field("phone", "Mobile number", phone, setPhone, { type: "tel", autoComplete: "tel", maxLength: 20 })}

            <div className="space-y-2">
              {offer.terms && <Policy title="Offer terms" text={offer.terms} />}
              {offer.shippingPolicy && <Policy title="Shipping" text={offer.shippingPolicy} />}
            </div>
            <div>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm">
                <input id="checkout-terms" type="checkbox" checked={acceptedVersion === offer.versionId} onChange={(e) => { setAcceptedVersion(e.target.checked ? offer.versionId : null); setErrors((x) => ({ ...x, terms: undefined })); }} aria-invalid={!!errors.terms} aria-describedby={errors.terms ? "checkout-terms-error" : undefined} className="h-5 w-5 shrink-0 accent-home-gerua focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-home-gold focus-visible:ring-offset-2" />
                {offer.shippingPolicy ? "I accept the offer terms and the shipping policy" : "I accept the offer terms"}
              </label>
              {errors.terms && <p id="checkout-terms-error" className="mt-1 text-[13px] font-medium text-[#9B2C1D]">{errors.terms}</p>}
            </div>

            <Overlap current={current} days={offer.plan.durationDays} />
            <button type="submit" aria-disabled={busy} className={`${primaryButton} w-full`}>
              {busy && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
              Pay {formatPaise(offer.pricePaise)}
            </button>
            <p className="text-[13px] leading-relaxed text-home-muted">
              One payment, taken securely by Razorpay. Your subscription starts when the payment is confirmed.
              {offer.gifts.length > 0 && " We will then ask for the details we need for your gifts."}
            </p>
          </form>
        )}
      </div>
    </Panel>
  );
}

/** Buying again is allowed, but it does not add days to a subscription that is still running. This has to be clear before paying. */
function Overlap({ current, days }: { current: CurrentSubscription[] | null; days: number }) {
  if (current?.length === 0) return null;
  return (
    <div className="space-y-1.5 rounded-xl border border-home-gold/50 bg-home-parchment px-4 py-3 text-sm leading-relaxed text-home-ink">
      {current ? (
        <>
          <p className="font-semibold">You already have a subscription</p>
          <ul>{current.map((s) => <li key={s.orderId} className="break-words">{s.planName}, active until {fmtIstDate(s.endsAt)}</li>)}</ul>
          <p>This is a separate one. If you pay today, it starts today and runs until {fmtIstDate(Date.now() + days * 86_400_000)}. It does not extend or change what you have.</p>
        </>
      ) : (
        <p>If you already have a subscription, this one does not extend or change it. It starts when your payment is confirmed.</p>
      )}
    </div>
  );
}

const Policy = ({ title, text }: { title: string; text: string }) => (
  <details className="group rounded-xl border border-home-line">
    <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-home-gold [&::-webkit-details-marker]:hidden">{title}<ChevronDown className="h-4 w-4 shrink-0 text-home-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" /></summary>
    <p className="whitespace-pre-line break-words border-t border-home-line px-3.5 py-3 text-sm leading-relaxed text-home-muted">{text}</p>
  </details>
);
