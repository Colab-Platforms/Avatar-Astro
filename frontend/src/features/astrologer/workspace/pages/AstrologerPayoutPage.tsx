import { useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { btn, card, ErrorBox, field, ghost, labelCls, Loading, PageHeader } from "@/features/dashboard/library/ui";
import { useOwnPayout, useSubmitPayout } from "../hooks/useAstrologerWorkspace";
import { digitsOnly, normaliseCode, upper, validatePayoutForm, type AccountType, type BankProofType, type PayoutFormValues } from "../payoutValidation";
import type { MaskedPayout, OwnPayout } from "../types";

const ACCEPT = "application/pdf,image/jpeg,image/png";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const DECLARATION = "This bank account is in my own name, the details are correct, and I consent to Bhagya using them to pay me and for tax deduction (TDS).";

const PROOF_LABEL: Record<BankProofType, string> = {
  CANCELLED_CHEQUE: "Cancelled cheque",
  PASSBOOK: "Passbook front page",
  BANK_STATEMENT: "Bank statement (last 3 months)",
};
const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = { SAVINGS: "Savings", CURRENT: "Current" };

/** Payout (bank + PAN) details for manual KYC. Publishing unlocks once these are verified. */
export default function AstrologerPayoutPage() {
  const payout = useOwnPayout();
  const [editing, setEditing] = useState(false);

  return (
    <section className="w-full">
      <PageHeader
        eyebrow="Astrologer"
        title="Payout details"
        sub="Add the bank account we should pay you in. Our team checks these details by hand before your profile can be published."
      />
      {payout.isLoading ? (
        <Loading label="Loading your payout details…" />
      ) : payout.error || !payout.data ? (
        <ErrorBox error={payout.error as Error | null} onRetry={() => payout.refetch()} />
      ) : (
        <PayoutBody data={payout.data} editing={editing} setEditing={setEditing} />
      )}
    </section>
  );
}

function PayoutBody({ data, editing, setEditing }: { data: OwnPayout; editing: boolean; setEditing: (v: boolean) => void }) {
  if (data.status === "NOT_SUBMITTED") return <PayoutForm onDone={() => setEditing(false)} />;

  if (data.status === "REJECTED") {
    return (
      <div className="space-y-6">
        <Notice tone="error" title="Your payout details need changes">
          {data.current?.rejectionReason ?? "We couldn't verify your bank details. Please check them and submit again."}
        </Notice>
        <PayoutForm prefill={data.current} onDone={() => setEditing(false)} />
      </div>
    );
  }

  const changePending = data.pendingChange?.status === "PENDING";
  return (
    <div className="space-y-6">
      {data.status === "PENDING" && <Notice tone="info" title="Under review">We'll email you once our team has checked your details.</Notice>}
      {changePending && <Notice tone="info" title="Change under review">Your new details will replace the current ones once they're verified. Payouts continue to the verified account meanwhile.</Notice>}
      {data.pendingChange?.status === "REJECTED" && (
        <Notice tone="error" title="Your requested change was rejected">{data.pendingChange.rejectionReason ?? "Please check the new details and try again."}</Notice>
      )}
      {data.current && <PayoutSummaryCard payout={data.current} />}
      {data.status === "VERIFIED" && !changePending && (
        editing ? (
          <div className="space-y-3">
            <p className="text-sm text-[#6E5D4E]">Your new details will be reviewed before they replace the current ones.</p>
            <PayoutForm prefill={data.current} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
          </div>
        ) : (
          <button type="button" className={ghost} onClick={() => setEditing(true)}>Change details</button>
        )
      )}
    </div>
  );
}

function Notice({ tone, title, children }: { tone: "info" | "error"; title: string; children: React.ReactNode }) {
  const cls = tone === "error" ? "border-red-200 bg-red-50 text-red-900" : "border-[#EBCBBE] bg-[#FCEAE1]/60 text-[#45232A]";
  const Icon = tone === "error" ? AlertTriangle : Clock;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex gap-3 rounded-2xl border p-4 ${cls}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm">{children}</p>
      </div>
    </div>
  );
}

function PayoutSummaryCard({ payout }: { payout: MaskedPayout }) {
  const badge =
    payout.status === "VERIFIED" ? (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#E3EBDD] px-2.5 py-0.5 text-xs font-medium text-[#3F5E3D]"><CheckCircle2 className="h-3.5 w-3.5" /> Verified</span>
    ) : (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#F6E7D2] px-2.5 py-0.5 text-xs font-medium text-[#8A5A12]"><Clock className="h-3.5 w-3.5" /> Under review</span>
    );
  const rows: [string, string][] = [
    ["Account holder", payout.accountHolderName],
    ["Account number", payout.accountNumberMasked],
    ["IFSC", payout.ifsc],
    ["Account type", ACCOUNT_TYPE_LABEL[payout.accountType]],
    ["Bank", [payout.bankName, payout.branchName].filter(Boolean).join(", ")],
    ["PAN", payout.panMasked],
    ["Name on PAN", payout.nameOnPan],
    ["GSTIN", payout.gstinMasked ?? "—"],
    ["Bank proof", `${PROOF_LABEL[payout.bankProofType]} (${payout.bankProofFileName})`],
    ["PAN card", payout.panCardFileName],
  ];
  return (
    <div className={`${card} p-5`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="font-home-serif text-base font-semibold text-[#45232A]">Bank account on file</p>
        {badge}
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className={labelCls}>{k}</dt>
            <dd className="mt-0.5 break-words text-sm text-[#45232A]">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function emptyValues(prefill?: MaskedPayout | null): PayoutFormValues {
  // Only non-sensitive fields are prefilled; the account number, PAN and files are always re-entered.
  return {
    accountHolderName: prefill?.accountHolderName ?? "",
    accountNumber: "",
    accountNumberConfirm: "",
    ifsc: prefill?.ifsc ?? "",
    accountType: prefill?.accountType ?? "SAVINGS",
    bankName: prefill?.bankName ?? "",
    branchName: prefill?.branchName ?? "",
    pan: "",
    nameOnPan: prefill?.nameOnPan ?? "",
    // Never prefilled: the GSTIN contains the PAN, which the server does not send back.
    gstin: "",
    bankProofType: prefill?.bankProofType ?? "CANCELLED_CHEQUE",
    declarationAccepted: false,
  };
}

function PayoutForm({ prefill, onDone, onCancel }: { prefill?: MaskedPayout | null; onDone: () => void; onCancel?: () => void }) {
  const submit = useSubmitPayout();
  const [v, setV] = useState<PayoutFormValues>(() => emptyValues(prefill));
  const [panCard, setPanCard] = useState<File | null>(null);
  const [bankProof, setBankProof] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof PayoutFormValues>(k: K) => (value: PayoutFormValues[K]) => setV((f) => ({ ...f, [k]: value }));
  const text = (k: keyof PayoutFormValues, max: number) => ({
    value: v[k] as string,
    maxLength: max,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k)(e.target.value as never),
  });
  // Codes are normalised on change rather than limited by maxLength, so pasted values keep every character.
  const code = (k: "ifsc" | "pan" | "gstin", max: number) => ({
    value: v[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k)(normaliseCode(e.target.value, max)),
  });

  function pickFile(setter: (f: File | null) => void) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0] ?? null;
      if (file && !ACCEPT.split(",").includes(file.type)) {
        e.target.value = "";
        setError("Please choose a PDF, JPG or PNG file.");
        return;
      }
      if (file && file.size > MAX_FILE_BYTES) {
        e.target.value = "";
        setError("Each file must be 10 MB or smaller.");
        return;
      }
      setError(null);
      setter(file);
    };
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problem = validatePayoutForm(v) ?? (!panCard || !bankProof ? "Upload both your PAN card and bank proof." : null);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    const form = new FormData();
    form.append("accountHolderName", v.accountHolderName.trim());
    form.append("accountNumber", digitsOnly(v.accountNumber));
    form.append("accountNumberConfirm", digitsOnly(v.accountNumberConfirm));
    form.append("ifsc", upper(v.ifsc));
    form.append("accountType", v.accountType);
    form.append("bankName", v.bankName.trim());
    form.append("branchName", v.branchName.trim());
    form.append("pan", upper(v.pan));
    form.append("nameOnPan", v.nameOnPan.trim());
    form.append("gstin", upper(v.gstin));
    form.append("bankProofType", v.bankProofType);
    form.append("declarationAccepted", String(v.declarationAccepted));
    form.append("panCard", panCard!);
    form.append("bankProof", bankProof!);
    await submit.mutateAsync(form).then(onDone).catch(() => {});
  }

  return (
    <form onSubmit={onSubmit} className={`${card} space-y-5 p-5`} noValidate>
      <fieldset className="space-y-4">
        <legend className="font-home-serif text-base font-semibold text-[#45232A]">Bank account</legend>
        <Field label="Account holder name" hint="Exactly as on your bank records — it must match your PAN card">
          <input className={field} autoComplete="name" {...text("accountHolderName", 100)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Account number">
            <input className={field} inputMode="numeric" autoComplete="off" {...text("accountNumber", 24)} />
          </Field>
          <Field label="Confirm account number">
            <input className={field} inputMode="numeric" autoComplete="off" onPaste={(e) => e.preventDefault()} {...text("accountNumberConfirm", 24)} />
          </Field>
          <Field label="IFSC code" hint="11 characters, e.g. SBIN0001234">
            <input className={`${field} uppercase`} autoComplete="off" {...code("ifsc", 11)} />
          </Field>
          <Field label="Account type">
            <select className={field} value={v.accountType} onChange={(e) => set("accountType")(e.target.value as AccountType)}>
              {(Object.keys(ACCOUNT_TYPE_LABEL) as AccountType[]).map((t) => <option key={t} value={t}>{ACCOUNT_TYPE_LABEL[t]}</option>)}
            </select>
          </Field>
          <Field label="Bank name">
            <input className={field} {...text("bankName", 100)} />
          </Field>
          <Field label="Branch (optional)">
            <input className={field} {...text("branchName", 100)} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-home-serif text-base font-semibold text-[#45232A]">Tax details</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="PAN" hint="10 characters, e.g. ABCDE1234F">
            <input className={`${field} uppercase`} autoComplete="off" {...code("pan", 10)} />
          </Field>
          <Field label="Name as on PAN card">
            <input className={field} {...text("nameOnPan", 100)} />
          </Field>
          <Field label="GSTIN (optional)" hint="Only if you are GST-registered">
            <input className={`${field} uppercase`} autoComplete="off" {...code("gstin", 15)} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-home-serif text-base font-semibold text-[#45232A]">Documents</legend>
        <p className="text-xs text-[#6E5D4E]">PDF, JPG or PNG, up to 10 MB each. The bank proof must show your name, account number and IFSC.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="PAN card">
            <input type="file" accept={ACCEPT} className="block w-full text-sm text-[#45232A]" onChange={pickFile(setPanCard)} />
          </Field>
          <Field label="Bank proof">
            <select className={`${field} mb-2`} value={v.bankProofType} onChange={(e) => set("bankProofType")(e.target.value as BankProofType)}>
              {(Object.keys(PROOF_LABEL) as BankProofType[]).map((t) => <option key={t} value={t}>{PROOF_LABEL[t]}</option>)}
            </select>
            <input type="file" accept={ACCEPT} className="block w-full text-sm text-[#45232A]" onChange={pickFile(setBankProof)} />
          </Field>
        </div>
      </fieldset>

      <label className="flex items-start gap-2 text-sm text-[#45232A]">
        <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-[#3A1C0C]" checked={v.declarationAccepted} onChange={(e) => set("declarationAccepted")(e.target.checked)} />
        {DECLARATION}
      </label>

      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className={btn} disabled={submit.isPending}>
          {submit.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Submit for verification
        </button>
        {onCancel && <button type="button" className={ghost} onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-xs text-[#8C7A6B]">{hint}</span>}
    </label>
  );
}
