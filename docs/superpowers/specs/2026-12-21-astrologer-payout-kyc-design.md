# Astrologer payout details & manual KYC — design

Date: 2026-12-21 · Status: draft for approval

## Intent

When a SUPERADMIN approves an astrologer application, the astrologer should be told by email that they are
approved and that their next step is to add bank/payout details. The payout form lives inside the astrologer
workspace (`/astrologer-dashboard`), which only opens after approval. The team verifies the details **manually**
(KYC by a human looking at the uploaded proofs). An astrologer cannot publish their profile until their payout
details are verified, so nobody works on the platform without a payout account the team has checked.

Why: the platform will need to pay astrologers and deduct TDS; collecting and verifying a PAN-matched bank
account up front avoids paying the wrong account and avoids the 20% no-PAN TDS rate (s.206AA).

## Goals

- Updated APPROVED email that tells the astrologer to add payout details, with a button to the new page.
- New workspace page **Payout details** where the astrologer submits bank + PAN details and two proofs.
- Admin review in the existing SUPERADMIN astrologer area: see details and proofs, Verify or Reject with a reason.
- Emails to the astrologer on Verified and on Rejected (with reason).
- Publishing gate: `setOwnPublication(true)` is refused unless the current payout account is VERIFIED.

## Non-goals

- Actually paying astrologers, tracking earnings, commission, TDS calculation, payout ledgers. (Nothing credits
  astrologers today; that is a separate future project.)
- Automated bank verification (penny drop via Razorpay/Cashfree). Design leaves room for it as a later admin button.
- Video KYC / DigiLocker / Aadhaar re-verification (Aadhaar was already checked during the application).
- Non-Indian bank accounts. India-only (IFSC) for now.

## Anti-goals (would be a failure even if it works)

- Account number or PAN stored in plain text, logged, put in an audit summary, or sent in any email.
- Bank proofs reachable by a public URL.
- Unpublishing astrologers who are already live when this ships.
- Editing the frozen `AstrologerApplication` record after approval.

## Approaches considered

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | New `AstrologerPayoutAccount` table, versioned rows, encrypted fields, private Cloudinary proofs, own admin review | One new table, one workspace page, one admin page | **Chosen** (user picked) |
| B | Add bank fields + upload slots to `AstrologerApplication` | Reuses code, but mutates the frozen approval record and reopens it on every bank change | Rejected |
| C | Automated penny-drop via payment provider | Faster, but user wants manual KYC; adds vendor + cost | Deferred; can bolt onto A |

## Decisions (made with the user)

- Separate payout account record (approach A).
- Publishing blocked until payout details are VERIFIED.
- **Already-published astrologers stay live** when this ships; they see a banner asking them to add details. Only
  a new publish (unpublished → published) is blocked. (Claude's call, accepted.)
- **The pass is one-time** (user decision). It lasts only while the profile stays published. If a live astrologer
  unpublishes, or is suspended (which unpublishes) and later reinstated, republishing needs a VERIFIED payout
  account like everyone else. No stored marker is needed.
- **Admin publish is blocked too** (user decision). The SUPERADMIN `setPublication` in
  `astrologerAdmin.service.ts` applies the same rule as the astrologer's own publish. No override.
- **Changing details after verification** creates a new PENDING submission; the profile stays published. The
  previous verified row is kept for audit. (Claude's call, accepted.)
- **A change is a pending request, not a replacement** (Claude's call, after builder check). When a VERIFIED
  astrologer submits new details, the new row is inserted with `isCurrent:false`. Verifying it flips the old row
  to `isCurrent:false` and the new one to `isCurrent:true` in one transaction. Rejecting it leaves the old verified
  row current, so the astrologer is never left without a verified account because a change failed. The astrologer
  sees "Verified" plus a "Your requested change was rejected: <reason>" notice. Only one pending change at a time.
  For first-time submissions (no verified row yet) the new row is current immediately, as before.

## What the astrologer is asked for

Researched from Indian marketplace / payout-KYC practice (Zoho Payments, Cashfree, Paytm seller docs, s.194J/194O/206AA).

| Field | Rule |
|---|---|
| Account holder name | Required, 2–100 letters/spaces/`.'-`. Must match PAN name — checked by the admin, not the code. |
| Bank account number | Required, digits only, 9–18 long; entered twice and must match. |
| IFSC | Required, `^[A-Z]{4}0[A-Z0-9]{6}$`, upper-cased. |
| Account type | Required: SAVINGS or CURRENT. |
| Bank name | Required, ≤100 chars. |
| Branch | Optional, ≤100 chars. |
| PAN | Required, `^[A-Z]{5}[0-9]{4}[A-Z]$`, upper-cased. |
| Name as on PAN | Required, ≤100 chars (lets admin compare with holder name). |
| GSTIN | Optional, `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$`; if given, chars 3–12 must equal the PAN (code-checked). |
| PAN card upload | Required. PDF/JPG/PNG, ≤10 MB. |
| Bank proof upload | Required. Cancelled cheque, passbook front page, or bank statement (last 3 months) showing name, account number and IFSC. Applicant picks which type from a dropdown. PDF/JPG/PNG, ≤10 MB. |
| Declaration | Required checkbox: "This bank account is in my own name, the details are correct, and I consent to Bhagya using them to pay me and for tax deduction (TDS)." Stored with timestamp + IP. |

IFSC lookup (auto-filling bank/branch from a public IFSC API) is **not** included — it would send data to a third
party; bank name and branch are typed.

## Data model (new, in `backend/prisma/schema/astrologer.prisma`)

```prisma
enum AstrologerPayoutStatus { PENDING VERIFIED REJECTED }
enum AstrologerBankAccountType { SAVINGS CURRENT }
enum AstrologerBankProofType { CANCELLED_CHEQUE PASSBOOK BANK_STATEMENT }

/// One submission of payout details. Every submit inserts a new row; only one row per profile is
/// isCurrent:true (partial unique index, same pattern as astrologer_documents). Old rows are history.
model AstrologerPayoutAccount {
  id                    String  @id @default(cuid())
  astrologerProfileId   String  @map("astrologer_profile_id")
  isCurrent             Boolean @default(true) @map("is_current")
  status                AstrologerPayoutStatus @default(PENDING)

  accountHolderName     String  @map("account_holder_name")
  accountNumberEnc      String  @map("account_number_enc")   // AES-256-GCM, see Encryption
  accountNumberLast4    String  @map("account_number_last4")
  ifsc                  String
  accountType           AstrologerBankAccountType @map("account_type")
  bankName              String  @map("bank_name")
  branchName            String? @map("branch_name")
  panEnc                String  @map("pan_enc")
  panLast4              String  @map("pan_last4")             // last 4 chars of PAN for masked display
  nameOnPan             String  @map("name_on_pan")
  gstinEnc              String?   // encrypted like the PAN: a GSTIN contains the PAN (chars 3–12)
  gstinLast4            String?   // astrologer sees only XXXXXX + last 4

  panCardPublicId       String  @map("pan_card_public_id")      // private Cloudinary (authenticated)
  panCardResourceType   String  @map("pan_card_resource_type")
  panCardFileName       String  @map("pan_card_file_name")
  bankProofType         AstrologerBankProofType @map("bank_proof_type")
  bankProofPublicId     String  @map("bank_proof_public_id")
  bankProofResourceType String  @map("bank_proof_resource_type")
  bankProofFileName     String  @map("bank_proof_file_name")

  declarationAcceptedAt DateTime @map("declaration_accepted_at")
  declarationIp         String?  @map("declaration_ip")

  submittedAt           DateTime  @default(now()) @map("submitted_at")
  reviewedById          String?   @map("reviewed_by_id")
  reviewedAt            DateTime? @map("reviewed_at")
  rejectionReason       String?   @map("rejection_reason")   // shown to astrologer
  reviewNotes           String?   @map("review_notes")       // internal only

  createdAt DateTime  @default(now()) @map("created_at")
  updatedAt DateTime? @updatedAt @map("updated_at")

  profile AstrologerProfile @relation(fields: [astrologerProfileId], references: [id], onDelete: Restrict)

  @@index([astrologerProfileId])
  @@index([status])
  @@map("astrologer_payout_accounts")
}
```

Plus `payoutAccounts AstrologerPayoutAccount[]` on `AstrologerProfile`, and a partial unique index added to
`prisma/sql/astrologer_partial_indexes.sql`:
`CREATE UNIQUE INDEX astrologer_payout_one_current_per_profile ON astrologer_payout_accounts(astrologer_profile_id) WHERE is_current = true;`

"Payout status" of a profile = status of its current row, or NOT_SUBMITTED if none. A pending or rejected
*change* to a verified account is reported separately as `pendingChange: { status, submittedAt, rejectionReason }`
and never alters the payout status.

## Encryption

New `backend/src/utils/fieldCrypto.ts`: AES-256-GCM via Node `crypto`, key from env `PAYOUT_ENCRYPTION_KEY`
(32 bytes, base64). Stored format `v1:<iv b64>:<tag b64>:<ciphertext b64>` so the key can be rotated later.
Server refuses to start payout routes (503 on those routes, clear log line) if the key is missing; the rest of the
app keeps working. Add the key to `.env.example`. Plain values are never logged or put in audit metadata.

## Upload handling

Reuse the application-document pipeline in `astrologer.route.ts`: same multer memory upload, same
`isDocumentScanningEnabled` / `scanBuffer` malware check, same `uploadPrivateDocumentBuffer` (authenticated
Cloudinary, private folder e.g. `astrologer-payout/<profileId>/`). Admin views via `getSignedDocumentUrl`
(short-lived). Submit is **one multipart request** (fields + `panCard` + `bankProof` files) so a submission is
never half-saved; if the DB write fails, uploaded assets are deleted.

## Backend API

Astrologer (in `astrologer.route.ts`, `requireAstrologer`):
- `GET  /api/astrologer/me/payout` → `{ status, current: masked view | null, history: [{status, submittedAt, rejectionReason}] }`.
  Masked view shows `XXXXXX1234`, PAN `XXXXXX123X`-style, everything else plain; never the full numbers.
- `POST /api/astrologer/me/payout` (multipart) → validates, encrypts, uploads, then inserts a PENDING row. If
  status is NOT_SUBMITTED or REJECTED, the new row becomes current (previous current flipped to false in the same
  transaction). If status is VERIFIED, the new row is a pending change (`isCurrent:false`, see Decisions). Refused
  (409) while a first submission or a change is PENDING — the astrologer waits for review. Sends admin alert via existing `sendAstrologerAdminAlertEmail` (SUPPORT_EMAIL).
  Suspended astrologers: allowed (they may need to fix details), no special case.

Admin (in `astrologerAdmin.route.ts`, already SUPERADMIN-only):
- `GET  /api/admin/astrologers/payouts?status=PENDING&page=` → list current rows with profile name, slug, status, submittedAt.
- `GET  /api/admin/astrologers/payouts/:id` → full decrypted details + signed URLs for both proofs + history.
  Writes an audit row `astrologer.payout.viewed` (no numbers in summary/metadata).
- `POST /api/admin/astrologers/payouts/:id/verify` → PENDING → VERIFIED, sets reviewer/time; audit; email.
- `POST /api/admin/astrologers/payouts/:id/reject` `{ reason (required, ≤500), notes? }` → PENDING → REJECTED; audit; email with reason.
  Any PENDING row (first submission or change) can be reviewed; verifying a change swaps `isCurrent` as described in
  Decisions. Concurrent reviews guarded with `updateMany where status=PENDING`.

Publishing gate: one shared helper (e.g. `assertPayoutVerifiedForPublish(profile, db)` in
`astrologer.service.ts`) called from **both** `setOwnPublication` (astrologer) and the admin `setPublication`
(`astrologerAdmin.service.ts`). When `isPublished === true` and the profile is not already published, require the
current payout row status VERIFIED, else 409. Astrologer message: "Add your payout details and wait for them to be
verified before publishing." Admin message: "This astrologer's payout details are not verified yet." Unpublishing
is always allowed. Already-published profiles are untouched until they unpublish (one-time pass). `isDemo` profiles
are exempt (they never go through this flow).

Copy changes that follow from the one-time pass:
- Workspace Unpublish button: when payout is not VERIFIED, confirm dialog "You won't be able to republish until
  your payout details are verified."
- REINSTATED email: "...you can publish your profile again once your payout details are verified" when payout is
  not VERIFIED (else keep current wording).
- Admin application detail page: Publish button disabled with the reason when payout is not VERIFIED; Unpublish
  shows the same warning as the workspace.

## Emails (`backend/src/utils/mailer.ts`)

- APPROVED copy changes to: congratulations + "Next step: add your bank details so we can verify them. Your
  profile can be published once they're verified." + button "Add payout details" →
  `${FRONTEND_URL}/astrologer-dashboard/payout`. (Add optional CTA support to `sendAstrologerStatusEmail`.)
- New statuses for `sendAstrologerStatusEmail` (or a sibling function): `PAYOUT_VERIFIED` ("Your payout details
  are verified — you can now publish your profile"), `PAYOUT_REJECTED` (reason + button to fix).
- Fire-and-forget, same as existing status emails. No bank data in any email.

## Frontend

Astrologer workspace (`frontend/src/features/astrologer/workspace/`):
- New nav item "Payout details" (icon `Landmark`) → route `/astrologer-dashboard/payout`, registered in `App.tsx`
  next to the existing workspace routes.
- Page states: NOT_SUBMITTED → form. PENDING → read-only masked summary + "Under review" badge. VERIFIED → masked
  summary + "Verified" badge + "Change details" button (opens form, warns it goes back to review). REJECTED →
  reason banner + form prefilled with non-sensitive fields (holder name, IFSC, bank, branch, type, name on PAN,
  GSTIN); account number, PAN and files must be re-entered.
- Form styling follows existing workspace cards (`@/features/dashboard/library/ui`).
- Profile page (`AstrologerDashboardPage.tsx`) `PublicationCard`: if not published and payout not VERIFIED,
  Publish button disabled with text linking to the payout page. Banner at top of the workspace profile page when
  payout status is NOT_SUBMITTED or REJECTED (shown also to already-published astrologers).
- Workspace profile endpoint (`GET /me/profile` or whatever `useAstrologerAccess` calls) gains `payoutStatus`.

Admin (`frontend/src/features/admin/astrologers/`):
- New page **Payouts** at `/admin/astrologers/payouts` (list, filter by status, default PENDING) and detail
  `/admin/astrologers/payouts/:id` (all fields in full, proof previews via signed URLs, history, Verify / Reject
  with reason). Linked from the astrologer admin nav/overview alongside Applications and Settings.
- Overview page gets a "Payouts pending review" count.
- Application detail page shows the linked profile's payout status as a badge with a link.

## Testing

- Unit: field validators (IFSC, PAN, GSTIN↔PAN match, account number), `fieldCrypto` round-trip + tamper detection.
- Route tests alongside existing `__tests__` in both modules: submit happy path, submit while PENDING → 409,
  resubmit after REJECTED, verify/reject transitions and double-review race, change-request verify swaps current
  and reject keeps the old verified row, publish blocked/allowed via both astrologer and admin paths, already
  published profile unaffected until it unpublishes, GET never returns full numbers.

## Left to the builder

File/component split, exact copy wording beyond what is quoted, admin page layout, whether the new emails extend
`AstrologerNotificationStatus` or get their own function, migration naming, test fixture shapes.
