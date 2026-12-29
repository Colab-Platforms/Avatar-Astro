import { cloneElement, isValidElement, useEffect, useId, useMemo, useRef, useState, type ReactElement } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authRequest } from "@/lib/authClient";
import { errorMessage, panelSend, usePanel } from "../api";
import { QueryView } from "../QueryView";
import { Badge, Card, Empty, Field, fmtDate, ghostBtn, inputClass, PageHeader, primaryBtn } from "../ui";
import SubscriptionOfferBanner from "@/components/promo/SubscriptionOfferBanner";
import type { PromoGift, PromoOffer } from "@/lib/promoOffers";

/* Subscription Management → Promotional Offers.
   Only marketing copy and gifts live here. The price shown is read from the plan (subscription module) and cannot be edited here. */

interface Plan { id: string; name: string; price: number; currency: string; validityDays: number | null; isActive: boolean; checkoutPath: string }
interface AdminGift { id: string; name: string; description: string | null; imageUrl: string | null; quantity: number; giftType: string; displayOrder: number; fulfilmentInstructions: string | null; isActive: boolean }
interface AdminOffer {
  id: string; subscriptionPlanId: string; internalName: string; headline: string; subtitle: string | null; autoGiftCount: boolean;
  ctaText: string; ctaDestination: string | null; backgroundImageUrl: string | null; displayLocation: string; status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  isActive: boolean; startsAt: string | null; endsAt: string | null; version: number; publishedAt: string | null; updatedAt: string;
  gifts: AdminGift[]; plan: Plan | null; giftCount: number; hasUnpublishedChanges: boolean;
}

/** Field with its label wired to the control inside it (the shared Field needs an id passed by hand). */
function F({ label, hint, children }: { label: string; hint?: string; children: ReactElement<{ id?: string }> }) {
  const id = useId();
  return <Field label={label} hint={hint} htmlFor={id}>{isValidElement(children) ? cloneElement(children, { id }) : children}</Field>;
}

const base = "/promo-offers";
const GIFT_TYPES = [["PHYSICAL", "Physical gift"], ["DIGITAL", "Digital gift"], ["ENTITLEMENT", "Platform entitlement"]] as const;
const LOCATIONS = [["HOME_BELOW_HERO", "Home page, below the hero"], ["SUBSCRIBE_PAGE", "Subscribe page"]] as const;
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

async function uploadImage(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) throw new Error("Use a JPEG, PNG, WebP or AVIF image.");
  if (file.size > 10 * 1024 * 1024) throw new Error("The image must be 10 MB or smaller.");
  const fd = new FormData();
  fd.append("image", file);
  return (await authRequest<{ url: string }>("/admin/promo-offers/images", { method: "POST", body: fd })).url;
}

function ImagePicker({ value, onChange, label }: { value: string | null; onChange: (url: string) => void; label: string }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="flex items-center gap-3">
      {value ? <img src={value} alt="" className="h-14 w-14 rounded border bg-[#3a0e1c] object-contain" /> : <div className="h-14 w-14 rounded border border-dashed" aria-hidden="true" />}
      <div className="space-y-1">
        <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="sr-only" aria-label={label}
          onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
            setBusy(true); setErr("");
            try { onChange(await uploadImage(f)); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
          }} />
        <button type="button" className={ghostBtn} disabled={busy} onClick={() => ref.current?.click()}>{busy ? "Uploading…" : value ? "Replace image" : "Upload image"}</button>
        {err && <p className="text-xs text-red-700" role="alert">{err}</p>}
      </div>
    </div>
  );
}

function GiftRow({ gift, onChange, onSave, onDelete, dragProps, saving }: {
  gift: AdminGift; onChange: (g: AdminGift) => void; onSave: () => void; onDelete: () => void; saving: boolean;
  dragProps: React.HTMLAttributes<HTMLLIElement>;
}) {
  const set = <K extends keyof AdminGift>(k: K, v: AdminGift[K]) => onChange({ ...gift, [k]: v });
  return (
    <li {...dragProps} className={`rounded-lg border bg-white p-3 ${gift.isActive ? "" : "opacity-60"}`} data-testid="promo-gift-row">
      <div className="flex items-start gap-3">
        <span className="mt-2 cursor-grab select-none text-lg text-[#6B6259]" aria-hidden="true" title="Drag to reorder">⠿</span>
        <div className="grid flex-1 gap-3 md:grid-cols-2">
          <F label="Gift name"><input className={inputClass} value={gift.name} maxLength={80} onChange={(e) => set("name", e.target.value)} /></F>
          <F label="Short description"><input className={inputClass} value={gift.description ?? ""} maxLength={200} onChange={(e) => set("description", e.target.value)} /></F>
          <F label="Gift type">
            <select className={inputClass} value={gift.giftType} onChange={(e) => set("giftType", e.target.value)}>{GIFT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </F>
          <F label="Quantity"><input type="number" min={1} max={100} className={inputClass} value={gift.quantity} onChange={(e) => set("quantity", Number(e.target.value))} /></F>
          <div className="md:col-span-2"><F label="Fulfilment instructions" hint="Internal. Never shown on the website."><textarea className={inputClass} rows={2} maxLength={500} value={gift.fulfilmentInstructions ?? ""} onChange={(e) => set("fulfilmentInstructions", e.target.value)} /></F></div>
          <ImagePicker label={`Image for ${gift.name}`} value={gift.imageUrl} onChange={(u) => set("imageUrl", u)} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={gift.isActive} onChange={(e) => set("isActive", e.target.checked)} /> Active (shown on the banner)</label>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className={ghostBtn} onClick={onDelete} disabled={saving}>Remove</button>
        <button type="button" className={primaryBtn} onClick={onSave} disabled={saving}>Save gift</button>
      </div>
    </li>
  );
}

const DEVICES = [["Desktop", 1200], ["Tablet", 768], ["Mobile", 390]] as const;

function Editor({ id, plans, mockPlans, onBack, focus = "banner" }: { id: string; plans: Plan[]; mockPlans: boolean; onBack: () => void; focus?: "banner" | "gifts" }) {
  const qc = useQueryClient();
  const q = usePanel<AdminOffer>(`${base}/${id}`, { gcTime: 0 });
  const [form, setForm] = useState<AdminOffer | null>(null);
  const [gifts, setGifts] = useState<AdminGift[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [device, setDevice] = useState<(typeof DEVICES)[number][0]>("Desktop");
  const dragId = useRef<string | null>(null);

  useEffect(() => { if (q.data) { setForm(q.data); setGifts(q.data.gifts); } }, [q.data]);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["admin-panel"] }); qc.invalidateQueries({ queryKey: ["promo-offer"] }); };
  const run = async (label: string, fn: () => Promise<unknown>, after?: () => void) => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text: label }); refresh(); after?.(); } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); } finally { setBusy(false); }
  };

  const plan = useMemo(() => plans.find((p) => p.id === form?.subscriptionPlanId) ?? form?.plan ?? null, [plans, form]);
  const previewOffer: PromoOffer | null = form && plan ? {
    id: form.id, version: form.version, headline: form.headline, subtitle: form.subtitle, autoGiftCount: form.autoGiftCount, ctaText: form.ctaText,
    ctaDestination: form.ctaDestination, backgroundImageUrl: form.backgroundImageUrl, displayLocation: form.displayLocation,
    giftCount: gifts.filter((g) => g.isActive).length,
    gifts: gifts.filter((g) => g.isActive).map<PromoGift>((g) => ({ id: g.id, name: g.name || "Untitled gift", description: g.description, imageUrl: g.imageUrl, quantity: g.quantity, giftType: g.giftType })),
    plan: { id: plan.id, name: plan.name, price: plan.price, currency: plan.currency, validityDays: plan.validityDays, checkoutPath: plan.checkoutPath },
  } : null;

  return (
    <QueryView q={q}>
      {() => !form ? null : (
        <div className="space-y-5">
          <PageHeader title={form.internalName || "Offer"} subtitle={focus === "gifts" ? "Add, replace, reorder and switch off gifts, check the live preview, then publish." : "Edit the banner copy, schedule and button, check the live preview, then publish."}
            actions={<button className={ghostBtn} onClick={onBack}>← All offers</button>} />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge tone={form.status === "PUBLISHED" ? "good" : form.status === "ARCHIVED" ? "bad" : "warn"}>{form.status}</Badge>
            {form.status === "PUBLISHED" && <span>v{form.version}, published {fmtDate(form.publishedAt)}</span>}
            {form.hasUnpublishedChanges && <Badge tone="warn">Unpublished changes (the website still shows the published version)</Badge>}
          </div>
          {msg && <p role={msg.ok ? "status" : "alert"} className={`rounded-lg border px-3 py-2 text-sm ${msg.ok ? "border-green-300 bg-green-50 text-green-900" : "border-red-300 bg-red-50 text-red-900"}`}>{msg.text}</p>}

          <Card title="Live preview" description="The same banner component the website uses. It updates as you type; nothing is public until you publish."
            actions={<div className="flex gap-1" role="tablist" aria-label="Preview size">{DEVICES.map(([n]) => <button key={n} role="tab" aria-selected={device === n} className={`${ghostBtn} ${device === n ? "!bg-[#803003] !text-white" : ""}`} onClick={() => setDevice(n)}>{n}</button>)}</div>}>
            <div className="overflow-x-auto rounded-lg bg-[#F1ECE4] p-3">
              <div style={{ width: DEVICES.find(([n]) => n === device)![1], maxWidth: "none", margin: "0 auto" }} data-testid="promo-preview">
                {previewOffer ? <SubscriptionOfferBanner offer={previewOffer} preview /> : <Empty title="Choose a subscription plan to see the preview" />}
              </div>
            </div>
          </Card>
          <div className="rounded-lg border bg-white p-3">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button className={ghostBtn} disabled={busy || form.status === "ARCHIVED"} onClick={() => run("Draft saved.", async () => {
                const { id: _i, status: _s, version: _v, publishedAt: _p, updatedAt: _u, gifts: _g, plan: _pl, giftCount: _c, hasUnpublishedChanges: _h, ...rest } = form;
                await panelSend("PATCH", `${base}/${form.id}`, rest);
              })}>Save draft</button>
              {form.status === "PUBLISHED" ? (
                <button className={ghostBtn} disabled={busy} onClick={() => run("Offer unpublished.", () => panelSend("POST", `${base}/${form.id}/unpublish`))}>Unpublish offer</button>
              ) : null}
              <button className={primaryBtn} disabled={busy || form.status === "ARCHIVED"} onClick={() => run("Offer published.", async () => {
                const { id: _i, status: _s, version: _v, publishedAt: _p, updatedAt: _u, gifts: _g, plan: _pl, giftCount: _c, hasUnpublishedChanges: _h, ...rest } = form;
                await panelSend("PATCH", `${base}/${form.id}`, rest);
                await panelSend("POST", `${base}/${form.id}/publish`);
              })}>{form.status === "PUBLISHED" ? "Publish changes" : "Publish offer"}</button>
            </div>
          </div>

          {focus === "banner" && (
          <Card title="General settings">
            <div className="grid gap-4 md:grid-cols-2">
              <F label="Internal offer name"><input className={inputClass} value={form.internalName} maxLength={120} onChange={(e) => setForm({ ...form, internalName: e.target.value })} /></F>
              <F label="Associated subscription plan" hint={plan ? `Price ${new Intl.NumberFormat("en-IN", { style: "currency", currency: plan.currency, maximumFractionDigits: 0 }).format(plan.price)}${plan.validityDays ? `, valid ${plan.validityDays} days` : ""}. Set in Subscription Management, not here.` : undefined}>
                <select className={inputClass} value={form.subscriptionPlanId} onChange={(e) => setForm({ ...form, subscriptionPlanId: e.target.value })}>
                  {!plans.some((p) => p.id === form.subscriptionPlanId) && <option value={form.subscriptionPlanId}>{form.subscriptionPlanId} (not found)</option>}
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </F>
              {mockPlans && <p className="md:col-span-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">Subscription plans are temporary sample data until the subscription module is connected. Replace before production.</p>}
              <div className="md:col-span-2"><F label="Promotional headline" hint="Use {count} for the number of active gifts, e.g. Subscribe & Get {count} FREE Gifts."><input className={inputClass} value={form.headline} maxLength={120} onChange={(e) => setForm({ ...form, headline: e.target.value })} /></F></div>
              <label className="flex items-center gap-2 text-sm md:col-span-2"><input type="checkbox" checked={form.autoGiftCount} onChange={(e) => setForm({ ...form, autoGiftCount: e.target.checked })} /> Automatic gift count (replace {"{count}"} with the number of active gifts)</label>
              <F label="Subtitle"><input className={inputClass} value={form.subtitle ?? ""} maxLength={160} placeholder="Subscription Offer" onChange={(e) => setForm({ ...form, subtitle: e.target.value })} /></F>
              <F label="Button text"><input className={inputClass} value={form.ctaText} maxLength={40} onChange={(e) => setForm({ ...form, ctaText: e.target.value })} /></F>
              <F label="Button destination" hint="An internal path such as /subscribe, or an https link. Leave empty to use the checkout route supplied by Subscription Management."><input className={inputClass} value={form.ctaDestination ?? ""} maxLength={500} onChange={(e) => setForm({ ...form, ctaDestination: e.target.value })} /></F>
              <F label="Display location"><select className={inputClass} value={form.displayLocation} onChange={(e) => setForm({ ...form, displayLocation: e.target.value })}>{LOCATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></F>
              <F label="Starts"><input type="datetime-local" className={inputClass} value={toLocal(form.startsAt)} onChange={(e) => setForm({ ...form, startsAt: fromLocal(e.target.value) })} /></F>
              <F label="Ends"><input type="datetime-local" className={inputClass} value={toLocal(form.endsAt)} onChange={(e) => setForm({ ...form, endsAt: fromLocal(e.target.value) })} /></F>
              <F label="Banner background (optional)"><ImagePicker label="Banner background" value={form.backgroundImageUrl} onChange={(u) => setForm({ ...form, backgroundImageUrl: u })} /></F>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Banner visible (turn off to hide without unpublishing)</label>
            </div>
          </Card>
          )}

          {focus === "gifts" && (
          <Card title="Gifts" description="Drag to reorder. Inactive gifts are hidden from the banner. Removing a gift never changes what past purchasers were promised."
            actions={<button className={primaryBtn} disabled={busy || form.status === "ARCHIVED"} onClick={() => run("Gift added.", () => panelSend("POST", `${base}/${form.id}/gifts`, { name: "New gift", giftType: "PHYSICAL" }), () => q.refetch())}>Add gift</button>}>
            {!gifts.length && <Empty title="No gifts yet" hint="With no active gifts the banner shows the price and button only." />}
            <ul className="space-y-3">
              {gifts.map((g) => (
                <GiftRow key={g.id} gift={g} saving={busy}
                  onChange={(n) => setGifts((cur) => cur.map((x) => (x.id === n.id ? n : x)))}
                  onSave={() => run("Gift saved.", () => panelSend("PATCH", `${base}/gifts/${g.id}`, { name: g.name, description: g.description, imageUrl: g.imageUrl, quantity: g.quantity, giftType: g.giftType, fulfilmentInstructions: g.fulfilmentInstructions, isActive: g.isActive }))}
                  onDelete={() => { if (window.confirm(`Remove "${g.name}" from this offer?`)) run("Gift removed.", () => panelSend("DELETE", `${base}/gifts/${g.id}`), () => setGifts((c) => c.filter((x) => x.id !== g.id))); }}
                  dragProps={{
                    draggable: true,
                    onDragStart: () => { dragId.current = g.id; },
                    onDragOver: (e) => e.preventDefault(),
                    onDrop: () => {
                      const from = dragId.current; dragId.current = null;
                      if (!from || from === g.id) return;
                      const next = [...gifts]; const [moved] = next.splice(next.findIndex((x) => x.id === from), 1);
                      next.splice(next.findIndex((x) => x.id === g.id), 0, moved);
                      setGifts(next);
                      run("Order saved.", () => panelSend("PATCH", `${base}/${form.id}/gifts/reorder`, { ids: next.map((x) => x.id) }));
                    },
                  }} />
              ))}
            </ul>
          </Card>
          )}
        </div>
      )}
    </QueryView>
  );
}

export default function PromoOffersPage() {
  const qc = useQueryClient();
  const list = usePanel<{ items: AdminOffer[] }>(`${base}`, { gcTime: 0 });
  const plansQ = usePanel<{ plans: Plan[]; mock: boolean }>(`${base}/plans`);
  const [openId, setOpenId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const plans = plansQ.data?.plans ?? [];

  if (openId) return <Editor id={openId} plans={plans} mockPlans={!!plansQ.data?.mock} onBack={() => { setOpenId(null); qc.invalidateQueries({ queryKey: ["admin-panel"] }); }} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Promotional offers" subtitle="Subscription banners and their free gifts. Prices come from Subscription Management."
        actions={<button className={primaryBtn} disabled={!plans.length} onClick={async () => {
          setErr("");
          try {
            const o = await panelSend<AdminOffer>("POST", base, { subscriptionPlanId: plans[0].id, internalName: "New offer", headline: "Subscribe & Get {count} FREE Gifts", subtitle: "Subscription Offer", ctaText: "Subscribe Now" });
            setOpenId(o.id);
          } catch (e) { setErr(errorMessage(e)); }
        }}>New offer</button>} />
      {err && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900">{err}</p>}
      <QueryView q={list}>
        {({ items }) => !items.length ? <Empty title="No offers yet" hint="Create one, add gifts, preview it, then publish." /> : (
          <Card>
            <ul className="divide-y">
              {items.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold">{o.internalName}</p>
                    <p className="text-sm text-[#6B6259]">{o.giftCount} active gifts · {o.plan ? `${o.plan.currency} ${o.plan.price}` : "plan not found"} · updated {fmtDate(o.updatedAt)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={o.status === "PUBLISHED" ? "good" : o.status === "ARCHIVED" ? "bad" : "warn"}>{o.status}</Badge>
                    {o.hasUnpublishedChanges && <Badge tone="warn">Unpublished changes</Badge>}
                    <button className={ghostBtn} onClick={() => setOpenId(o.id)}>Open</button>
                    {o.status !== "ARCHIVED" && <button className={ghostBtn} onClick={async () => { if (window.confirm(`Archive "${o.internalName}"? It will leave the website; purchase history is kept.`)) { try { await panelSend("DELETE", `${base}/${o.id}`); list.refetch(); qc.invalidateQueries({ queryKey: ["promo-offer"] }); } catch (e) { setErr(errorMessage(e)); } } }}>Archive</button>}
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </QueryView>
    </div>
  );
}

/** Subscription Management → Gift Management: pick an offer, then manage its gifts. */
export function GiftManagementPage() {
  const list = usePanel<{ items: AdminOffer[] }>(`${base}`, { gcTime: 0 });
  const plansQ = usePanel<{ plans: Plan[]; mock: boolean }>(`${base}/plans`);
  const [openId, setOpenId] = useState<string | null>(null);
  if (openId) return <Editor id={openId} focus="gifts" plans={plansQ.data?.plans ?? []} mockPlans={!!plansQ.data?.mock} onBack={() => { setOpenId(null); list.refetch(); }} />;
  return (
    <div className="space-y-4">
      <PageHeader title="Gift management" subtitle="Choose the offer whose free gifts you want to change." />
      <QueryView q={list}>
        {({ items }) => !items.length ? <Empty title="No offers yet" hint="Create an offer under Promotional Banners first." /> : (
          <Card>
            <ul className="divide-y">
              {items.filter((o) => o.status !== "ARCHIVED").map((o) => (
                <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div><p className="font-semibold">{o.internalName}</p><p className="text-sm text-[#6B6259]">{o.giftCount} active of {o.gifts.length} gifts</p></div>
                  <div className="flex items-center gap-2"><Badge tone={o.status === "PUBLISHED" ? "good" : "warn"}>{o.status}</Badge><button className={ghostBtn} onClick={() => setOpenId(o.id)}>Manage gifts</button></div>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </QueryView>
    </div>
  );
}

/** Subscription Management → Banner Placements: where each offer shows, whether it is visible, and when. */
export function BannerPlacementsPage() {
  const qc = useQueryClient();
  const list = usePanel<{ items: AdminOffer[] }>(`${base}`, { gcTime: 0 });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [draft, setDraft] = useState<Record<string, Partial<AdminOffer>>>({});
  const save = async (o: AdminOffer) => {
    const d = draft[o.id]; if (!d) return;
    try {
      await panelSend("PATCH", `${base}/${o.id}`, { displayLocation: d.displayLocation ?? o.displayLocation, isActive: d.isActive ?? o.isActive, startsAt: d.startsAt !== undefined ? d.startsAt : o.startsAt, endsAt: d.endsAt !== undefined ? d.endsAt : o.endsAt });
      setDraft((c) => { const n = { ...c }; delete n[o.id]; return n; });
      setMsg({ ok: true, text: `Placement saved for "${o.internalName}". Publish the offer for it to reach the website.` });
      qc.invalidateQueries({ queryKey: ["admin-panel"] }); qc.invalidateQueries({ queryKey: ["promo-offer"] });
    } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); }
  };
  return (
    <div className="space-y-4">
      <PageHeader title="Banner placements" subtitle="Choose where each offer appears, switch it on or off, and schedule it." />
      {msg && <p role={msg.ok ? "status" : "alert"} className={`rounded-lg border px-3 py-2 text-sm ${msg.ok ? "border-green-300 bg-green-50 text-green-900" : "border-red-300 bg-red-50 text-red-900"}`}>{msg.text}</p>}
      <QueryView q={list}>
        {({ items }) => !items.length ? <Empty title="No offers yet" /> : (
          <Card>
            <ul className="divide-y">
              {items.filter((o) => o.status !== "ARCHIVED").map((o) => {
                const d = draft[o.id] ?? {};
                const set = (p: Partial<AdminOffer>) => setDraft((c) => ({ ...c, [o.id]: { ...c[o.id], ...p } }));
                return (
                  <li key={o.id} className="grid gap-3 py-3 md:grid-cols-[1.2fr_1.4fr_1fr_1fr_auto] md:items-end">
                    <div><p className="font-semibold">{o.internalName}</p><Badge tone={o.status === "PUBLISHED" ? "good" : "warn"}>{o.status}</Badge></div>
                    <F label="Location"><select className={inputClass} value={d.displayLocation ?? o.displayLocation} onChange={(e) => set({ displayLocation: e.target.value })}>{LOCATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></F>
                    <F label="Starts"><input type="datetime-local" className={inputClass} value={toLocal(d.startsAt !== undefined ? d.startsAt : o.startsAt)} onChange={(e) => set({ startsAt: fromLocal(e.target.value) })} /></F>
                    <F label="Ends"><input type="datetime-local" className={inputClass} value={toLocal(d.endsAt !== undefined ? d.endsAt : o.endsAt)} onChange={(e) => set({ endsAt: fromLocal(e.target.value) })} /></F>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.isActive ?? o.isActive} onChange={(e) => set({ isActive: e.target.checked })} /> Visible</label>
                      <button className={primaryBtn} disabled={!draft[o.id]} onClick={() => save(o)}>Save</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </QueryView>
    </div>
  );
}
