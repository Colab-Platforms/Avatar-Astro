import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { btn, card, ErrorBox, ghost, Loading, PageHeader, textLink } from "@/features/dashboard/library/ui";
import { useUserProfile } from "@/features/profile/useUserProfile";
import { useSeo } from "@/hooks/useSeo";
import { AuthApiError } from "@/lib/authClient";
import { cn } from "@/lib/utils";
import { GIFTS_KEY, orderKey } from "./api";
import { giftDetailsApi, giftDetailsKey, kundaliCount, missingWords, RELATIONSHIPS, type Address, type BirthDetails, type GiftDetails, type Member, type MemberInput, type Shipping } from "./giftDetails";
import { AddressFields, AddressSummary, BirthFields, BirthSummary, label, Message, muted, SelectField, TextField, Tick, type FieldErrors } from "./giftForms";
import { GIFT_STATUS } from "./giftStatus";
import { fmtIst } from "./offer";
import { useFocusFirstError } from "./useFocusFirstError";

type SectionKey = "subscriber" | "family" | "delivery";
const SECTION: Record<SectionKey, string> = { subscriber: "your birth details", family: "printed Kundalis", delivery: "delivery address" };
const primary = cn(btn, "min-h-[44px] px-5"), secondary = cn(ghost, "min-h-[44px]");
const EMPTY_BIRTH: BirthDetails = { name: "", dateOfBirth: null, birthTime: null, birthTimeUnknown: false, birthPlace: null };
const EMPTY_ADDRESS: Address = { name: "", line1: "", line2: "", pincode: "", city: "", state: "", country: "India" };

interface Editor {
  gift: GiftDetails;
  busy: boolean;
  /** Runs one change. Only one runs at a time, because each one moves the revision on. Rejects with the server's error. */
  run: (change: (revision: number) => Promise<GiftDetails>) => Promise<GiftDetails>;
  setUnsaved: (section: SectionKey, unsaved: boolean) => void;
}
class Busy extends Error {}

/** Sends one section and explains what went wrong, always without touching what was typed. */
function useSave(run: Editor["run"]) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const clear = () => { setErrors({}); setMessage(null); };
  const save = async (change: (revision: number) => Promise<GiftDetails>): Promise<GiftDetails | null> => {
    clear();
    try {
      return await run(change);
    } catch (err) {
      if (err instanceof Busy) return null;
      const data = (err instanceof AuthApiError && err.data) || {};
      if (data.fields) setErrors(data.fields as FieldErrors);
      else if (data.code === "STALE_REVISION") setMessage(`${(err as Error).message} What you typed is still here, and saving it will replace the other version.`);
      else if (data.code) setMessage((err as Error).message);
      else setMessage("We could not save. What you typed is still here. Check your connection and try again.");
      return null;
    }
  };
  return { errors, message, save, clear, setMessage };
}

function Section({ title, action, note, children, headingRef }: { title: string; action?: ReactNode; note?: ReactNode; children: ReactNode; headingRef?: React.Ref<HTMLHeadingElement> }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={cn(card, "min-w-0 p-5 sm:p-6")}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id={id} ref={headingRef} tabIndex={-1} className="font-home-serif text-lg font-semibold leading-snug text-[#45232A] focus:outline-none">{title}</h2>
          {note && <p className={cn(muted, "mt-1")}>{note}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Open while something is missing or being changed; otherwise it shows what is stored. */
function useSectionState(editor: Editor, key: SectionKey, complete: boolean) {
  const [editing, setEditing] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { setUnsaved } = editor;
  useEffect(() => () => setUnsaved(key, false), [key, setUnsaved]);
  const close = () => { setEditing(false); setUnsaved(key, false); heading.current?.focus(); };
  return { open: editor.gift.editable && (!complete || editing), editing, heading, edit: () => setEditing(true), close };
}

function Subscriber({ editor }: { editor: Editor }) {
  const { gift, busy, run, setUnsaved } = editor;
  const id = useId();
  const { profile } = useUserProfile();
  const missing = gift.missing.subscriber;
  const { open, editing, heading, edit, close } = useSectionState(editor, "subscriber", missing.length === 0);
  const [draft, setDraft] = useState<BirthDetails | null>(null);
  const [typedFirst, setTypedFirst] = useState(false); // before the profile arrived, so nothing was filled in
  const [saved, setSaved] = useState(false);
  const { errors, message, save, clear } = useSave(run);
  const box = useFocusFirstError(errors);
  const fromProfile = !gift.subscriber && profile ? { name: profile.fullName, dateOfBirth: profile.dateOfBirth, birthTime: profile.birthTime, birthTimeUnknown: profile.birthTimeUnknown, birthPlace: profile.birthPlace } : null;
  const value = draft ?? gift.subscriber ?? fromProfile ?? EMPTY_BIRTH;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next = await save((revision) => giftDetailsApi.save(gift.orderId, { revision, subscriber: value }));
    if (!next) return;
    setDraft(null);
    setUnsaved("subscriber", false);
    setSaved(true);
    if (!next.missing.subscriber.length) close();
  };
  return (
    <Section title="Your birth details" headingRef={heading} note="Used for the gift made for you."
      action={!open && gift.editable && <button type="button" onClick={() => { setSaved(false); edit(); }} aria-label="Change your birth details" className={secondary}>Change</button>}>
      {!open && gift.subscriber ? (
        <div className="text-sm leading-relaxed text-[#45232A]"><p className="break-words font-semibold">{gift.subscriber.name}</p><BirthSummary of={gift.subscriber} /></div>
      ) : (
        <form onSubmit={submit} noValidate>
          <div ref={box} className="space-y-4">
            {fromProfile && !typedFirst && <p className={muted}>We filled in what we have from your profile. Please check it. Changing it here does not change your profile.</p>}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <BirthFields id={id} at="subscriber." value={value} errors={errors} onChange={(v) => { if (!draft && !fromProfile) setTypedFirst(true); setDraft(v); setSaved(false); setUnsaved("subscriber", true); }} />
            </div>
            {message && <Message>{message}</Message>}
            {saved && missing.length > 0 && <Message tone="info">Saved. Still needed: {missingWords(missing).join(", ")}.</Message>}
            <Actions busy={busy} onCancel={editing && missing.length === 0 ? () => { setDraft(null); clear(); close(); } : undefined}>Save</Actions>
          </div>
        </form>
      )}
    </Section>
  );
}

const Actions = ({ busy, onCancel, children }: { busy: boolean; onCancel?: () => void; children: ReactNode }) => (
  <div className="flex flex-wrap gap-3">
    <button type="submit" aria-disabled={busy} className={cn(primary, "aria-disabled:opacity-60")}>{children}</button>
    {onCancel && <button type="button" onClick={onCancel} className={secondary}>Cancel</button>}
  </div>
);

function Delivery({ editor }: { editor: Editor }) {
  const { gift, busy, run, setUnsaved } = editor;
  const id = useId();
  const missing = [...missingWords(gift.missing.shipping), ...missingWords(gift.missing.billing, "billing ")];
  const { open, editing, heading, edit, close } = useSectionState(editor, "delivery", missing.length === 0);
  const [draft, setDraft] = useState<{ shipping: Shipping; billing: Address | null } | null>(null);
  const [saved, setSaved] = useState(false);
  const { errors, message, save, clear } = useSave(run);
  const box = useFocusFirstError(errors);
  const value = draft ?? { shipping: gift.shipping ?? { ...EMPTY_ADDRESS, landmark: "", name: gift.contact.name, phone: gift.contact.phone }, billing: gift.billing };
  const set = (v: Partial<typeof value>) => { setDraft({ ...value, ...v }); setSaved(false); setUnsaved("delivery", true); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const next = await save((revision) => giftDetailsApi.save(gift.orderId, { revision, ...value }));
    if (!next) return;
    setDraft(null);
    setUnsaved("delivery", false);
    setSaved(true);
    if (!next.missing.shipping.length && !next.missing.billing.length) close();
  };
  return (
    <Section title="Delivery address" headingRef={heading} note="All your gifts come in one parcel."
      action={!open && gift.editable && <button type="button" onClick={() => { setSaved(false); edit(); }} aria-label="Change delivery address" className={secondary}>Change</button>}>
      {!open && gift.shipping ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <AddressSummary of={gift.shipping} />
          <div><p className={muted}>Billing address</p>{gift.billing ? <AddressSummary of={gift.billing} /> : <p className="text-sm text-[#45232A]">Same as delivery</p>}</div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <div ref={box} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TextField id={`${id}-to`} title="Who will receive it" value={value.shipping.name} onChange={(name) => set({ shipping: { ...value.shipping, name } })} error={errors["shipping.name"]} maxLength={80} autoComplete="shipping name" />
              <TextField id={`${id}-phone`} title="Mobile number" type="tel" value={value.shipping.phone} onChange={(phone) => set({ shipping: { ...value.shipping, phone } })} error={errors["shipping.phone"]} maxLength={20} autoComplete="shipping tel" />
              <AddressFields id={`${id}-s`} at="shipping." group="shipping" value={value.shipping} onChange={(shipping) => set({ shipping })} errors={errors} />
              <TextField id={`${id}-landmark`} title="Landmark (optional)" value={value.shipping.landmark} onChange={(landmark) => set({ shipping: { ...value.shipping, landmark } })} error={errors["shipping.landmark"]} maxLength={120} autoComplete="off" className="sm:col-span-2" />
            </div>
            <Tick id={`${id}-same`} checked={!value.billing} onChange={(same) => set({ billing: same ? null : { ...EMPTY_ADDRESS, name: value.shipping.name } })}>My billing address is the same</Tick>
            {value.billing && (
              <fieldset className="min-w-0">
                <legend className="mb-3 font-semibold text-[#45232A]">Billing address</legend>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <TextField id={`${id}-bname`} title="Name on the bill" value={value.billing.name} onChange={(name) => set({ billing: { ...value.billing!, name } })} error={errors["billing.name"]} maxLength={80} autoComplete="billing name" className="sm:col-span-2" />
                  <AddressFields id={`${id}-b`} at="billing." group="billing" value={value.billing} onChange={(billing) => set({ billing })} errors={errors} />
                </div>
              </fieldset>
            )}
            {message && <Message>{message}</Message>}
            {saved && missing.length > 0 && <Message tone="info">Saved. Still needed: {missing.join(", ")}.</Message>}
            <Actions busy={busy} onCancel={editing && missing.length === 0 ? () => { setDraft(null); clear(); close(); } : undefined}>Save</Actions>
          </div>
        </form>
      )}
    </Section>
  );
}

function MemberForm({ editor, member, onDone }: { editor: Editor; member: Member | null; onDone: () => void }) {
  const { gift, busy, run, setUnsaved } = editor;
  const id = useId();
  const { profile } = useUserProfile();
  const [value, setValue] = useState<MemberInput>(() => {
    if (!member) return { ...EMPTY_BIRTH, relationship: "" };
    const { id: _id, ...rest } = member;
    return rest;
  });
  const { errors, message, save } = useSave(run);
  const box = useFocusFirstError(errors);
  useEffect(() => { box.current?.querySelector<HTMLElement>("select")?.focus(); }, [box]);
  const set = (v: MemberInput) => { setValue(v); setUnsaved("family", true); };
  const relate = (relationship: string) => {
    const self = gift.subscriber ?? (profile ? { name: profile.fullName, dateOfBirth: profile.dateOfBirth, birthTime: profile.birthTime, birthTimeUnknown: profile.birthTimeUnknown, birthPlace: profile.birthPlace } : null);
    const blank = !value.name && !value.dateOfBirth && !value.birthTime && !value.birthPlace;
    set({ ...value, ...(relationship === "Self" && blank && self ? self : {}), relationship });
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await save((revision) => (member ? giftDetailsApi.change(gift.orderId, member.id, revision, value) : giftDetailsApi.add(gift.orderId, value)))) onDone();
  };
  return (
    <form onSubmit={submit} noValidate aria-label={member ? `Change ${member.name}` : "Add a family member"} className="rounded-xl border border-[#EBCBBE] bg-[#FCEAE1]/40 p-4">
      <div ref={box} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField id={`${id}-relationship`} title="Relationship to you" value={value.relationship} onChange={relate} error={errors.relationship} options={RELATIONSHIPS} placeholder="Choose one" />
          <BirthFields id={id} value={value} onChange={set} errors={errors} unknownLabel="The birth time is not known" />
        </div>
        {message && <Message>{message}</Message>}
        <Actions busy={busy} onCancel={onDone}>{member ? "Save" : "Add to the list"}</Actions>
      </div>
    </form>
  );
}

function Family({ editor }: { editor: Editor }) {
  const { gift, run, setUnsaved } = editor;
  const max = gift.needs.family;
  const [chosen, setForm] = useState<Member | "new" | null>(null);
  const form = gift.editable ? chosen : null;
  const [removing, setRemoving] = useState<Member | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { message, save, setMessage, clear } = useSave(run);
  useEffect(() => () => setUnsaved("family", false), [setUnsaved]);
  const done = () => { setForm(null); setUnsaved("family", false); heading.current?.focus(); };
  const show = (f: Member | "new") => { clear(); setForm(f); };
  const remove = async (m: Member) => {
    // Already gone, for example when the answer to the first try was lost: read the list again and carry on.
    const next = await save(() => giftDetailsApi.remove(gift.orderId, m.id).catch((err) => { if (err instanceof AuthApiError && err.status === 404) return giftDetailsApi.get(gift.orderId); throw err; }));
    if (next) heading.current?.focus();
    else setMessage((old) => old?.replace("What you typed is still here.", `${m.name} is still on the list.`) ?? old);
  };
  return (
    <Section title="Printed Kundalis" headingRef={heading} note={gift.editable ? `We print one Kundali for each person you add, up to ${max}. You can add yourself.` : undefined}>
      <p role="status" className="text-sm font-semibold text-[#45232A]">{gift.members.length} of {max} family {max === 1 ? "member" : "members"} added</p>
      {gift.members.length > 0 && (
        <ul className="mt-2 divide-y divide-[#EBCBBE] border-y border-[#EBCBBE]">
          {gift.members.map((m) => (
            <li key={m.id} className="py-4">
              {form !== null && form !== "new" && form.id === m.id ? <MemberForm editor={editor} member={m} onDone={done} /> : (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 text-sm leading-relaxed text-[#45232A]"><p className="break-words font-semibold">{m.name}</p><p>{m.relationship}</p><BirthSummary of={m} /></div>
                  {gift.editable && form === null && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => show(m)} aria-label={`Change ${m.name}`} className={secondary}>Change</button>
                      <button type="button" onClick={() => setRemoving(m)} aria-label={`Remove ${m.name}`} className={secondary}>Remove</button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 space-y-4 empty:hidden">
        {gift.editable && message && <Message>{message}</Message>}
        {form === "new" && <MemberForm editor={editor} member={null} onDone={done} />}
        {gift.editable && form === null && gift.members.length < max && <button type="button" onClick={() => show("new")} className={secondary}>Add a family member</button>}
      </div>
      <AlertDialog open={!!removing} onOpenChange={(open) => { if (!open) setRemoving(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="break-words">Remove {removing?.name}?</AlertDialogTitle>
            <AlertDialogDescription>We will not print a Kundali for this person. You can add them again later.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (removing) void remove(removing); }}>Remove</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  );
}

/** One line per gift, with the Kundalis counted as they will really be printed. */
const ParcelList = ({ gift, count }: { gift: GiftDetails; count: number }) => (
  <ul className="space-y-1 text-sm leading-relaxed text-[#45232A]">
    {gift.items.map((i) => <li key={i.code} className="break-words">{i.requirement === "FAMILY_BIRTH" ? (count ? kundaliCount(count) : "No printed Kundalis") : `${i.quantity} × ${i.title}`}</li>)}
  </ul>
);

const fewerText = (count: number, max: number) =>
  count === 0 ? (max === 1 ? "No Kundali will be printed, and it will not be sent later." : `No Kundalis will be printed. The ${max} in this offer will not be sent later.`)
  : `Only ${count} of the ${max} Kundalis will be printed. The other ${max - count} will not be sent later.`;

function Review({ editor, unsaved, onConfirmed }: { editor: Editor; unsaved: SectionKey[]; onConfirmed: () => void }) {
  const { gift, busy, run } = editor;
  const id = useId();
  const count = gift.members.length, max = gift.needs.family;
  const fewer = max > 0 && count < max, consent = max > 0 && count > 0;
  const [acceptFewer, setAcceptFewer] = useState(false);
  const [familyConsent, setFamilyConsent] = useState(false);
  const { errors, message, save, clear, setMessage } = useSave(run);
  const [unticked, setUnticked] = useState<FieldErrors>({});
  const shown = { ...errors, ...unticked };
  const box = useFocusFirstError(unticked);
  const missing = [gift.missing.subscriber.length && SECTION.subscriber, (gift.missing.shipping.length || gift.missing.billing.length) && SECTION.delivery].filter(Boolean);

  const confirm = async () => {
    const found: FieldErrors = {};
    if (fewer && !acceptFewer) found.acceptFewer = "Please confirm this, or add more family members.";
    if (consent && !familyConsent) found.familyConsent = "Please confirm that you may share these details.";
    clear();
    setUnticked(found);
    if (Object.keys(found).length) return;
    const next = await save((revision) => giftDetailsApi.submit(gift.orderId, { revision, kundaliCount: count, familyConsent: consent && familyConsent, acceptFewer: fewer && acceptFewer }));
    if (next) onConfirmed();
    else setMessage((old) => old?.replace(/ ?What you typed is still here.*$/, old.startsWith("We could not") ? " Your details are safe. Check your connection and try again." : "") ?? old);
  };
  return (
    <Section title="Review and confirm">
      <div ref={box} className="space-y-4">
        {unsaved.length > 0 ? <Message tone="info">You have changes that are not saved yet: {unsaved.map((k) => SECTION[k]).join(", ")}. Save or cancel them first.</Message>
          : missing.length > 0 ? <p className={muted}>Still needed: {missing.join(", ")}. You can come back to finish this later.</p>
          : (
            <>
              <div><p className={label}>Your parcel will contain</p><ParcelList gift={gift} count={count} /></div>
              <div>
                {fewer && <Tick id={`${id}-fewer`} checked={acceptFewer} onChange={(v) => { setAcceptFewer(v); setUnticked({}); }} error={shown.acceptFewer}>{fewerText(count, max)}</Tick>}
                {consent && <Tick id={`${id}-consent`} checked={familyConsent} onChange={(v) => { setFamilyConsent(v); setUnticked({}); }} error={shown.familyConsent}>I have permission to share the details of the people I added, so that their Kundalis can be made.</Tick>}
              </div>
              {message && <Message>{message}</Message>}
              {errors.kundaliCount && <Message>{errors.kundaliCount}</Message>}
              <button type="button" onClick={() => void confirm()} aria-disabled={busy} className={cn(primary, "aria-disabled:opacity-60")}>Confirm details</button>
              <p className={muted}>You can still change them until we start preparing your gifts.</p>
            </>
          )}
      </div>
    </Section>
  );
}

function Status({ editor, notice, headingRef }: { editor: Editor; notice: string | null; headingRef: React.Ref<HTMLHeadingElement> }) {
  const { gift, busy, run } = editor;
  const { message, save } = useSave(run);
  const { title, text } = GIFT_STATUS[gift.status];
  const reopen = () => save(() => giftDetailsApi.reopen(gift.orderId));
  const count = gift.requestedKundalis ?? 0;
  return (
    <div className={cn(card, "p-5 sm:p-6")}>
      <h2 ref={headingRef} tabIndex={-1} className="font-home-serif text-lg font-semibold leading-snug text-[#45232A] focus:outline-none">{title}</h2>
      <div className="mt-1 space-y-4">
        <p className={muted}>
          {gift.status === "NEEDS_DETAILS" ? "Fill in the sections in any order. Save each one, and come back whenever you like."
            : gift.status === "PREPARING" ? <>We are already preparing them, so the details can no longer be changed here. If something is wrong, please <Link to="/contact" className="font-medium text-[#7A2E0A] underline underline-offset-4">contact us</Link> with your order number.</>
            : text}
        </p>
        {gift.clarification && <blockquote className="whitespace-pre-line break-words rounded-xl border border-[#EBCBBE] bg-[#FCEAE1]/60 px-4 py-3 text-sm leading-relaxed text-[#45232A]">{gift.clarification}</blockquote>}
        {gift.shipment && (
          <div className="text-sm leading-relaxed text-[#45232A]">
            <p className="break-words"><span className={label}>{gift.shipment.courier}</span><span className="block break-all">Tracking number {gift.shipment.trackingNumber}</span></p>
            {gift.shipment.trackingUrl && <a href={gift.shipment.trackingUrl} target="_blank" rel="noopener noreferrer" className={cn(secondary, "mt-3 inline-flex items-center")}>Track parcel<span className="sr-only"> (opens in a new tab)</span></a>}
          </div>
        )}
        {notice && <Message>{notice}</Message>}
        {!gift.editable && gift.submittedAt && gift.status !== "CANCELLED" && (
          <div><p className={label}>You confirmed on {fmtIst(gift.submittedAt)}</p><ParcelList gift={gift} count={count} /></div>
        )}
        {message && <Message>{message}</Message>}
        {gift.status === "DETAILS_SENT" && <button type="button" onClick={() => void reopen()} aria-disabled={busy} className={secondary}>Change details</button>}
      </div>
    </div>
  );
}

function Details({ gift, setGift, reload }: { gift: GiftDetails; setGift: (g: GiftDetails) => void; reload: () => Promise<GiftDetails | undefined> }) {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const latest = useRef(gift);
  latest.current = gift;
  const [unsaved, setUnsavedMap] = useState<Partial<Record<SectionKey, boolean>>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const setUnsaved = useCallback((k: SectionKey, v: boolean) => setUnsavedMap((m) => (!!m[k] === v ? m : { ...m, [k]: v })), []);
  const open = (Object.keys(SECTION) as SectionKey[]).filter((k) => unsaved[k]);

  // Typed details are not kept in the browser, so leaving the site by accident has to be asked about.
  const hasUnsaved = gift.editable && open.length > 0;
  useEffect(() => {
    if (!hasUnsaved) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [hasUnsaved]);

  const run: Editor["run"] = async (change) => {
    if (running.current) throw new Busy();
    running.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const next = await change(latest.current.revision);
      setGift(next);
      return next;
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 409) {
        const now = await reload();
        // The form is about to disappear. The status says why; here we say what happened to the change.
        if (now && !now.editable) { setNotice("Your last change was not saved."); heading.current?.focus(); }
      }
      throw err;
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  const editor: Editor = { gift, busy, run, setUnsaved };
  return (
    <div className="max-w-3xl space-y-5">
      <Status editor={editor} notice={notice} headingRef={heading} />
      {(gift.editable || gift.subscriber) && gift.needs.subscriberBirth && <Subscriber editor={editor} />}
      {gift.needs.family > 0 && <Family editor={editor} />}
      {(gift.editable || gift.shipping) && <Delivery editor={editor} />}
      {gift.editable && <Review key={gift.members.map((m) => m.id).join()} editor={editor} unsaved={open} onConfirmed={() => heading.current?.focus()} />}
    </div>
  );
}

/** Everything the team needs to send one parcel. Details stay with this order; the profile is only read. */
export default function GiftDetailsPage() {
  const { orderId = "" } = useParams();
  const queryClient = useQueryClient();
  useSeo({ title: "Gift details | MyBhagya" });
  const key = giftDetailsKey(orderId);
  // Read once and never behind the customer's back: a new revision may only arrive together with an answer they see.
  const { data: gift, error, isPending, refetch } = useQuery({
    queryKey: key, queryFn: () => giftDetailsApi.get(orderId), gcTime: 0, staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false,
    retry: (count, err) => !(err instanceof AuthApiError && err.status === 404) && count < 1,
  });
  const setGift = (g: GiftDetails) => {
    queryClient.setQueryData(key, g);
    void queryClient.invalidateQueries({ queryKey: GIFTS_KEY });
    void queryClient.invalidateQueries({ queryKey: orderKey(orderId) });
  };
  const missing = error instanceof AuthApiError && error.status === 404;
  return (
    <>
      <Link to="/dashboard/gifts" className={cn(textLink, "mb-3 inline-flex min-h-[44px] items-center")}>Back to My Gifts</Link>
      <PageHeader title="Gift details" sub={gift ? `${gift.offerTitle}, order ${gift.orderNumber}` : undefined} />
      {isPending ? <Loading label="Loading your gift details" />
        : gift ? <Details key={orderId} gift={gift} setGift={setGift} reload={() => refetch().then((r) => r.data)} />
        : missing ? <p className={muted}>We could not find these gifts. Check that you are signed in to the account you used to buy them.</p>
        : <ErrorBox error={error} onRetry={() => void refetch()} />}
    </>
  );
}
