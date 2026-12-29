import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { AuthApiError } from "@/lib/authClient";
import { formatPaise } from "@/features/subscription/offer";
import { errorMessage, panelSend } from "../panel/api";
import { inputClass, primaryBtn } from "../panel/ui";
import { ActionButton } from "./ActionButton";
import { FormField } from "./FormField";
import { fmtIst } from "./ist";
import { latestStarted, type OfferDetail, type Plan } from "./offers";

const panel = "max-h-[90dvh] w-[calc(100%-2rem)] grid-cols-1 overflow-y-auto rounded-xl bg-white";

/** Radix returns focus only to its own Trigger. These dialogs are opened from code, so they remember what had focus. */
function useReturnFocus() {
  const opener = useRef(document.activeElement);
  return () => { if (opener.current instanceof HTMLElement) opener.current.focus(); };
}

/** Stays open while the action runs, and keeps any error inside, next to the button that caused it. */
export function ConfirmDialog({ title, action, busy, error, onConfirm, onClose, children }: { title: string; action: string; busy: boolean; error: string | null; onConfirm: () => void; onClose: () => void; children: ReactNode }) {
  const returnFocus = useReturnFocus();
  return (
    <AlertDialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <AlertDialogContent className={panel} onCloseAutoFocus={returnFocus}>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription asChild><div className="space-y-3 text-sm leading-relaxed text-[#4A423A]">{children}</div></AlertDialogDescription>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{error}</p>}
        <AlertDialogFooter className="gap-2 sm:space-x-0">
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <ActionButton primary off={busy} onClick={onConfirm}>{action}</ActionButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** The last look before customers see a change. The list of changes is the server's, made from the saved draft. */
export function PublishDialog({ offer, busy, error, onPublish, onClose }: { offer: OfferDetail; busy: boolean; error: string | null; onPublish: (reason: string) => void; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const draft = offer.draft!;
  const now = Date.now();
  const later = draft.startsAt !== null && Date.parse(draft.startsAt) > now;
  const price = formatPaise(draft.pricePaise ?? 0);
  // Publishing also switches a turned-off offer on, so with a later start the previous version is on sale again until then.
  const before = offer.live ?? (offer.disabledAt ? latestStarted(offer, now) : null);
  const until = before && !(before.endsAt && Date.parse(before.endsAt) <= now) ? before : null;
  return (
    <ConfirmDialog title={later ? `Schedule version ${draft.versionNumber}?` : `Publish version ${draft.versionNumber}?`} action={later ? `Schedule ${price}` : `Publish at ${price}`} busy={busy} error={error} onConfirm={() => onPublish(reason.trim())} onClose={onClose}>
      {offer.changes.length > 0
        ? <ul className="list-disc space-y-1 break-words pl-5 text-[#1F1B16]">{offer.changes.map((c) => <li key={c}>{c}</li>)}</ul>
        : <p>Nothing customers can see has changed.</p>}
      {offer.disabledAt && <p>This offer is turned off. Publishing turns it back on.</p>}
      {later
        ? <p>Starts {fmtIst(draft.startsAt!)}. {!until ? "Nothing is on sale until then." : offer.live ? `Until then customers keep seeing ${formatPaise(until.pricePaise!)}.` : `Until then customers can buy it at ${formatPaise(until.pricePaise!)} again.`}</p>
        : <p>Customers see this as soon as you publish.</p>}
      {!later && offer.scheduled && <p>The scheduled {formatPaise(offer.scheduled.pricePaise!)} still takes over on {fmtIst(offer.scheduled.effectiveFrom!)}.</p>}
      {draft.endsAt && <p>It ends on {fmtIst(draft.endsAt)}.</p>}
      <p>Orders that are already paid keep the price and gifts they were bought with.</p>
      <FormField id="publish-reason" label="Reason (optional)" hint="Kept in the version history.">
        {(a) => <input {...a} className={inputClass} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />}
      </FormField>
    </ConfirmDialog>
  );
}

export function NewPlanDialog({ onCreated, onClose }: { onCreated: (plan: Plan) => void; onClose: () => void }) {
  const returnFocus = useReturnFocus();
  const [name, setName] = useState("");
  const [days, setDays] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null); setFields({});
    try {
      onCreated(await panelSend<Plan>("POST", "/subscriptions/plans", { name, durationDays: days.trim() === "" ? null : Number(days) }));
    } catch (err) {
      if (err instanceof AuthApiError && err.data?.code === "INVALID_FIELDS") setFields(err.data.fields as Record<string, string>);
      else setError(errorMessage(err));
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className={panel} onCloseAutoFocus={returnFocus}>
        <DialogTitle>New plan</DialogTitle>
        <DialogDescription>The subscription a customer gets when they buy the offer.</DialogDescription>
        <form className="space-y-4" onSubmit={submit} noValidate>
          <FormField id="plan-name" label="Plan name (optional)" hint="Leave empty to call it “MyBhagya subscription”." error={fields.name}>{(a) => <input {...a} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />}</FormField>
          <FormField id="plan-days" label="How many days it lasts" hint="Counted from the day the customer pays. 365 is one year." error={fields.durationDays}>{(a) => <input {...a} inputMode="numeric" className={inputClass} value={days} onChange={(e) => setDays(e.target.value)} />}</FormField>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-900">{error}</p>}
          <div className="flex justify-end"><button type="submit" className={primaryBtn} disabled={busy}>Add plan</button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
