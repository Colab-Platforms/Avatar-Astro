-- CreateEnum
CREATE TYPE "AstrologerPayoutStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AstrologerBankAccountType" AS ENUM ('SAVINGS', 'CURRENT');

-- CreateEnum
CREATE TYPE "AstrologerBankProofType" AS ENUM ('CANCELLED_CHEQUE', 'PASSBOOK', 'BANK_STATEMENT');

-- CreateTable
CREATE TABLE "astrologer_payout_accounts" (
    "id" TEXT NOT NULL,
    "astrologer_profile_id" TEXT NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT true,
    "status" "AstrologerPayoutStatus" NOT NULL DEFAULT 'PENDING',
    "account_holder_name" TEXT NOT NULL,
    "account_number_enc" TEXT NOT NULL,
    "account_number_last4" TEXT NOT NULL,
    "ifsc" TEXT NOT NULL,
    "account_type" "AstrologerBankAccountType" NOT NULL,
    "bank_name" TEXT NOT NULL,
    "branch_name" TEXT,
    "pan_enc" TEXT NOT NULL,
    "pan_last4" TEXT NOT NULL,
    "name_on_pan" TEXT NOT NULL,
    "gstin_enc" TEXT,
    "gstin_last4" TEXT,
    "pan_card_public_id" TEXT NOT NULL,
    "pan_card_resource_type" TEXT NOT NULL,
    "pan_card_file_name" TEXT NOT NULL,
    "bank_proof_type" "AstrologerBankProofType" NOT NULL,
    "bank_proof_public_id" TEXT NOT NULL,
    "bank_proof_resource_type" TEXT NOT NULL,
    "bank_proof_file_name" TEXT NOT NULL,
    "declaration_accepted_at" TIMESTAMP(3) NOT NULL,
    "declaration_ip" TEXT,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_by_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "review_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "astrologer_payout_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "astrologer_payout_accounts_astrologer_profile_id_idx" ON "astrologer_payout_accounts"("astrologer_profile_id");

-- CreateIndex
CREATE INDEX "astrologer_payout_accounts_status_idx" ON "astrologer_payout_accounts"("status");

-- AddForeignKey
ALTER TABLE "astrologer_payout_accounts" ADD CONSTRAINT "astrologer_payout_accounts_astrologer_profile_id_fkey" FOREIGN KEY ("astrologer_profile_id") REFERENCES "astrologer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Partial unique index (Prisma cannot express it): at most one current payout row per profile.
CREATE UNIQUE INDEX IF NOT EXISTS astrologer_payout_one_current_per_profile
  ON astrologer_payout_accounts (astrologer_profile_id)
  WHERE is_current = true;
