# Astrologer Payout Details & Manual KYC Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Approved astrologers get an email pointing them to a new Payout details page, submit bank + PAN details with two proofs, a SUPERADMIN verifies or rejects them, and nobody can be (re)published until their payout account is verified.

**Architecture:** New `AstrologerPayoutAccount` table (versioned rows, one `isCurrent` per profile, encrypted account number/PAN, proofs in private Cloudinary). A new `backend/src/modules/astrologer/payout/` folder holds validation, pure state rules and the DB service; routes are added to the existing astrologer and admin-astrologer routers. Frontend gets one workspace page and two admin pages.

**Tech Stack:** Express + Prisma (Postgres) + node:test via `tsx` (backend); React + react-query + react-router + Tailwind, vitest (frontend); Node `crypto` AES-256-GCM; Cloudinary authenticated uploads; Resend mailer.

**Spec:** `docs/superpowers/specs/2026-12-21-astrologer-payout-kyc-design.md`

## Global Constraints

- Account number and PAN are stored only as `v1:<iv b64>:<tag b64>:<ciphertext b64>` (AES-256-GCM, key `PAYOUT_ENCRYPTION_KEY`, 32 bytes base64). Never logged, never in audit summary/metadata, never in any email, never in an astrologer-facing response in full.
- Astrologer-facing masks: account `XXXXXX` + last 4 digits; PAN `XXXXXX` + last 4 chars.
- Validation (exact): IFSC `^[A-Z]{4}0[A-Z0-9]{6}$`; PAN `^[A-Z]{5}[0-9]{4}[A-Z]$`; GSTIN `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$` and `gstin.slice(2,12) === pan`; account number digits only, length 9–18, must equal confirm field; holder name 2–100 chars `^[\p{L}\p{M}\s.'-]+$`u; bank name ≤100 required; branch ≤100 optional; name on PAN required ≤100; IFSC/PAN/GSTIN upper-cased and trimmed before checks.
- Proof files: PDF/JPG/PNG, ≤10 MB, content must match declared type (`matchesDeclaredType`), malware-scanned like application documents.
- Bank proof types: `CANCELLED_CHEQUE`, `PASSBOOK`, `BANK_STATEMENT`. Account types: `SAVINGS`, `CURRENT`.
- Declaration copy (exact): "This bank account is in my own name, the details are correct, and I consent to Bhagya using them to pay me and for tax deduction (TDS)."
- Rejection reason required, ≤500 chars. Internal notes optional, ≤1000 chars.
- Publish gate messages (exact): astrologer — "Add your payout details and wait for them to be verified before publishing."; admin — "This astrologer's payout details are not verified yet."
- Already-published profiles are never unpublished by this feature. `isDemo` profiles are exempt from the gate.
- India-only. No IFSC lookup API. No payouts/earnings/TDS logic.
- Endpoints: astrologer `GET|POST /api/astrologer/payout` (existing workspace routes live at `/api/astrologer/profile…`, so `/payout` sits beside them rather than the spec's `/me/payout`); admin `/api/admin/astrologers/payouts…`.

## Review Focus

1. Astrologer pastes account number with spaces or dashes ("1234 5678 9012") → strip spaces/dashes before validation; tests in Task 1.
2. Lower-case or padded IFSC/PAN/GSTIN ("  sbin0001234 ") → accepted after trim + upper-case; tests in Task 1.
3. Missing `PAYOUT_ENCRYPTION_KEY` or wrong length → payout routes answer 503 "Payout details are temporarily unavailable." and the rest of the app works; test in Task 1 (`loadKey`) and Task 4 (route).
4. Only one of the two files uploaded, or a file whose bytes don't match its type → 400, nothing uploaded to Cloudinary, no row written; route test in Task 4.
5. Two admins click Verify/Reject on the same row at once → exactly one wins, the other gets 409; DB test in Task 3.

---

### Task 1: Field encryption and payout input validation (pure)

**Files:**
- Create: `backend/src/utils/fieldCrypto.ts`
- Create: `backend/src/modules/astrologer/payout/payout.validation.ts`
- Test: `backend/src/modules/astrologer/__tests__/fieldCrypto.test.ts`, `backend/src/modules/astrologer/__tests__/payoutValidation.test.ts`
- Modify: `backend/.env.example` (add `PAYOUT_ENCRYPTION_KEY=` with a comment: generate with `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`)

**Interfaces:**
- Produces:
  - `isFieldCryptoConfigured(): boolean`
  - `encryptField(plain: string): string` / `decryptField(stored: string): string` — throw `Error("PAYOUT_ENCRYPTION_KEY missing or invalid")` if unconfigured; `decryptField` throws on tamper.
  - `type PayoutInput = { accountHolderName; accountNumber; ifsc; accountType: "SAVINGS"|"CURRENT"; bankName; branchName: string|null; pan; nameOnPan; gstin: string|null; bankProofType: "CANCELLED_CHEQUE"|"PASSBOOK"|"BANK_STATEMENT" }` (all strings unless noted)
  - `validatePayoutInput(body: Record<string, unknown>): PayoutInput` — throws `ApiError(400)` with a field-specific message; requires `declarationAccepted === "true"` or `true`, and `accountNumber === accountNumberConfirm` after normalising.
  - `maskTail(value: string): string` → `"XXXXXX" + value.slice(-4)`

- [ ] **Step 1: Write failing tests**

`fieldCrypto.test.ts` (set `process.env.PAYOUT_ENCRYPTION_KEY = randomBytes(32).toString("base64")` before dynamic import):
- `round-trips a value`: `decryptField(encryptField("123456789012")) === "123456789012"`.
- `same input encrypts differently each time`: two encryptions differ, both start with `"v1:"`.
- `tampered ciphertext throws`: flip one char of the last segment → `assert.throws(() => decryptField(t))`.
- `unconfigured key`: with env deleted and module re-imported via query string (`?nokey`), `isFieldCryptoConfigured() === false` and `encryptField` throws; a 16-byte key also counts as unconfigured.

`payoutValidation.test.ts` — a `valid()` base body: holder "Asha Rao", account "123456789012" (+confirm), ifsc "SBIN0001234", SAVINGS, bank "State Bank of India", pan "ABCDE1234F", nameOnPan "ASHA RAO", bankProofType CANCELLED_CHEQUE, declarationAccepted "true".
- valid body returns normalised object, `gstin === null`, `branchName === null`.
- `"1234 5678-9012"` with matching confirm → `accountNumber === "123456789012"`.
- `"  sbin0001234 "` → `"SBIN0001234"`; `"abcde1234f"` → `"ABCDE1234F"`.
- rejects: account `"12345678"` (8 digits), `"1".repeat(19)`, confirm mismatch, ifsc `"SBIN1001234"`, pan `"ABCD12345F"`, missing declaration, accountType `"NRE"`, bankProofType `"PHOTO"`, holder `"A"`.
- GSTIN `"27ABCDE1234F1Z5"` accepted with PAN `ABCDE1234F`; `"27ZZZZZ1234F1Z5"` rejected with message containing `"PAN"`.
- `maskTail("123456789012") === "XXXXXX9012"`.

- [ ] **Step 2: Run and confirm failure**
Run: `cd backend && npx tsx --test src/modules/astrologer/__tests__/fieldCrypto.test.ts src/modules/astrologer/__tests__/payoutValidation.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement both modules.** Key read lazily from env on each call (so tests and late `.env` loading work); key must decode to exactly 32 bytes. Use `createCipheriv("aes-256-gcm", key, iv)` with 12-byte random IV.

- [ ] **Step 4: Run tests — PASS.** Also run `npm run test:safe` — PASS (new files are picked up by its `src/modules/astrologer/__tests__/*.test.ts` glob).

- [ ] **Step 5: Commit** `feat(payout): field encryption and payout input validation`

---

### Task 2: Schema, migration and partial index

**Files:**
- Modify: `backend/prisma/schema/astrologer.prisma` — add the three enums and `AstrologerPayoutAccount` model exactly as in the spec's Data model section; add `payoutAccounts AstrologerPayoutAccount[]` to `AstrologerProfile`.
- Create: `backend/prisma/migrations/20261221120000_astrologer_payout_accounts/migration.sql` — enums, table, indexes, FK (`ON DELETE RESTRICT ON UPDATE CASCADE`), plus `CREATE UNIQUE INDEX astrologer_payout_one_current_per_profile ON astrologer_payout_accounts(astrologer_profile_id) WHERE is_current = true;`
- Modify: `backend/prisma/sql/astrologer_partial_indexes.sql` — append the same index with `IF NOT EXISTS` (for `db push` environments and the test DB init).

- [ ] **Step 1:** Edit schema. Run `cd backend && npx prisma validate` → "The schema ... is valid".
- [ ] **Step 2:** Hand-write the migration SQL in the style of `20261214130000_add_guru_feedback/migration.sql` (no command touches any database). Enum types: `"AstrologerPayoutStatus"`, `"AstrologerBankAccountType"`, `"AstrologerBankProofType"`; column names and defaults exactly as the model's `@map`s; indexes `astrologer_payout_accounts_astrologer_profile_id_idx`, `astrologer_payout_accounts_status_idx`; then the partial index.
- [ ] **Step 3:** `npx prisma generate` → succeeds; `npx tsc --noEmit -p .` → no new errors.
- [ ] **Step 4: Commit** `feat(payout): AstrologerPayoutAccount schema and migration`

Do **not** run `prisma migrate dev`, `migrate deploy` or `db push` against `.env`'s database. Applying to real environments is a deploy step reported to the user.

---

### Task 3: Payout service (state rules + DB operations)

**Files:**
- Create: `backend/src/modules/astrologer/payout/payout.state.ts` (pure)
- Create: `backend/src/modules/astrologer/payout/payout.service.ts`
- Test: `backend/src/modules/astrologer/__tests__/payoutState.test.ts` (pure, safe suite)
- Test: `backend/src/__tests__/routes/astrologerPayout.node-test.ts` (DB; skips without test DB, same `skip` pattern as `src/__tests__/financial/helpers.ts`)

**Interfaces:**
- Consumes: Task 1 (`PayoutInput`, `encryptField`, `decryptField`, `maskTail`), Task 2 Prisma types.
- Produces (`payout.state.ts`):
  - `type PayoutStatus = "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED"`
  - `type PayoutRowLite = { id: string; status: "PENDING"|"VERIFIED"|"REJECTED"; isCurrent: boolean; submittedAt: Date; rejectionReason: string | null }`
  - `derivePayoutState(rows: PayoutRowLite[]): { status: PayoutStatus; current: PayoutRowLite | null; pendingChange: PayoutRowLite | null }` — `current` = the `isCurrent` row; `pendingChange` = newest non-current row submitted after `current`, only when `current.status === "VERIFIED"` and that row is PENDING or REJECTED.
  - `planSubmission(state): "BECOMES_CURRENT" | "PENDING_CHANGE"` — throws `ApiError(409, "Your payout details are already under review.")` when `status === "PENDING"` or `pendingChange?.status === "PENDING"`.
  - `canPublish(profile: { isPublished: boolean; isDemo: boolean }, status: PayoutStatus): boolean` — true if already published, demo, or VERIFIED.
- Produces (`payout.service.ts`):
  - `getPayoutStatusForProfile(profileId: string, db?): Promise<PayoutStatus>`
  - `getOwnPayout(profileId): Promise<{ status; current: MaskedPayout | null; pendingChange: { status; submittedAt; rejectionReason } | null; history: { status; submittedAt; rejectionReason }[] }>` where `MaskedPayout` has every plain field plus `accountNumberMasked`, `panMasked`, `bankProofType`, file names — never `*Enc`, public ids or full numbers.
  - `submitPayout(profileId, input: PayoutInput, files: { panCard: StoredFile; bankProof: StoredFile }, ip: string | null): Promise<{ id; status: "PENDING"; kind: "BECOMES_CURRENT"|"PENDING_CHANGE" }>` where `StoredFile = { publicId; resourceType: "image"|"raw"; fileName }`. One transaction: for BECOMES_CURRENT flip existing current to false then insert `isCurrent: true`; for PENDING_CHANGE insert `isCurrent: false`. Map P2002/23505 to 409.
  - `assertPayoutVerifiedForPublish(profile: { id; isPublished; isDemo }, who: "ASTROLOGER"|"ADMIN", db?): Promise<void>` — throws 409 with the exact Global Constraints messages.
  - `listPayoutsForAdmin({ status?: "PENDING"|"VERIFIED"|"REJECTED"; page; pageSize }): Promise<{ items: { id; status; isCurrent; isChange: boolean; submittedAt; profile: { id; displayName; slug; applicationId } }[]; total }>` — lists all rows matching status (default PENDING), newest first.
  - `getPayoutForAdmin(id): Promise<{ ...all plain fields, accountNumber, pan (decrypted), panCardUrl, bankProofUrl (getSignedDocumentUrl, 300 s), isChange, profile, history }>`
  - `verifyPayout(id, reviewerId): Promise<{ profileId; userId; isChange: boolean }>` and `rejectPayout(id, reviewerId, reason, notes?): Promise<{ profileId; userId; reason }>` — both `updateMany({ where: { id, status: "PENDING" } })`, 0 rows → 409 "This submission has already been reviewed."; verify of a change flips previous current → false and this row → true in the same transaction. Reason trimmed, 1–500 chars else 400.
  - `countPendingPayouts(): Promise<number>`

- [ ] **Step 1: Write failing pure tests** (`payoutState.test.ts`):
  - no rows → `NOT_SUBMITTED`; one current PENDING → `PENDING`, `planSubmission` throws 409.
  - current REJECTED → `planSubmission === "BECOMES_CURRENT"`.
  - current VERIFIED, no change → `"PENDING_CHANGE"`; with a newer non-current PENDING → status `VERIFIED`, `pendingChange.status === "PENDING"`, plan throws 409; with a newer REJECTED change → status `VERIFIED`, plan returns `"PENDING_CHANGE"`.
  - an older non-current VERIFIED row (history) is not reported as `pendingChange`.
  - `canPublish`: `{isPublished:true}` + NOT_SUBMITTED → true; `{isDemo:true}` → true; unpublished + PENDING → false; unpublished + VERIFIED → true.
- [ ] **Step 2:** Run `npx tsx --test src/modules/astrologer/__tests__/payoutState.test.ts` → FAIL.
- [ ] **Step 3:** Implement `payout.state.ts`. Run → PASS.
- [ ] **Step 4: Write DB tests** (`astrologerPayout.node-test.ts`, create user + application APPROVED + profile like `src/__tests__/financial/helpers.ts:78`; files are fake `StoredFile`s, no Cloudinary):
  - `submit → PENDING current; second submit → 409`.
  - `reject first submission → status REJECTED; resubmit → new current, old row isCurrent false`.
  - `verify → VERIFIED; submit change → status still VERIFIED, pendingChange PENDING; verify change → new row current, old row not current`.
  - `reject change → old verified row still current, status VERIFIED`.
  - `concurrent verify+reject on same row → exactly one fulfils, the other rejects with 409` (Promise.allSettled).
  - `stored accountNumberEnc does not contain the plain number; getOwnPayout JSON does not contain "123456789012" or "ABCDE1234F"`.
  - `assertPayoutVerifiedForPublish: unpublished+PENDING throws with astrologer message; ADMIN variant uses admin message; published passes`.
- [ ] **Step 5:** Implement `payout.service.ts`. Run `npm run test:db:run -- src/__tests__/routes/astrologerPayout.node-test.ts` → PASS if the disposable DB is available (`npm run test:db:up && npm run test:db:init`); if Docker is unavailable, confirm the file reports SKIP and say so in the task report.
- [ ] **Step 6: Commit** `feat(payout): payout state rules and service`

---

### Task 4: Astrologer and admin payout routes

**Files:**
- Modify: `backend/src/middleware/documentUpload.ts` — add `uploadPayoutDocuments` using `upload.fields([{ name: "panCard", maxCount: 1 }, { name: "bankProof", maxCount: 1 }])` on a separate multer instance with `files: 2`; same error translation.
- Modify: `backend/src/modules/astrologer/astrologer.route.ts` — `GET /payout`, `POST /payout` (both `requireAstrologer`).
- Modify: `backend/src/modules/admin/astrologers/astrologerAdmin.route.ts` — `GET /payouts`, `GET /payouts/:id`, `POST /payouts/:id/verify`, `POST /payouts/:id/reject`.
- Modify: `backend/src/modules/admin/astrologers/astrologerAdmin.service.ts` — thin wrappers that call Task 3 and `writeAudit` (`astrologer.payout.viewed|verified|rejected`, entityType `AstrologerPayoutAccount`, summary with status only).
- Test: extend `backend/src/modules/astrologer/__tests__/route.auth.test.ts` and `backend/src/modules/admin/astrologers/__tests__/route.auth.test.ts`.

**Interfaces:**
- Consumes: Task 1 `validatePayoutInput`, `isFieldCryptoConfigured`; Task 3 service functions; existing `matchesDeclaredType`, `isDocumentScanningEnabled`, `scanBuffer`, `uploadPrivateDocumentBuffer`, `deletePrivateDocument`, `sendAstrologerAdminAlertEmail`.
- Produces HTTP: `GET /api/astrologer/payout` → `getOwnPayout` shape. `POST /api/astrologer/payout` (multipart: Task 1 fields + `panCard` + `bankProof`) → 201 `{ id, status, kind }`. Admin: list `?status=&page=&pageSize=` → `{ items, total }`; detail → `getPayoutForAdmin`; verify → `{ status: "VERIFIED" }`; reject body `{ reason, notes? }` → `{ status: "REJECTED" }`.

POST order (nothing stored until everything is valid): crypto configured else 503 → both files present else 400 "Upload both your PAN card and bank proof." → `matchesDeclaredType` for both → `validatePayoutInput` → `planSubmission` (409 early) → scan both (same INFECTED/SCAN_FAILED handling as `/application/documents`) → upload both to folder `astrologer-payout` → `submitPayout`; on any failure after an upload, delete uploaded assets. Then fire-and-forget admin alert: subject "Astrologer payout details submitted", link to `/admin/astrologers/payouts/<id>` (add an optional `path` parameter to `sendAstrologerAdminAlertEmail`, defaulting to the current application URL).

- [ ] **Step 1: Failing auth tests:** `GET /payout` and `POST /payout` → 401 without token; admin `/payouts` routes are covered by the admin router's existing mount guard — add 401/403 cases mirroring the file's existing ones.
- [ ] **Step 2:** File pre-checks live in a pure helper so they are testable without a DB: add `checkPayoutFiles(files: Record<string, { buffer: Buffer; mimetype: string; originalname: string }[] | undefined>): { panCard; bankProof }` to `payout.validation.ts` (throws 400 "Upload both your PAN card and bank proof." if either is missing, 400 "The file's content does not match its declared type." if `matchesDeclaredType` fails). Add tests to `payoutValidation.test.ts`: only `panCard` → throws "both"; a PNG-declared buffer of `Buffer.from("hello")` → throws "does not match"; two real minimal PDFs (`Buffer.from("%PDF-1.4\n")`) → returns both. The route calls it before any scan or upload.
- [ ] **Step 3:** Implement routes and wrappers. Run `npm run test:astrologer` → PASS. `npx tsc --noEmit -p .` → no new errors.
- [ ] **Step 4: Commit** `feat(payout): astrologer and admin payout routes`

---

### Task 5: Publishing gate and profile payout status

**Files:**
- Modify: `backend/src/modules/astrologer/astrologer.service.ts` — `setOwnPublication` calls `assertPayoutVerifiedForPublish(profile, "ASTROLOGER")` when `isPublished` is true; `getOwnAstrologerProfile` result gains `payoutStatus: PayoutStatus` (route `GET /profile` returns it).
- Modify: `backend/src/modules/admin/astrologers/astrologerAdmin.service.ts:426` — `setPublication` calls `assertPayoutVerifiedForPublish(profile, "ADMIN")` when `isPublished` is true; the admin application detail response gains `payoutStatus` and `payoutAccountId` (id of the current row or newest pending change, else null).
- Test: add cases to the Task 3 DB node-test.

**Interfaces:**
- Consumes: Task 3 `assertPayoutVerifiedForPublish`, `getPayoutStatusForProfile`.
- Produces: `AstrologerProfileSelf.payoutStatus` and admin detail `payoutStatus`/`payoutAccountId` for Tasks 7–8.

- [ ] **Step 1: Failing DB tests:** `setOwnPublication(true)` on unpublished profile with no payout → 409 astrologer message; after verify → published; already published + NOT_SUBMITTED → `setOwnPublication(true)` succeeds (no-op publish), `setOwnPublication(false)` succeeds, then `setOwnPublication(true)` → 409 (one-time pass); admin `setPublication` same three cases with admin message; demo profile passes.
- [ ] **Step 2:** Implement. Run DB suite (or confirm SKIP) and `npm run test:astrologer` → PASS.
- [ ] **Step 3: Commit** `feat(payout): block publishing until payout verified`

---

### Task 6: Emails

**Files:**
- Modify: `backend/src/utils/mailer.ts`
- Modify: callers — `astrologerAdmin.service.ts` (verify/reject wrappers, `reinstateAstrologer`)

**Interfaces:**
- `AstrologerNotificationStatus` gains `"PAYOUT_VERIFIED" | "PAYOUT_REJECTED"`; copy entries gain optional `cta?: { label: string; path: string }` rendered as the same button style as the admin alert, href `${FRONTEND_URL}${path}`.
- `sendAstrologerStatusEmail(email, status, reason?, opts?: { payoutVerified?: boolean })` — `opts` only changes REINSTATED copy.

Copy (exact):
- APPROVED body: "Congratulations — your astrologer application has been approved. Next step: add your bank details so we can verify them. Your profile can be published once they're verified." CTA "Add payout details" → `/astrologer-dashboard/payout`.
- PAYOUT_VERIFIED: subject `Your ${APP_NAME} payout details are verified`, heading "Payout details verified", body "Your bank details have been verified. You can now publish your astrologer profile whenever you're ready." CTA "Go to your workspace" → `/astrologer-dashboard`.
- PAYOUT_REJECTED: subject `Action needed: your ${APP_NAME} payout details`, heading "Payout details need changes", body = reason (escaped) or "We couldn't verify your bank details. Please check them and submit again." CTA "Update payout details" → `/astrologer-dashboard/payout`.
- REINSTATED when `payoutVerified === false`: "Your astrologer access has been reinstated. You can publish your profile again once your payout details are verified."
- Reasons are inserted with the file's existing `escapeHtml`.

- [ ] **Step 1:** Implement; wire verify → PAYOUT_VERIFIED, reject → PAYOUT_REJECTED (via the existing `notify` helper, extended to pass `opts`), reinstate passes `payoutVerified` from `getPayoutStatusForProfile`. Only send PAYOUT_VERIFIED for a first verification and for a verified change alike (same copy is fine).
- [ ] **Step 2:** `npx tsc --noEmit -p .` → no new errors; `npm run test:astrologer` → PASS.
- [ ] **Step 3: Commit** `feat(payout): approval and payout review emails`

---

### Task 7: Astrologer workspace — Payout details page and publish UI

**Files:**
- Create: `frontend/src/features/astrologer/workspace/pages/AstrologerPayoutPage.tsx`
- Create: `frontend/src/features/astrologer/workspace/payoutValidation.ts` (client mirror of Task 1 rules for instant feedback) + `payoutValidation.test.ts` (vitest)
- Modify: `workspace/api/astrologerWorkspaceApi.ts` (`getPayout()`, `submitPayout(form: FormData)` → `/astrologer/payout`), `workspace/hooks/useAstrologerWorkspace.ts` (`useOwnPayout`, `useSubmitPayout` — on success invalidate payout + profile queries, toast "Payout details submitted for review"), `workspace/types.ts` (`PayoutStatus`, `OwnPayout`, `payoutStatus` on `AstrologerProfileSelf`)
- Modify: `workspace/AstrologerDashboardLayout.tsx` — NAV item `{ to: "/astrologer-dashboard/payout", label: "Payout details", icon: Landmark }`; title map entry.
- Modify: `frontend/src/App.tsx` — `<Route path="payout">` under `/astrologer-dashboard`, lazy-loaded like siblings.
- Modify: `workspace/pages/AstrologerDashboardPage.tsx` — banner + `PublicationCard` changes.

**Interfaces:**
- Consumes: Task 4 HTTP shapes; Task 5 `payoutStatus`.

Page behaviour (per spec Frontend section): NOT_SUBMITTED → form; PENDING → masked summary + "Under review" badge; VERIFIED → masked summary + "Verified" badge + "Change details" button (opens form; note "Your new details will be reviewed before they replace the current ones."), plus pending-change notice ("Change under review" or "Your requested change was rejected: <reason>"); REJECTED → red banner with reason + form prefilled with holder name, IFSC, account type, bank, branch, name on PAN, GSTIN. Form fields: as Global Constraints; account number and confirm use `inputMode="numeric"` and `autoComplete="off"`; proof type select + two file inputs (accept `application/pdf,image/jpeg,image/png`, 10 MB client check); declaration checkbox with exact copy. Styling: `card`, `field`, `btn`, `labelCls` from `@/features/dashboard/library/ui`.

Profile page: banner above `PublicationCard` when `payoutStatus` is `NOT_SUBMITTED` ("Add your payout details so we can pay you." link) or `REJECTED` ("Your payout details need changes." link). `PublicationCard`: when unpublished and `payoutStatus !== "VERIFIED"`, disable Publish and show "Publishing unlocks once your payout details are verified." with link; when published and not VERIFIED, Unpublish opens `window.confirm("You won't be able to republish until your payout details are verified. Unpublish anyway?")`.

- [ ] **Step 1: Failing vitest** `payoutValidation.test.ts`: same normalisation/rejection cases as Task 1 (spaces in account number, lower-case IFSC/PAN, GSTIN↔PAN mismatch, confirm mismatch).
- [ ] **Step 2:** `cd frontend && npx vitest run src/features/astrologer/workspace/payoutValidation.test.ts` → FAIL; implement; → PASS.
- [ ] **Step 3:** Build page, hooks, nav, route, profile changes.
- [ ] **Step 4:** `npx tsc --noEmit -p tsconfig.app.json` → no new errors (one pre-existing error at `ApplicationWizardPage.tsx:222` is known); `npx eslint` on changed files → clean; `npx vitest run` → PASS.
- [ ] **Step 5: Commit** `feat(payout): astrologer payout details page and publish gating UI`

---

### Task 8: Admin — payout review pages

**Files:**
- Create: `frontend/src/features/admin/astrologers/pages/AstrologerPayoutsPage.tsx` (list, status filter tabs PENDING/VERIFIED/REJECTED, default PENDING, "Change" tag when `isChange`)
- Create: `frontend/src/features/admin/astrologers/pages/AstrologerPayoutDetailPage.tsx` (all fields in full, proof links opening signed URLs in a new tab, history, Verify button, Reject dialog with required reason ≤500 + optional notes)
- Modify: `admin/astrologers/api/astrologerAdminApi.ts`, `hooks/useAdminAstrologers.ts`, `types.ts`
- Modify: `frontend/src/App.tsx` — routes `astrologers/payouts` and `astrologers/payouts/:id` wrapped in `MainOnly` like siblings.
- Modify: `frontend/src/features/admin/components/adminNav.ts` — `{ to: "/admin/astrologers/payouts", label: "Payouts", icon: Landmark, mainOnly: true }` after Applications; `AdminSidebar.test.tsx` `EXPECTED_DESTINATIONS` gains `"/admin/astrologers/payouts"`.
- Modify: `AstrologersOverviewPage.tsx` — "Payouts pending review" count (backend overview adds `pendingPayouts` from `countPendingPayouts`).
- Modify: `AstrologerApplicationDetailPage.tsx` — payout status badge linking to `/admin/astrologers/payouts/<payoutAccountId>`; Publish button disabled with the admin message when `payoutStatus !== "VERIFIED"` and unpublished; Unpublish confirm uses the same warning as Task 7.

**Interfaces:**
- Consumes: Task 4 admin HTTP shapes; Task 5 detail `payoutStatus`/`payoutAccountId`; backend `getOverview()` gains `pendingPayouts: number` (modify `astrologerAdmin.service.ts` `getOverview`).

- [ ] **Step 1:** Update `AdminSidebar.test.tsx` expected list; run `npx vitest run src/features/admin/components/AdminSidebar.test.tsx` → FAIL.
- [ ] **Step 2:** Add nav entry → PASS.
- [ ] **Step 3:** Build pages, API, hooks, routes, overview count, application detail changes.
- [ ] **Step 4:** Frontend typecheck/eslint/vitest as in Task 7; backend `npx tsc --noEmit -p .` and `npm run test:astrologer` → PASS.
- [ ] **Step 5: Commit** `feat(payout): admin payout review pages`

---

### Task 9: End-to-end check and handoff notes

- [ ] **Step 1:** Run all: backend `npm run test:safe`, `npm run test:astrologer`, DB suite (or report SKIP), `npx tsc --noEmit -p .`; frontend `npx vitest run`, `npx tsc --noEmit -p tsconfig.app.json`, `npm run lint` on changed files.
- [ ] **Step 2:** If a local backend + DB are available, use the `run` skill to click through: approve → payout page → submit → admin verify → publish. Otherwise report it as not exercised.
- [ ] **Step 3:** Report deploy steps to the user (do not perform): set `PAYOUT_ENCRYPTION_KEY` per environment (keep a backup — losing it makes stored numbers unreadable); apply the migration (`npm run db:deploy`) or `db push` + `prisma/sql/astrologer_partial_indexes.sql`, whichever that environment uses.
