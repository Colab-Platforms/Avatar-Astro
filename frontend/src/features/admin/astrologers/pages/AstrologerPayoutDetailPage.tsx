import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { Badge, Card, ErrorState, fmtDate, ghostBtn, inputClass, Loading, PageHeader, primaryBtn } from "@/features/admin/panel/ui";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAdminPayout, useRejectPayout, useVerifyPayout } from "../hooks/useAdminAstrologers";
import type { AdminPayoutDetail, BankProofType } from "../types";
import { PAYOUT_LABEL, PAYOUT_TONE } from "../payoutLabels";

const PROOF_LABEL: Record<BankProofType, string> = {
  CANCELLED_CHEQUE: "Cancelled cheque",
  PASSBOOK: "Passbook front page",
  BANK_STATEMENT: "Bank statement",
};

/** Full payout details for manual KYC. Every open is recorded in the admin audit log. */
export default function AstrologerPayoutDetailPage() {
  const { id = "" } = useParams();
  const payout = useAdminPayout(id);

  return (
    <div>
      <Link to="/admin/astrologers/payouts" className="mb-3 inline-block text-sm text-[#803003] underline">← All payout submissions</Link>
      {payout.isLoading && <Loading label="Loading payout details…" />}
      {payout.error && <ErrorState message="Could not load these payout details." onRetry={() => payout.refetch()} />}
      {payout.data && <PayoutReview p={payout.data} />}
    </div>
  );
}

function PayoutReview({ p }: { p: AdminPayoutDetail }) {
  const verify = useVerifyPayout(p.id);
  const reject = useRejectPayout(p.id);
  const pending = p.status === "PENDING";

  const rows: [string, string][] = [
    ["Account holder name", p.accountHolderName],
    ["Name on PAN", p.nameOnPan],
    ["Account number", p.accountNumber],
    ["IFSC", p.ifsc],
    ["Account type", p.accountType === "SAVINGS" ? "Savings" : "Current"],
    ["Bank", [p.bankName, p.branchName].filter(Boolean).join(", ")],
    ["PAN", p.pan],
    ["GSTIN", p.gstin ?? "—"],
    ["Declaration accepted", fmtDate(p.declarationAcceptedAt)],
    ["Submitted", fmtDate(p.submittedAt)],
  ];

  return (
    <>
      <PageHeader
        title={p.profile.displayName}
        subtitle={p.isChange ? "Change request — replaces the verified account only once verified." : "Payout details submission"}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={PAYOUT_TONE[p.status]}>{PAYOUT_LABEL[p.status]}</Badge>
            <Link to={`/admin/astrologers/applications/${p.profile.applicationId}`} className={ghostBtn}>Open application</Link>
            {pending && (
              <>
                <button type="button" className={primaryBtn} disabled={verify.isPending || reject.isPending} onClick={() => verify.mutate()}>Verify</button>
                <RejectDialog busy={reject.isPending} onConfirm={(reason, notes) => reject.mutate({ reason, notes })} />
              </>
            )}
          </div>
        }
      />

      {pending && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Check that the account holder name matches the name on the PAN card, and that the account number and IFSC match the bank proof.
        </p>
      )}
      {p.status === "REJECTED" && p.rejectionReason && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">Rejected: {p.rejectionReason}</p>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card title="Details">
          <dl className="grid gap-3 sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-medium text-[#6B6259]">{k}</dt>
                <dd className="mt-0.5 break-words font-mono text-sm text-[#1F1B16]">{v}</dd>
              </div>
            ))}
          </dl>
          {p.reviewNotes && <p className="mt-4 text-sm text-[#6B6259]">Internal notes: {p.reviewNotes}</p>}
        </Card>

        <div className="space-y-4">
          <Card title="Proofs" description="Links expire after 5 minutes. Reload the page for fresh ones.">
            <ul className="space-y-2 text-sm">
              <li>
                <a href={p.panCardUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-[#803003] underline">
                  PAN card <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <span className="block text-xs text-[#6B6259]">{p.panCardFileName}</span>
              </li>
              <li>
                <a href={p.bankProofUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-[#803003] underline">
                  {PROOF_LABEL[p.bankProofType]} <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <span className="block text-xs text-[#6B6259]">{p.bankProofFileName}</span>
              </li>
            </ul>
          </Card>

          <Card title="History">
            <ul className="space-y-2 text-sm">
              {p.history.map((h) => (
                <li key={h.id} className={h.id === p.id ? "font-medium" : undefined}>
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone={PAYOUT_TONE[h.status]}>{PAYOUT_LABEL[h.status]}</Badge>
                    {h.isCurrent && <Badge>Current</Badge>}
                    {h.id === p.id ? (
                      <span className="text-[#6B6259]">{fmtDate(h.submittedAt)} (this one)</span>
                    ) : (
                      <Link to={`/admin/astrologers/payouts/${h.id}`} className="text-[#803003] underline">{fmtDate(h.submittedAt)}</Link>
                    )}
                  </span>
                  {h.rejectionReason && <span className="mt-0.5 block text-xs text-[#6B6259]">{h.rejectionReason}</span>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

function RejectDialog({ onConfirm, busy }: { onConfirm: (reason: string, notes?: string) => void; busy?: boolean }) {
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const valid = reason.trim().length > 0 && reason.trim().length <= 500;
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button type="button" className={`${ghostBtn} border-red-200 text-red-800 hover:bg-red-50`}>Reject</button>
      </AlertDialogTrigger>
      <AlertDialogContent className="border-[#E8E3DC] bg-white text-[#1F1B16]">
        <AlertDialogHeader>
          <AlertDialogTitle>Reject payout details</AlertDialogTitle>
          <AlertDialogDescription className="text-[#6B6259]">The reason is emailed to the astrologer and shown on their payout page.</AlertDialogDescription>
        </AlertDialogHeader>
        <textarea className={inputClass} rows={3} maxLength={500} placeholder="Reason shown to the astrologer (required)" value={reason} onChange={(e) => setReason(e.target.value)} />
        <textarea className={inputClass} rows={2} maxLength={1000} placeholder="Internal notes (optional, never shown to the astrologer)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <AlertDialogFooter>
          <AlertDialogCancel className="border-[#DDD6CC] bg-white text-[#1F1B16] hover:bg-[#F7F4EF]">Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={!valid || busy}
            onClick={(e) => { if (!valid) { e.preventDefault(); return; } onConfirm(reason.trim(), notes.trim() || undefined); }}
            className="bg-[#803003] text-white hover:bg-[#6B2802]"
          >
            Reject
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
