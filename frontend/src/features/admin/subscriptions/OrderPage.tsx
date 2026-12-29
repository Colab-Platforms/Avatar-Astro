import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { toast } from "sonner";
import { AuthApiError } from "@/lib/authClient";
import { fmtIstDate, formatPaise } from "@/features/subscription/offer";
import { errorMessage, panelSend, usePanel } from "../panel/api";
import { QueryView } from "../panel/QueryView";
import { Badge, Card, ghostBtn, inputClass, PageHeader } from "../panel/ui";
import { ActionButton } from "./ActionButton";
import { fmtIst } from "./ist";
import { ANSWER, EMAIL, emailProblem, EMAILS_OFF, HELD, orderApi, PAYMENT, REVIEW, STAGE, type Action, type GiftItem, type OrderDetail, type OrderEmail, type Parcel, type PaymentAnswer } from "./orders";
import { AddressBlock, Birth, MemberList } from "./People";
import { StepDialog, type Step } from "./StepDialog";
import { WorkSheet } from "./WorkSheet";

type Send = (method: "POST" | "PATCH", path: string, body: object) => Promise<void>;
const muted = "text-sm text-[#6B6259]";
const alertBox = "rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900";

function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="grid grid-cols-[minmax(6.5rem,auto)_1fr] gap-x-4 gap-y-1.5 text-sm">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-[#6B6259]">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>;
}

const trackingFields = (g: Parcel) => [
  { key: "courier", label: "Courier", value: g.shipment?.courier ?? "" }, { key: "trackingNumber", label: "Tracking number", value: g.shipment?.trackingNumber ?? "" },
  { key: "trackingUrl", label: "Tracking link (optional)", hint: "The customer can open this link.", value: g.shipment?.trackingUrl ?? "" },
];
/** The button text, and what is asked before it happens. */
function stepFor(a: Action, g: Parcel): Step {
  switch (a) {
    case "clarify": return { title: "Ask the customer", action: "Send question", text: "The customer sees your question on their gift page. Their form opens again, and they have to confirm it again.", fields: [{ key: "message", label: "What should they check?", long: true, hint: "This text is also sent by email, so leave out birth details and addresses." }] };
    case "reopen": return { title: "Open the details again?", action: "Open details again", text: "Preparation stops and the customer can change everything again. Gifts made from birth details count as not prepared, because they may have to be made again.", fields: [{ key: "message", label: "What should they check?", long: true, hint: "This text is also sent by email, so leave out birth details and addresses." }] };
    case "PREPARING": return { title: "Start preparing?", action: "Start preparing", text: "From now on the customer can no longer change their details. They see that you are preparing their gifts." };
    case "READY": return g.stage === "RETURNED" ? { title: "Send it again?", action: "Ready to send again", text: "The old tracking details are removed. You enter new ones when you send it." } : { title: "Ready to send?", action: "Ready to send", text: "Every gift is prepared and packed in one parcel." };
    case "SHIPPED": return g.stage === "PROBLEM" ? { title: "On its way again?", action: "On its way again", text: "The courier is delivering the same parcel. The tracking details stay as they are." } : { title: "Mark as sent", action: "Mark as sent", text: "The customer gets these details by email and sees them on their gift page.", fields: trackingFields(g) };
    case "shipment": return { title: "Correct tracking", action: "Correct tracking", text: "The customer sees the corrected details at once. While the parcel is on its way, they also get an email.", fields: trackingFields(g) };
    case "DELIVERED": return { title: "Mark as delivered?", action: "Mark as delivered", text: "The customer sees that their gifts were delivered." };
    case "EXCEPTION": return { title: "Report a problem", action: "Report a problem", text: "The customer sees that there is a delay and that you will contact them. They do not see your note.", fields: [{ key: "note", label: "What happened?", long: true }] };
    default: return { title: "Parcel came back", action: "Parcel came back", text: "Use this when the parcel is with you again. The customer does not see your note.", fields: [{ key: "note", label: "What happened?", long: true }] };
  }
}
const MAIN: Partial<Record<Action, true>> = { verify: true, PREPARING: true, READY: true, SHIPPED: true, DELIVERED: true };
const ORDER: Action[] = ["verify", "PREPARING", "READY", "SHIPPED", "DELIVERED", "clarify", "reopen", "shipment", "EXCEPTION", "RETURNED"];

function ParcelCard({ gift: g, busy, send, headingRef }: { gift: Parcel; busy: boolean; send: Send; headingRef: React.Ref<HTMLHeadingElement> }) {
  const [asking, setAsking] = useState<Action | null>(null);
  const run = (a: Action, values: Record<string, string>) =>
    a === "clarify" ? send("POST", "/details/clarify", values) : a === "reopen" ? send("POST", "/details/reopen", values)
      : a === "shipment" ? send("PATCH", "/shipment", values) : send("POST", "/fulfilment", { to: a, ...values });
  const shown = ORDER.filter((a) => g.actions.includes(a));
  const s = g.shipment;
  return (
    <section className="rounded-xl border border-[#E8E3DC] bg-white p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h3 ref={headingRef} tabIndex={-1} className="text-lg font-semibold focus:outline-none">Parcel</h3><Badge tone={STAGE[g.stage].tone}>{STAGE[g.stage].label}</Badge></div>
      <p className={`mt-1.5 max-w-prose ${muted}`}>{STAGE[g.stage].text}</p>
      {g.clarification && <div className="mt-3 text-sm"><p className="text-[#6B6259]">You asked</p><p className="whitespace-pre-line break-words">{g.clarification}</p></div>}
      {s && <div className="mt-4"><Facts rows={[["Courier", s.courier], ["Tracking", s.trackingUrl ? <a href={s.trackingUrl} target="_blank" rel="noopener noreferrer" className="break-all text-[#803003] underline underline-offset-2">{s.trackingNumber}</a> : <span className="break-all">{s.trackingNumber}</span>], ["Sent", fmtIst(s.shippedAt)], ...(s.deliveredAt ? [["Delivered", fmtIst(s.deliveredAt)] as [string, ReactNode]] : [])]} /></div>}
      {g.held && ["TO_PREPARE", "PREPARING", "READY"].includes(g.stage) && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Do not send this parcel yet. {HELD[g.held]}</p>}
      {shown.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {shown.map((a) => (
            <ActionButton key={a} primary={!!MAIN[a]} off={busy || (a === "SHIPPED" && g.stage === "READY" && !!g.held)} onClick={() => (a === "verify" ? void send("POST", "/details/verify", {}).catch(() => {}) : setAsking(a))}>
              {a === "verify" ? "Details are correct" : a === "clarify" ? "Ask the customer" : stepFor(a, g).action}
            </ActionButton>
          ))}
        </div>
      )}
      {asking && <StepDialog step={stepFor(asking, g)} run={(v) => run(asking, v)} onClose={() => setAsking(null)} />}
    </section>
  );
}

function Prepared({ item: i, editable, count }: { item: GiftItem; editable: boolean; count: (item: GiftItem, prepared: number) => Promise<void> }) {
  const [chosen, setChosen] = useState<number | null>(null); // shown at once, until the server has answered
  if (!i.needed) return <span className="text-[#6B6259]">Not wanted</span>;
  if (!editable) return <span className="tabular-nums">{i.prepared} of {i.needed}</span>;
  const value = chosen ?? i.prepared;
  const set = (prepared: number) => { setChosen(prepared); void count(i, prepared).finally(() => setChosen((now) => (now === prepared ? null : now))); };
  const name = `${i.title} prepared`;
  return i.needed === 1
    ? <label className="inline-flex min-h-[36px] items-center gap-2"><input type="checkbox" aria-label={name} className="h-4 w-4 accent-[#803003]" checked={value === 1} onChange={(e) => set(e.target.checked ? 1 : 0)} />Prepared</label>
    : <span className="inline-flex items-center gap-2 whitespace-nowrap"><select aria-label={name} className={`${inputClass} w-auto`} value={value} onChange={(e) => set(Number(e.target.value))}>{Array.from({ length: i.needed + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}</select>of {i.needed}</span>;
}

function Gifts({ gift: g, count }: { gift: Parcel; count: (item: GiftItem, prepared: number) => Promise<void> }) {
  return (
    <Card title="Gifts">
      <ul className="divide-y divide-[#EEE9E2] text-sm">
        {g.items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 first:pt-0 last:pb-0">
            <div className="min-w-0"><p className="break-words font-medium">{i.title}</p>
              <p className="text-xs text-[#6B6259]">{i.requirement === "FAMILY_BIRTH" ? (g.requestedKundalis === null ? `${i.quantity} bought. The customer has not confirmed how many they want.` : `${i.quantity} bought, ${i.needed} confirmed by the customer. Printed by hand.`) : `${i.quantity} bought`}</p>
            </div>
            <Prepared item={i} editable={g.actions.includes("count")} count={count} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function CustomerDetails({ gift: g }: { gift: Parcel }) {
  const needsSubscriber = g.items.some((i) => i.requirement === "SUBSCRIBER_BIRTH");
  return (
    <Card title="Details from the customer" description={g.submittedAt ? `Confirmed on ${fmtIst(g.submittedAt)}${g.familyConsentAt ? ", with permission to use the family members' details" : ""}` : "Not confirmed yet, so this may still change"}>
      <div className="space-y-6">
        {(needsSubscriber || g.subscriber) && <section><h4 className="mb-1.5 text-sm font-semibold">Subscriber</h4>{g.subscriber ? <><p className="break-words text-sm font-medium">{g.subscriber.name}</p><div className="mt-1"><Birth of={g.subscriber} /></div></> : <p className={muted}>Not given yet.</p>}</section>}
        {g.items.some((i) => i.requirement === "FAMILY_BIRTH") && <section><h4 className="mb-2 text-sm font-semibold">Printed Kundalis ({g.members.length})</h4>{g.members.length ? <MemberList members={g.members} /> : <p className={muted}>Nobody added.</p>}</section>}
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <section><h4 className="mb-1.5 text-sm font-semibold">Delivery address</h4>{g.shipping ? <AddressBlock of={g.shipping} /> : <p className={muted}>Not given yet.</p>}</section>
          <section><h4 className="mb-1.5 text-sm font-semibold">Billing address</h4>{g.billing ? <AddressBlock of={g.billing} /> : <p className={muted}>Same as delivery.</p>}</section>
        </div>
      </div>
    </Card>
  );
}

function Payment({ order: o, busy, check, answer }: { order: OrderDetail; busy: boolean; check: () => void; answer: PaymentAnswer | null }) {
  const canCheck = !o.paidAt || o.state === "PAID_ACTIVATING";
  return (
    <Card title="Payment">
      <Facts rows={[["Amount", <span className="font-medium tabular-nums">{formatPaise(o.amountPaise)}</span>], ["Status", <Badge tone={PAYMENT[o.state].tone}>{PAYMENT[o.state].label}</Badge>], ...(o.paidAt ? [["Paid", fmtIst(o.paidAt)] as [string, ReactNode]] : []), ...(o.check.lastCheckedAt ? [["Last checked", `${fmtIst(o.check.lastCheckedAt)}, ${o.check.attempts === 1 ? "1 try" : `${o.check.attempts} tries`}`] as [string, ReactNode]] : [])]} />
      <ul className="mt-4 space-y-3 border-t border-[#EEE9E2] pt-4 text-sm">
        {o.payments.map((p) => (
          <li key={p.id}>
            {p.isExtra && <p className="mb-1"><Badge tone="warn">Extra payment, {formatPaise(p.amountPaise)}</Badge></p>}
            <p className="break-all"><span className="text-[#6B6259]">Razorpay order </span>{p.providerOrderId ?? "none"}</p>
            <p className="break-all"><span className="text-[#6B6259]">Payment </span>{p.providerPaymentId ?? "none"}</p>
            {p.refunds.map((r) => <p key={r.id ?? r.createdAt} className="break-words">{r.kind === "REFUND" ? "Refund" : "Dispute"} of {formatPaise(r.amountPaise)}: {r.status}<span className="block break-all text-xs text-[#6B6259]">{r.id}, {fmtIst(r.createdAt)}</span></p>)}
          </li>
        ))}
      </ul>
      {canCheck && <div className="mt-4"><ActionButton off={busy} onClick={check}>Check with Razorpay</ActionButton></div>}
      <p role="status" className={answer ? "mt-3 text-sm" : "sr-only"}>{answer && ANSWER[answer]}</p>
      <p className="mt-4 text-xs text-[#6B6259]">Refunds are made in the Razorpay Dashboard and appear here by themselves.</p>
    </Card>
  );
}

function Notes({ order: o, send }: { order: OrderDetail; send: (body: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true); setError(null);
    try { await send(text); setText(""); } catch (err) { setError(errorMessage(err)); }
    setBusy(false);
  };
  return (
    <Card title="Team notes" description="Customers never see these.">
      <form onSubmit={submit} className="space-y-2">
        <label htmlFor="new-note" className="sr-only">Add a note</label>
        <textarea id="new-note" rows={2} maxLength={2000} className={inputClass} value={text} onChange={(e) => setText(e.target.value)} />
        {error && <p role="alert" className={alertBox}>{error}</p>}
        <button type="submit" aria-disabled={busy || !text.trim()} className={`${ghostBtn} aria-disabled:opacity-50`}>Add note</button>
      </form>
      {o.notes.length > 0 && <ul className="mt-4 divide-y divide-[#EEE9E2]">{o.notes.map((n) => <li key={n.id} className="py-2.5 text-sm"><p className="whitespace-pre-line break-words">{n.body}</p><p className="mt-0.5 break-all text-xs text-[#6B6259]">{n.authorEmail}, {fmtIst(n.createdAt)}</p></li>)}</ul>}
    </Card>
  );
}

const whenOf = (e: OrderEmail, off: boolean) =>
  e.state === "SENT" ? `Sent on ${fmtIst(e.sentAt!)}` : e.state === "CANCELLED" ? "Not needed any more" : e.state === "FAILED" ? "Could not be sent"
  : off || !e.nextAttemptAt ? "Waiting" : e.attempts ? `Trying again on ${fmtIst(e.nextAttemptAt)}` : new Date(e.nextAttemptAt) > new Date() ? `Planned for ${fmtIst(e.nextAttemptAt)}` : "Being sent";

function Emails({ order: o, busy, retry }: { order: OrderDetail; busy: boolean; retry: (id: string) => void }) {
  const off = o.emailStatus !== "ON";
  return (
    <Card title="Emails" description="What the customer was told.">
      {o.emailStatus !== "ON" && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{EMAILS_OFF[o.emailStatus]}</p>}
      {o.emails.length === 0 ? <p className={muted}>None.</p> : (
        <ul className="divide-y divide-[#EEE9E2] text-sm">
          {o.emails.map((e) => (
            <li key={e.id} className={`py-2.5 first:pt-0 last:pb-0 ${e.state === "CANCELLED" ? "text-[#6B6259]" : ""}`}>
              <p>{EMAIL[e.type] ?? e.type}</p>
              <p className={`text-xs ${e.state === "FAILED" ? "font-medium text-red-800" : "text-[#6B6259]"}`}>{whenOf(e, off)}</p>
              {e.recipient !== o.customer.email && <p className="break-all text-xs text-[#6B6259]">To {e.recipient}</p>}
              {e.state === "FAILED" && <><p className="mt-1 text-xs">{emailProblem(e.lastError)}</p><button type="button" aria-label={`Send again: ${EMAIL[e.type] ?? e.type}`} aria-disabled={busy} className={`${ghostBtn} mt-2 aria-disabled:opacity-50`} onClick={() => { if (!busy) retry(e.id); }}>Send again</button></>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Order({ order: o, reload, store }: { order: OrderDetail; reload: () => Promise<unknown>; store: (next: OrderDetail) => void }) {
  const running = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef(o);
  latest.current = o;
  const heading = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState<PaymentAnswer | null>(null);
  const [closing, setClosing] = useState(false);

  /** One change at a time, because each one moves the revision on. A second press of a button is ignored; a count waits its turn. */
  function once<T>(work: () => Promise<T>, waits = false): Promise<T | undefined> {
    if (running.current && !waits) return Promise.resolve(undefined);
    running.current++;
    setBusy(true);
    const mine = queue.current.then(() => attempt(work));
    queue.current = mine.catch(() => {});
    return mine;
  }
  async function attempt<T>(work: () => Promise<T>): Promise<T> {
    setError(null);
    try {
      return await work();
    } catch (err) {
      // Somebody else, the customer or a refund was faster: show where the order is now, and say so.
      if (err instanceof AuthApiError && err.status === 409) { setError(err.message); await reload(); }
      else if (!(err instanceof AuthApiError && err.data?.code === "INVALID_FIELDS")) setError(errorMessage(err));
      throw err;
    } finally {
      running.current--;
      if (!running.current) setBusy(false);
    }
  }
  const change = async (method: "POST" | "PATCH", path: string, body: object) => {
    const next = await panelSend<OrderDetail>(method, `${orderApi(o.id)}${path}`, { revision: latest.current.gift?.revision, ...body });
    latest.current = next; // the next one in the queue may start before this is drawn
    store(next);
    return next;
  };
  const count = async (item: GiftItem, prepared: number) => { await once(() => change("PATCH", `/items/${encodeURIComponent(item.id)}`, { prepared }), true).catch(() => {}); };
  const send: Send = async (method, path, body) => {
    const next = await once(() => change(method, path, body));
    if (!next) return;
    if (next.gift?.stage !== o.gift?.stage) { toast.success(`Parcel: ${STAGE[next.gift!.stage].label.toLowerCase()}`); window.setTimeout(() => heading.current?.focus()); }
  };
  const check = () => void once(async () => { const r = await panelSend<{ answer: PaymentAnswer; order: OrderDetail }>("POST", `${orderApi(o.id)}/check-payment`, {}); setAnswer(r.answer); store(r.order); }).catch(() => {});
  const retryEmail = (id: string) => void once(async () => { store(await panelSend<OrderDetail>("POST", `${orderApi(o.id)}/emails/${encodeURIComponent(id)}/retry`, {})); toast.success("The email will be sent again"); }).catch(() => {});
  const plain = async (path: string, body: object) => store(await panelSend<OrderDetail>("POST", `${orderApi(o.id)}${path}`, body));

  return (
    <>
      <PageHeader title={o.orderNumber} subtitle={`${o.customer.name}, ordered on ${fmtIst(o.createdAt)}`} actions={o.gift && o.gift.submittedAt ? <button type="button" className={ghostBtn} onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden="true" />Print work sheet</button> : undefined} />
      {error && <p role="alert" className={`mb-4 ${alertBox}`}>{error}</p>}
      {o.review && (
        <section className="mb-5 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-950">
          <h3 className="text-base font-semibold">{REVIEW[o.review.reason].title}</h3>
          <p className="mt-1 max-w-prose leading-relaxed">{REVIEW[o.review.reason].text}</p>
          {o.review.detail && <p className="mt-2 whitespace-pre-line break-words">{o.review.detail}</p>}
          <button type="button" className={`${ghostBtn} mt-3`} onClick={() => setClosing(true)}>Close this flag</button>
        </section>
      )}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-5">
          {o.gift ? <><ParcelCard gift={o.gift} busy={busy} send={send} headingRef={heading} /><Gifts gift={o.gift} count={count} /><CustomerDetails gift={o.gift} /></>
            : <Card title="Parcel"><p className={muted}>{o.paidAt ? "There is no parcel for this order." : "The parcel is created when the payment is confirmed."}</p></Card>}
        </div>
        <div className="min-w-0 space-y-5">
          <Payment order={o} busy={busy} check={check} answer={answer} />
          <Card title="Purchase">
            <Facts rows={[["Offer", <><Link to={`/admin/subscriptions/offers/${o.offer.id}`} className="text-[#803003] underline-offset-2 hover:underline">{o.offer.title}</Link><span className="block text-xs text-[#6B6259]">Version {o.offer.versionNumber} of the offer</span></>],
              ["Plan", `${o.offer.plan.name}, ${o.offer.plan.durationDays} days`],
              ["Subscription", !o.subscription ? "Not active" : o.subscription.cancelledAt ? `Ended on ${fmtIstDate(o.subscription.cancelledAt)} after a refund` : `${fmtIstDate(o.subscription.startsAt)} to ${fmtIstDate(o.subscription.endsAt)}`]]} />
          </Card>
          <Card title="Customer">
            <Facts rows={[["Name", <Link to={`/admin/customers/${encodeURIComponent(o.customer.userId)}`} className="text-[#803003] underline-offset-2 hover:underline">{o.customer.name}</Link>], ["Email", <span className="break-all">{o.customer.email}</span>], ["Phone", o.customer.phone], ...(o.customer.accountEmail !== o.customer.email ? [["Account", <span className="break-all">{o.customer.accountEmail}</span>] as [string, ReactNode]] : [])]} />
          </Card>
          <Notes order={o} send={(body) => plain("/notes", { body })} />
          <Emails order={o} busy={busy} retry={retryEmail} />
          <Card title="History" description="Who opened or changed this order.">
            {o.audit.length === 0 ? <p className={muted}>Nothing yet.</p> : <ul className="max-h-96 divide-y divide-[#EEE9E2] overflow-y-auto" tabIndex={0} aria-label="History">{o.audit.map((a) => <li key={a.id} className="py-2 text-sm"><p className="break-words first-letter:uppercase">{a.summary.replace(`${o.orderNumber}: `, "")}</p><p className="break-all text-xs text-[#6B6259]">{a.actorEmail ?? "Unknown"}, {fmtIst(a.createdAt)}</p></li>)}</ul>}
          </Card>
        </div>
      </div>
      {closing && o.review && (
        <StepDialog onClose={() => setClosing(false)} run={(v) => plain("/close-flag", { reason: o.review!.reason, ...v })}
          step={{ title: "Close this flag?", action: "Close this flag", text: "This says that a person has settled it. It does not refund money or change the purchase. The flag comes back if something new happens.", fields: [{ key: "note", label: "How was it settled?", long: true }] }} />
      )}
      <WorkSheet order={o} />
    </>
  );
}

export default function OrderPage() {
  const { id = "" } = useParams();
  const path = orderApi(id);
  const qc = useQueryClient();
  const q = usePanel<OrderDetail>(path);
  const store = (next: OrderDetail) => {
    qc.setQueryData(["admin-panel", path], next);
    void qc.invalidateQueries({ predicate: ({ queryKey: k }) => k[0] === "admin-panel" && String(k[1]).startsWith("/subscriptions/orders?") });
  };
  return (
    // relative: hidden labels are positioned, and without this they would stretch the page below the admin screen
    <div className="relative mx-auto max-w-6xl">
      <nav aria-label="Back" className="mb-3 flex flex-wrap gap-x-5 text-sm text-[#803003]">
        <Link to="/admin/subscriptions/orders" className="inline-flex min-h-[32px] items-center gap-1 underline-offset-2 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Subscription Orders</Link>
        <Link to={`/admin/subscriptions/fulfilment${q.data?.gift ? `?stage=${q.data.gift.stage}` : ""}`} className="inline-flex min-h-[32px] items-center underline-offset-2 hover:underline">Gift Fulfilment</Link>
      </nav>
      <QueryView q={q}>{(o) => <Order key={o.id} order={o} reload={q.refetch} store={store} />}</QueryView>
    </div>
  );
}
