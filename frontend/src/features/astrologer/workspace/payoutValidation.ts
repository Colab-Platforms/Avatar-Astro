/** Client-side mirror of backend/src/modules/astrologer/payout/payout.validation.ts, for instant feedback.
 * The server re-validates everything; keep the rules in step with it. */

export type AccountType = "SAVINGS" | "CURRENT";
export type BankProofType = "CANCELLED_CHEQUE" | "PASSBOOK" | "BANK_STATEMENT";

export interface PayoutFormValues {
  accountHolderName: string;
  accountNumber: string;
  accountNumberConfirm: string;
  ifsc: string;
  accountType: AccountType;
  bankName: string;
  branchName: string;
  pan: string;
  nameOnPan: string;
  gstin: string;
  bankProofType: BankProofType;
  declarationAccepted: boolean;
}

const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const HOLDER_RE = /^[\p{L}\p{M}\s.'-]+$/u;

export const digitsOnly = (v: string) => v.trim().replace(/[\s-]/g, "");
export const upper = (v: string) => v.trim().toUpperCase();
/** For IFSC / PAN / GSTIN inputs: drops all spaces and upper-cases before capping the length,
 * so a pasted " sbin0001234" is kept whole instead of being cut off by the field's limit. */
export const normaliseCode = (v: string, max: number) => v.replace(/\s/g, "").toUpperCase().slice(0, max);

/** Returns the first problem as a message, or null when the form is acceptable. */
export function validatePayoutForm(v: PayoutFormValues): string | null {
  const holder = v.accountHolderName.trim();
  if (holder.length < 2 || holder.length > 100 || !HOLDER_RE.test(holder)) return "Enter the account holder's name as printed on your bank records (letters only).";
  const account = digitsOnly(v.accountNumber);
  if (!/^\d{9,18}$/.test(account)) return "Bank account number must be 9 to 18 digits.";
  if (digitsOnly(v.accountNumberConfirm) !== account) return "The two account numbers do not match.";
  if (!IFSC_RE.test(upper(v.ifsc))) return "Enter a valid 11-character IFSC code (e.g. SBIN0001234).";
  const bank = v.bankName.trim();
  if (!bank || bank.length > 100) return "Enter your bank's name (up to 100 characters).";
  if (v.branchName.trim().length > 100) return "Branch name must be at most 100 characters.";
  const pan = upper(v.pan);
  if (!PAN_RE.test(pan)) return "Enter a valid 10-character PAN (e.g. ABCDE1234F).";
  const nameOnPan = v.nameOnPan.trim();
  if (!nameOnPan || nameOnPan.length > 100) return "Enter your name exactly as printed on your PAN card.";
  const gstin = upper(v.gstin);
  if (gstin) {
    if (!GSTIN_RE.test(gstin)) return "Enter a valid 15-character GSTIN, or leave it blank.";
    if (gstin.slice(2, 12) !== pan) return "Your GSTIN must contain the same PAN you entered.";
  }
  if (!v.declarationAccepted) return "Please confirm the declaration before submitting.";
  return null;
}
