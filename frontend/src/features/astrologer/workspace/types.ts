export interface AstrologerProfileSelf {
  id: string;
  applicationId: string;
  userId: string;
  slug: string;
  displayName: string;
  bio: string | null;
  profilePhotoUrl: string | null;
  profilePhotoPublicId: string | null;
  yearsOfExperience: number | null;
  languages: string[];
  /** Rupees per minute. Null until they've set one — the public profile hides pricing until then. */
  pricePerMinute: number | null;
  isPublished: boolean;
  /** Live chat presence — driven by Socket.IO connections plus the manual toggle in the chat workspace. */
  isOnline: boolean;
  publishedAt: string | null;
  suspendedAt: string | null;
  suspensionReason: string | null;
  /** Payout details status — publishing needs VERIFIED unless the profile is already live. */
  payoutStatus: PayoutStatus;
  createdAt: string;
  updatedAt: string | null;
}

export type PayoutStatus = "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED";

/** Astrologer-facing payout view: masked numbers only, never the full account number or PAN. */
export interface MaskedPayout {
  id: string;
  status: Exclude<PayoutStatus, "NOT_SUBMITTED">;
  accountHolderName: string;
  accountNumberMasked: string;
  ifsc: string;
  accountType: "SAVINGS" | "CURRENT";
  bankName: string;
  branchName: string | null;
  panMasked: string;
  nameOnPan: string;
  /** Last 4 characters only — a GSTIN contains the PAN. */
  gstinMasked: string | null;
  bankProofType: "CANCELLED_CHEQUE" | "PASSBOOK" | "BANK_STATEMENT";
  panCardFileName: string;
  bankProofFileName: string;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
}

export interface PayoutSummary {
  status: Exclude<PayoutStatus, "NOT_SUBMITTED">;
  submittedAt: string;
  rejectionReason: string | null;
}

export interface OwnPayout {
  status: PayoutStatus;
  current: MaskedPayout | null;
  /** A change requested after verification; never changes `status`. */
  pendingChange: PayoutSummary | null;
  history: PayoutSummary[];
}
