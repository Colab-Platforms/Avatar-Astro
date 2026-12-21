import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { matchesDeclaredType } from "@/utils/fileSignature.js";

export const ACCOUNT_TYPES = ["SAVINGS", "CURRENT"] as const;
export const BANK_PROOF_TYPES = ["CANCELLED_CHEQUE", "PASSBOOK", "BANK_STATEMENT"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];
export type BankProofType = (typeof BANK_PROOF_TYPES)[number];

export interface PayoutInput {
  accountHolderName: string;
  accountNumber: string;
  ifsc: string;
  accountType: AccountType;
  bankName: string;
  branchName: string | null;
  pan: string;
  nameOnPan: string;
  gstin: string | null;
  bankProofType: BankProofType;
}

const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const HOLDER_RE = /^[\p{L}\p{M}\s.'-]+$/u;

const bad = (msg: string) => new ApiError(msg, STATUS_CODES.BAD_REQUEST);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const upper = (v: unknown) => str(v).toUpperCase();
/** Bank account numbers are often pasted with spaces or dashes. */
const digitsOnly = (v: unknown) => str(v).replace(/[\s-]/g, "");

/** Validates and normalises the payout form body. Throws a field-specific 400 on the first problem. */
export function validatePayoutInput(body: Record<string, unknown>): PayoutInput {
  const accountHolderName = str(body.accountHolderName).replace(/\s{2,}/g, " ");
  if (accountHolderName.length < 2 || accountHolderName.length > 100 || !HOLDER_RE.test(accountHolderName)) {
    throw bad("Enter the account holder's name as printed on your bank records (letters only).");
  }

  const accountNumber = digitsOnly(body.accountNumber);
  if (!/^\d{9,18}$/.test(accountNumber)) throw bad("Bank account number must be 9 to 18 digits.");
  if (digitsOnly(body.accountNumberConfirm) !== accountNumber) throw bad("The two account numbers do not match.");

  const ifsc = upper(body.ifsc);
  if (!IFSC_RE.test(ifsc)) throw bad("Enter a valid 11-character IFSC code (e.g. SBIN0001234).");

  const accountType = upper(body.accountType) as AccountType;
  if (!ACCOUNT_TYPES.includes(accountType)) throw bad("Choose Savings or Current account.");

  const bankName = str(body.bankName);
  if (!bankName || bankName.length > 100) throw bad("Enter your bank's name (up to 100 characters).");

  const branchRaw = str(body.branchName);
  if (branchRaw.length > 100) throw bad("Branch name must be at most 100 characters.");

  const pan = upper(body.pan);
  if (!PAN_RE.test(pan)) throw bad("Enter a valid 10-character PAN (e.g. ABCDE1234F).");

  const nameOnPan = str(body.nameOnPan).replace(/\s{2,}/g, " ");
  if (!nameOnPan || nameOnPan.length > 100) throw bad("Enter your name exactly as printed on your PAN card.");

  const gstinRaw = upper(body.gstin);
  let gstin: string | null = null;
  if (gstinRaw) {
    if (!GSTIN_RE.test(gstinRaw)) throw bad("Enter a valid 15-character GSTIN, or leave it blank.");
    if (gstinRaw.slice(2, 12) !== pan) throw bad("Your GSTIN must contain the same PAN you entered.");
    gstin = gstinRaw;
  }

  const bankProofType = upper(body.bankProofType) as BankProofType;
  if (!BANK_PROOF_TYPES.includes(bankProofType)) throw bad("Choose which bank proof you are uploading.");

  if (body.declarationAccepted !== true && body.declarationAccepted !== "true") {
    throw bad("Please confirm the declaration before submitting.");
  }

  return { accountHolderName, accountNumber, ifsc, accountType, bankName, branchName: branchRaw || null, pan, nameOnPan, gstin, bankProofType };
}

export interface UploadedPayoutFile {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
}

/** Checks both proof files are present and structurally what they claim, before any scan or upload happens. */
export function checkPayoutFiles(
  files: Record<string, UploadedPayoutFile[] | undefined> | undefined,
): { panCard: UploadedPayoutFile; bankProof: UploadedPayoutFile } {
  const panCard = files?.panCard?.[0];
  const bankProof = files?.bankProof?.[0];
  if (!panCard || !bankProof) throw bad("Upload both your PAN card and bank proof.");
  for (const f of [panCard, bankProof]) {
    if (!matchesDeclaredType(f.buffer, f.mimetype)) throw bad("The file's content does not match its declared type.");
  }
  return { panCard, bankProof };
}

export function maskTail(value: string): string {
  return "XXXXXX" + value.slice(-4);
}
