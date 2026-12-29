import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { AuthApiError } from "@/lib/authClient";
import { formatPaise } from "@/features/subscription/offer";
import { OfferCard } from "@/features/subscription/OfferCard";
import { errorMessage, panelGet, panelSend, usePanel } from "../panel/api";
import { QueryView } from "../panel/QueryView";
import { Badge, Card, ghostBtn, inputClass, PageHeader } from "../panel/ui";
import { ActionButton } from "./ActionButton";
import { ConfirmDialog, NewPlanDialog, PublishDialog } from "./dialogs";
import { FormField } from "./FormField";
import { GiftsEditor } from "./GiftsEditor";
import { fmtIst, istInputToIso } from "./ist";
import { OfferHistory } from "./OfferHistory";
import { EMPTY_FORM, formFrom, previewPaise, sameForm, STATUS_LABEL, STATUS_TONE, toRequest, type OfferDetail, type OfferForm, type Plan } from "./offers";

const LIST = "/admin/subscriptions/offers";

export default function OfferEditorPage() {
  const { id } = useParams();
  return id ? <ExistingOffer key={id} id={id} /> : <Editor key="new" initial={null} />;
}

function ExistingOffer({ id }: { id: string }) {
  // Not cached between visits: an editor must start from what the server has now.
  const q = usePanel<OfferDetail>(`/subscriptions/offers/${id}`, { gcTime: 0 });
  return <QueryView q={q}>{(d) => <Editor initial={d} />}</QueryView>;
}

type Action = "disable" | "enable" | "archive" | "cancel-schedule";
const ACTIONS: Record<Action, { button: string; title: string; done: string; text: (o: OfferDetail) => string }> = {
  disable: { button: "Turn off", title: "Turn off this offer?", done: "Offer turned off", text: () => "Customers can no longer buy it. Orders that are already paid are not affected." },
  enable: { button: "Turn on", title: "Turn on this offer?", done: "Offer turned on", text: () => "The latest published version goes back on sale straight away, unless its end date has passed." },
  archive: { button: "Archive", title: "Archive this offer?", done: "Offer archived", text: () => "It leaves the list and can never be edited or sold again. Its history and orders stay." },
  "cancel-schedule": { button: "Cancel schedule", title: "Cancel the scheduled version?", done: "Schedule cancelled", text: (o) => (o.live ? `Customers keep seeing ${formatPaise(o.live.pricePaise!)}.` : "It will not go on sale.") },
};

function Editor({ initial }: { initial: OfferDetail | null }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [offer, setOffer] = useState(initial);
  const [form, setForm] = useState<OfferForm>(() => (initial ? formFrom(initial) : EMPTY_FORM));
  const [saved, setSaved] = useState(form);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<{ text: string; stale: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<"publish" | "plan" | Action | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const latest = useRef(form);
  latest.current = form;
  const plans = usePanel<{ items: Plan[] }>("/subscriptions/plans");

  const dirty = !sameForm(form, saved);
  const archived = Boolean(offer?.archivedAt);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof OfferForm>(key: K, value: OfferForm[K], cleared: string = key) => {
    setForm((f) => ({ ...f, [key]: value }));
    // Errors name gifts by position, so when rows move or go, none of them can be trusted any more.
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== cleared && !(cleared === "gifts" && k.startsWith("gifts.")))));
  };

  const showErrors = (fields: Record<string, string>) => {
    setErrors(fields);
    window.setTimeout(() => root.current?.querySelector<HTMLElement>("[data-invalid]")?.focus(), 0);
  };

  const load = (o: OfferDetail) => {
    const f = formFrom(o);
    setOffer(o); setForm(f); setSaved(f); setErrors({}); setFailure(null);
  };

  /** Takes in the server's answer. Text typed while the request was on its way is kept, and counts as unsaved. */
  const accept = (o: OfferDetail, sentForm: OfferForm) => {
    if (sameForm(latest.current, sentForm)) load(o);
    else { setOffer(o); setSaved(sentForm); setErrors({}); setFailure(null); }
    qc.invalidateQueries({ predicate: ({ queryKey: [scope, path] }) => scope === "admin-panel" && typeof path === "string" && (path.startsWith("/subscriptions/offers?") || path.startsWith(`/subscriptions/offers/${o.id}/audit`)) });
  };

  /** Runs one request at a time. Returns null after showing what went wrong. */
  const run = async <T,>(request: () => Promise<T>, inDialog = false): Promise<T | null> => {
    setBusy(true); setFailure(null); setDialogError(null);
    try {
      return await request();
    } catch (err) {
      const code = err instanceof AuthApiError ? err.data?.code : undefined;
      if (code === "INVALID_FIELDS") { setDialog(null); showErrors((err as AuthApiError).data!.fields as Record<string, string>); }
      else if (code === "STALE_REVISION") {
        setDialog(null);
        setFailure({ stale: true, text: "This offer was changed somewhere else after you opened it. What you typed is still here, but it is not saved. Copy anything you need, then load the latest version." });
      } else if (inDialog) setDialogError(errorMessage(err));
      else setFailure({ stale: false, text: errorMessage(err) });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const save = async (): Promise<OfferDetail | null> => {
    const sentForm = form;
    const o = await run(() => offer
      ? panelSend<OfferDetail>("PUT", `/subscriptions/offers/${offer.id}/draft`, { revision: offer.revision, ...toRequest(sentForm) })
      : panelSend<OfferDetail>("POST", "/subscriptions/offers", toRequest(sentForm)));
    if (!o) return null;
    accept(o, sentForm);
    if (!offer) navigate(`${LIST}/${o.id}`, { replace: true });
    return o;
  };

  const review = async () => {
    const o = dirty || !offer?.draft ? await save() : offer;
    if (!o) return;
    if (Object.keys(o.problems).length) showErrors(o.problems);
    else setDialog("publish");
  };

  const act = async (path: string, body: object, done: string) => {
    if (!offer) return;
    const o = await run(() => panelSend<OfferDetail>("POST", `/subscriptions/offers/${offer.id}/${path}`, { revision: offer.revision, ...body }), true);
    if (!o) return;
    setDialog(null);
    accept(o, saved); // unsaved text in the form survives turning the offer on or off
    toast.success(done);
  };

  const field = (key: string) => ({ id: `f-${key}`, error: errors[key] });
  const text = (key: "title" | "price" | "compareAt" | "purchaseLimit" | "startsAt" | "endsAt" | "description" | "terms" | "shippingPolicy") => ({
    className: inputClass, value: form[key], onChange: (e: { target: { value: string } }) => set(key, e.target.value),
  });
  const planOptions = (plans.data?.items ?? []).filter((p) => p.isActive || p.id === form.planId);
  const plan = planOptions.find((p) => p.id === form.planId) ?? null;
  const endsIso = istInputToIso(form.endsAt);
  const actions: Action[] = !offer || archived ? [] : [
    ...(offer.disabledAt ? (["enable"] as const) : offer.live || offer.scheduled ? (["disable"] as const) : []),
    ...(!offer.live && (!offer.scheduled || offer.disabledAt) ? (["archive"] as const) : []),
  ];
  const open = (d: typeof dialog) => { setDialogError(null); setDialog(d); };
  const canPublish = dirty || Boolean(offer?.draft);

  return (
    // "relative" keeps visually hidden text inside the scrolling area. Without it, that text makes the whole document taller.
    <div ref={root} className="relative mx-auto max-w-6xl">
      <Link to={LIST} className="mb-3 inline-flex items-center gap-1.5 text-sm text-[#6B6259] hover:text-[#1F1B16]"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> All offers</Link>
      <PageHeader
        title={offer ? saved.title : "New offer"}
        subtitle={offer ? undefined : "Saved as a draft first. Customers see nothing until you publish."}
        actions={offer && <><Badge tone={STATUS_TONE[offer.status]}>{STATUS_LABEL[offer.status]}</Badge>{actions.map((a) => <ActionButton key={a === "archive" ? a : "on-off"} off={busy} onClick={() => open(a)}>{ACTIONS[a].button}</ActionButton>)}</>}
      />

      {offer?.scheduled && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <p>{formatPaise(offer.scheduled.pricePaise!)} (version {offer.scheduled.versionNumber}) starts {fmtIst(offer.scheduled.effectiveFrom!)}.</p>
          {!archived && <button type="button" className={ghostBtn} disabled={busy} onClick={() => open("cancel-schedule")}>Cancel schedule</button>}
        </div>
      )}
      {failure && (
        <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <p className="max-w-2xl">{failure.text}</p>
          {failure.stale && offer && <button type="button" className={ghostBtn} disabled={busy} onClick={async () => { const o = await run(() => panelGet<OfferDetail>(`/subscriptions/offers/${offer.id}`)); if (o) load(o); }}>Load the latest version</button>}
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <fieldset disabled={archived} className="min-w-0 space-y-5">
          <Card title="Offer">
            <div className="space-y-4">
              <FormField label="Title" {...field("title")}>{(a) => <input {...a} {...text("title")} />}</FormField>
              <FormField label="Short description (optional)" {...field("description")}>{(a) => <textarea {...a} {...text("description")} rows={2} />}</FormField>
            </div>
          </Card>

          <Card title="Price and plan">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Price (₹)" hint="The full amount, with delivery and tax included." {...field("price")}>{(a) => <input {...a} {...text("price")} inputMode="decimal" />}</FormField>
              <FormField label="Original price (₹, optional)" hint="Shown crossed out. Use only a price you really charged." {...field("compareAt")}>{(a) => <input {...a} {...text("compareAt")} inputMode="decimal" />}</FormField>
              <div>
                <FormField label="Subscription plan" {...field("planId")}>
                  {(a) => (
                    <select {...a} className={inputClass} value={form.planId} onChange={(e) => set("planId", e.target.value)}>
                      <option value="">{plans.isLoading ? "Loading plans…" : "Choose a plan"}</option>
                      {planOptions.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.durationDays} days){p.isActive ? "" : ", not available"}</option>)}
                    </select>
                  )}
                </FormField>
                {plans.error && <p className="mt-1 text-xs text-red-700">Plans could not be loaded. <button type="button" className="underline" onClick={() => plans.refetch()}>Try again</button></p>}
                <button type="button" className="mt-1.5 text-sm font-medium text-[#803003] underline-offset-2 hover:underline" onClick={() => setDialog("plan")}>New plan</button>
              </div>
              <FormField label="Purchases allowed per customer" hint="Counted across every version of this offer." {...field("purchaseLimit")}>{(a) => <input {...a} {...text("purchaseLimit")} inputMode="numeric" />}</FormField>
            </div>
          </Card>

          <Card title="Gifts" description="Packed together in one parcel, in this order.">
            <GiftsEditor gifts={form.gifts} errors={errors} onChange={(gifts, cleared) => set("gifts", gifts, cleared)} />
          </Card>

          <Card title="Dates">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Starts (IST, optional)" hint="Leave empty to start as soon as you publish." {...field("startsAt")}>{(a) => <input {...a} {...text("startsAt")} type="datetime-local" />}</FormField>
              <FormField label="Ends (IST, optional)" hint="Leave empty to keep it on sale until you turn it off." {...field("endsAt")}>{(a) => <input {...a} {...text("endsAt")} type="datetime-local" />}</FormField>
            </div>
          </Card>

          <Card title="Terms and delivery" description="Customers read these before they pay.">
            <div className="space-y-4">
              <FormField label="Terms" {...field("terms")}>{(a) => <textarea {...a} {...text("terms")} rows={6} />}</FormField>
              <FormField label="Delivery information" hint="Promise only what the courier has confirmed." {...field("shippingPolicy")}>{(a) => <textarea {...a} {...text("shippingPolicy")} rows={4} />}</FormField>
            </div>
          </Card>

          {!archived && (
            <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8E3DC] bg-white px-4 py-3 shadow-[0_-2px_8px_rgba(31,27,22,0.05)]">
              <p className="text-sm text-[#6B6259]" role="status">{busy ? "Working…" : dirty ? "Unsaved changes" : offer?.draft ? "Draft saved, not published" : offer ? "No changes to publish" : "Nothing entered yet"}</p>
              <div className="flex flex-wrap gap-2">
                <ActionButton primary={!offer} off={busy || !dirty} onClick={async () => { if (await save()) toast.success("Draft saved"); }}>Save draft</ActionButton>
                {offer && <ActionButton primary off={busy || !canPublish} onClick={review}>Review and publish</ActionButton>}
              </div>
            </div>
          )}
        </fieldset>

        <section aria-labelledby="preview-title" className="min-w-0 lg:sticky lg:top-4">
          <h3 id="preview-title" className="mb-2 text-sm font-medium text-[#6B6259]">What customers see</h3>
          <OfferCard
            title={form.title || "Offer title"} description={form.description} pricePaise={previewPaise(form.price)} compareAtPaise={previewPaise(form.compareAt)} plan={plan}
            gifts={form.gifts.map((g, i) => ({ code: g.key, title: g.title || `Gift ${i + 1}`, description: g.description, quantity: Number(g.quantity) || 1, imageUrl: g.imageUrl || null }))}
            endsAt={endsIso && fmtIst(endsIso)}
          />
        </section>
      </div>

      {offer && <OfferHistory offer={offer} />}

      {dialog === "publish" && offer?.draft && <PublishDialog offer={offer} busy={busy} error={dialogError} onClose={() => setDialog(null)} onPublish={(reason) => act("publish", reason ? { reason } : {}, "Published")} />}
      {dialog === "plan" && <NewPlanDialog onClose={() => setDialog(null)} onCreated={(p) => { setDialog(null); set("planId", p.id); qc.invalidateQueries({ queryKey: ["admin-panel", "/subscriptions/plans"] }); }} />}
      {offer && dialog && dialog !== "publish" && dialog !== "plan" && (
        <ConfirmDialog title={ACTIONS[dialog].title} action={ACTIONS[dialog].button} busy={busy} error={dialogError} onClose={() => setDialog(null)} onConfirm={() => act(dialog, {}, ACTIONS[dialog].done)}>
          <p>{ACTIONS[dialog].text(offer)}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
