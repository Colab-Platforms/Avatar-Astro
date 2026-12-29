# Phase 1: Promotional Offers Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An admin can create, price, schedule, publish and disable promotional offers from the admin panel, and the public
API serves exactly what is on sale.

**Architecture:** A new backend module `modules/subscriptions` owns plans and offers. Pure functions decide money, validation
and which version is live; a thin service adds transactions, locking and audit. The admin UI is two pages in a new
`features/admin/subscriptions` folder, and the customer-facing summary card is shared with the later checkout.

**Tech Stack:** Express 4, Prisma 7, Postgres 17, `node:test` through tsx; React 18, React Query 5, Tailwind 3, vitest.

**Spec:** `../ARCHITECTURE.md`, `../DECISIONS.md` (I1–I7), `../API_CONTRACT.md`, `../TEST_MATRIX.md` (P1–P16, 27)

**Execution:** native, in this session (the owner asked for automatic progress). Nothing is committed on `dev-nikhil` until the
owner asks, so tasks end with a green run instead of a commit.

## Global Constraints

- No price, gift, quantity or limit is hardcoded outside tests. No published offer means no offer and no fallback price.
- Prices arrive as decimal strings; parsing uses no floating point. Range 100 to 10,000,000 paise. Currency INR.
- Every admin route sits under `/api/admin`, which is already SUPERADMIN-only. No role changes.
- Every admin mutation writes its audit row in the same transaction.
- A published version is never updated, except `state` → `WITHDRAWN` while it is still in the future.
- Never run Prisma or tests against `backend/.env`. Only `127.0.0.1:54329/mybhagya_test`.
- Copy must not promise delivery everywhere or premium tools.
- Times are stored in UTC; admin inputs and labels are IST.
- Leave `.agents/skills/` and `.claude/skills/` alone.

## Review Focus

1. A price pasted with a currency sign, comma or spaces ("₹1,499 "): accepted as 1499, never read as 1.
2. Publish pressed twice, or by two people: one publish, the other is told to reload.
3. A scheduled start that passes while the review screen is open: publishes now, never backdated.
4. A failed save or publish: everything typed is still in the form.
5. Worst-case content (long gift names, 20 gifts, no image, broken image): the editor and the card stay usable at 360 px.

## File Structure

| File | Responsibility |
|---|---|
| `backend/prisma/schema/subscription.prisma` | Four models, two enums |
| `backend/prisma/migrations/20261228120000_subscription_offers/migration.sql` | Same, plus CHECKs and the partial unique index |
| `backend/prisma/sql/custom_db_objects.sql` | The CHECKs and index again, for `db push` databases |
| `backend/src/utils/ApiError.ts`, `middleware/errorHandler.ts` | Optional `data` on errors |
| `backend/src/modules/subscriptions/money.ts` | Rupees to paise and back |
| `backend/src/modules/subscriptions/offer.rules.ts` | Which version is live, status, publish problems, change list |
| `backend/src/modules/subscriptions/offer.validation.ts` | Draft and plan payloads |
| `backend/src/modules/subscriptions/offer.service.ts` | Transactions, locking, audit, public read and cache |
| `backend/src/modules/subscriptions/plan.service.ts` | List and create plans; the only file that knows the plan table |
| `backend/src/modules/subscriptions/subscriptions.admin.route.ts`, `offers.public.route.ts` | HTTP |
| `frontend/src/lib/authClient.ts` | `AuthApiError.data` |
| `frontend/src/features/subscription/{types,money}.ts`, `OfferSummary.tsx` | Shared with checkout |
| `frontend/src/features/admin/subscriptions/{api.ts,ist.ts,OffersPage.tsx,OfferEditorPage.tsx,GiftsEditor.tsx,PublishDialog.tsx}` | Admin screens |
| `App.tsx`, `adminNav.ts`, `AdminSidebar.test.tsx` | Two routes and the nav group |

---

### Task 1: Schema and migration

**Produces:** Prisma models `SubscriptionPlan`, `PromotionalOffer`, `PromotionalOfferVersion`, `PromotionalOfferGift`; enums
`OfferVersionState { DRAFT PUBLISHED WITHDRAWN }`, `OfferGiftRequirement { SHIPPING_ONLY SUBSCRIBER_BIRTH FAMILY_BIRTH }`.

- [x] Write the models. Version columns: `versionNumber`, `state`, `title`, `description`, `planId?`, `planName?`,
  `planDurationDays?`, `pricePaise?`, `compareAtPaise?`, `purchaseLimit` (1), `startsAt?`, `endsAt?`, `terms`,
  `shippingPolicy`, `effectiveFrom?`, `publishedAt?`, `publishedById?`, `changeReason?`. A draft may be incomplete.
- [x] Constraints: unique `(offer_id, version_number)`, unique `(version_id, code)`, one draft per offer (partial), a
  non-draft must have plan, copied plan name and duration, price and `effective_from`; price, limit, quantity, duration and window ranges.
- [x] `npm run test:db:init`, then prove the hand-written migration (P15): in the test database drop the new objects, apply
  `migration.sql`, and `prisma migrate diff` against the schema prints no difference.

### Task 2: Money (P1, P2)

**Produces:** `parseRupeesToPaise(input: unknown): { ok: true; paise: number } | { ok: false; error: string }`,
`paiseToRupees(paise: number): string` ("499", "499.50"), `MIN_PRICE_PAISE = 100`, `MAX_PRICE_PAISE = 10_000_000`.

- [x] Failing test: `"499"→49900`, `"499.5"→49950`, `"499.50"→49950`, `"699"→69900`, `" ₹1,499 "→149900`, `"1,00,000"→10000000`,
  `"1"→100`; rejects `"0"`, `"0.99"`, `"-1"`, `"1e3"`, `"499.999"`, `""`, `"abc"`, `"1.2.3"`, `"100000.01"`, `"4,99"`,
  `499` (number), `null`. Round trip for every paise value from 100 to 200,000.
- [x] Implement with string arithmetic. Commas are allowed only in Indian or Western grouping positions.

### Task 3: Rules (P7, P10, P12)

**Produces:**
- `resolveVersions<V>(offer: { disabledAt; archivedAt }, versions: V[], now: Date): { live: V | null; scheduled: V | null; governing: V | null }`
- `offerStatus(...)`: `"DRAFT" | "LIVE" | "SCHEDULED" | "ENDED" | "DISABLED" | "ARCHIVED"`
- `publishProblems(draft, now): Record<string, string>`
- `describeChanges(from | null, to): string[]`

- [x] Failing tests: the ₹499 version is live one millisecond before the ₹699 start and ₹699 is live at the start; an ended
  newest version yields no live version even if an older one is open-ended; an immediate version published later than the
  schedule keeps the schedule; disabled and archived give no live version; `describeChanges` prints
  `Price ₹499 → ₹699`, `Added gift: Shri Yantra × 1`, `Removed gift: …`, `Printed Kundali quantity 5 → 3`.
- [x] Implement as pure functions with no imports from Prisma's client at runtime.

### Task 4: Validation (P7)

**Produces:** `parseDraft(body: unknown): DraftInput`, `parsePlan(body: unknown): PlanInput`, both throwing
`ApiError(message, 400, { code: "INVALID_FIELDS", fields })`. Field keys: `title`, `price`, `compareAt`, `planId`,
`purchaseLimit`, `startsAt`, `endsAt`, `gifts.0.title` and so on.

- [x] Failing tests: unknown requirement, quantity 0 and 51, duplicate gift code, two `FAMILY_BIRTH` gifts, 21 gifts,
  `javascript:` image URL, end before start, compare-at not above price, limit 0 and 101; a title-only draft is accepted; all
  problems are reported together, not one at a time.
- [x] Implement. Gift codes match `^[a-z][a-z0-9_]{1,39}$`; if left out, derive one from the title.

### Task 5: Typed error data (matrix 27)

- [x] Failing tests: `errorHandler` sends `err.data` when present and `data: null` otherwise; a plain `Error` with a `data`
  property does **not** leak it; frontend `AuthApiError.data` holds the body's `data`.
- [x] Implement: `new ApiError(message, statusCode, data?)`; the handler reads `data` only from `ApiError` instances.

### Task 6: Service and admin API (P3–P5, P8, P11, P13, P14)

**Produces:** the routes in `API_CONTRACT.md` under `/api/admin/subscriptions`. Every mutation takes `revision`, locks the
offer row `FOR UPDATE`, and returns the full offer detail.

- [x] Failing DB tests over HTTP: create, save draft, publish ₹499, publish ₹699 with the ₹499 row unchanged; saving a draft
  does not change the public offer; two simultaneous publishes give one 200 and one 409 `STALE_REVISION`; a second schedule gives
  `SCHEDULE_EXISTS`; cancel leaves the live version; a plan edit does not alter a published version; USER, ADMIN and anonymous
  callers are refused on every route; each mutation adds exactly one audit row, and a failed one adds none.
- [x] Implement service and router; mount in `admin.route.ts`.

### Task 7: Public API (P6, P16)

**Produces:** `GET /api/subscription-offers`, `GET /api/subscription-offers/:slug`, and
`getOfferOnSale(offerId: string, now: Date, db): Promise<PublicOffer | null>`, which bypasses the cache for order creation.

- [x] Failing DB tests: nothing for draft, scheduled, ended, disabled or archived offers; exact key list of the response; a
  disable is visible on the very next request; the cache never outlives a start or end time.
- [x] Implement; mount in `registerApiRoutes.ts`.

### Task 8: Admin screens (P9)

Load `frontend-design` and `design-taste-frontend` first. Use the existing panel kit; no new visual language.

- [x] Failing vitest tests: list states and filters; empty state leads to "New offer"; the editor sends the price as typed text;
  server field errors appear beside their fields and focus moves to the first; a failed save keeps the form; gifts reorder
  with the keyboard; the review dialog lists the server's changes and says when a schedule or an end date applies;
  `STALE_REVISION` offers a reload without discarding text; IST conversion both ways.
- [x] Implement pages, routes and the nav item; update `AdminSidebar.test.tsx`'s destination list.

### Task 9: Verification

- [x] Backend: new suites, `financial/*`, `adminPanel`, unit suites, type check, build. Frontend: three vitest shards, type check,
  lint on changed files, build. Compare with the baseline in `IMPLEMENTATION_PROGRESS.md`.
- [x] In a browser on the local test database: create the ₹499 offer with four gifts, publish, change to ₹699, schedule,
  disable; check 360 px, keyboard use, worst-case content and layout shift.
- [x] Update progress, matrix, contract. Then start Phase 2.
