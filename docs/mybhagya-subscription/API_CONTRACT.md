# API contract (approved 2026-12-28; each section is final once its phase ships)

Envelope: `{ status, data, message }`, as in the rest of the API. Amounts are integer paise. Times are ISO 8601 UTC; the
admin UI shows IST. Typed failures put `{ code, … }` in `data`.

## For the banner and plans developer

- **Read the offer:** `GET /api/subscription-offers` (public) returns offers that can be bought now, newest first. An empty
  list means show nothing. Never fall back to a price.
- **Start checkout:** link to `checkoutPath(offer.slug)` from `features/subscription/api`, which is `/subscribe/:slug`.
  Sign-in, summary and payment are handled from there. Do not pass an amount.
- **Do not claim** that a subscription unlocks tools, or that delivery covers all of India. Show the offer's own text.

### Shared plan table: proposal awaiting the other developer's agreement

Their branch was not reachable from this session (the remote refused the SSH key), and the last fetched copy of every
remote branch contains no plan code. Until they confirm, this migration exists only in this branch and on local test
databases. Nothing has been applied to a hosted database, so the table can still be renamed or reshaped freely.

| `subscription_plans` column | Type | Meaning |
|---|---|---|
| `id` | text, primary key | |
| `code` | text, unique | Stable identifier, e.g. `premium-annual` |
| `name`, `description` | text | Shown to customers |
| `duration_days` | integer, 1 to 3650 | Length of a subscription |
| `is_active` | boolean | Can new offers use it? |
| `created_at`, `updated_at` | timestamp | |

What we need from any plan table: a stable id, a display name, a duration in days, and an "active" flag. If theirs differs,
only `modules/subscriptions/plan.service.ts` and one foreign key change. No price belongs here; offers carry their own.

`main`'s own `promo_offers` system is removed (`DECISIONS.md` O12). New work on offers or gifts goes into `modules/subscriptions`.

**Questions for them:** is the table name free, do you store duration in days, and which migration timestamp are you using?

| Area | Owner | Route |
|---|---|---|
| Subscription Plans | Other developer | `/admin/subscriptions/plans` (reserved, not built here) |
| Promotional Offers | This branch | `/admin/subscriptions/offers` |
| Subscription Orders | This branch | `/admin/subscriptions/orders` |
| Gift Fulfilment | This branch | `/admin/subscriptions/fulfilment` |

- All four sit in the nav group `subscriptions` in `features/admin/components/adminNav.ts`. This branch adds the group with
  Promotional Offers only; each page is added when it works.
- **Likely merge conflicts:** `App.tsx`, `adminNav.ts` and its test's destination list, `Index.tsx`, `registerApiRoutes.ts`,
  `admin.route.ts`, `custom_db_objects.sql`, and any migration that also creates `subscription_plans`.

```jsonc
// GET /api/subscription-offers → data.offers[]
{ "id": "…", "slug": "launch-offer", "versionId": "…", "version": 3,
  "title": "…", "description": "…",
  "pricePaise": 49900, "compareAtPaise": null, "currency": "INR", "purchaseLimit": 1,
  "plan": { "name": "…", "durationDays": 365 },
  "startsAt": null, "endsAt": null,
  "gifts": [{ "code": "jap_meter", "title": "…", "quantity": 1, "imageUrl": null, "requirement": "SHIPPING_ONLY" }],
  "terms": "…", "shippingPolicy": "…" }
```

## Public

| Method | Path | Notes |
|---|---|---|
| GET | `/api/subscription-offers` | Cached in the server for at most 30 s, never past the next start or end time, and dropped on every admin change |
| GET | `/api/subscription-offers/:slug` | 404 when it cannot be bought now |

## Customer (signed in; other people's orders answer 404)

| Method | Path | Notes |
|---|---|---|
| POST | `/api/subscriptions/orders` | `{ offerId, versionId, contact: { name, email, phone }, acceptedTerms: true, idempotencyKey }`. 201 new, 200 reopened. Returns `{ order, checkout }`; `checkout` is null when the order is already paid |
| POST | `/api/subscriptions/orders/:id/resume` | Reopen an unpaid order |
| POST | `/api/subscriptions/orders/:id/verify` | `razorpay_payment_id`, `razorpay_order_id`, `razorpay_signature`. Returns `{ order }`. A bad signature is 400 `BAD_SIGNATURE`. If Razorpay cannot be asked, 200 with state `VERIFYING` |
| GET | `/api/subscriptions/orders/:id` | Stored state only, safe to poll |
| POST | `/api/subscriptions/orders/:id/check` | Asks Razorpay; limited to one per 10 s per order. In between, the stored state is returned |
| GET | `/api/subscriptions/orders` | My purchases |
| GET | `/api/subscriptions/current` | Subscriptions running now: `{ orderId, planName, startsAt, endsAt }`. There can be several |
| GET | `/api/subscriptions/gifts` | Every parcel, with its items from the purchase snapshot and one plain `status`. `family` is `{ added, max }`, or null without printed Kundalis. No personal details |
| GET | `/api/subscriptions/orders/:id/gifts` | `{ gift }`: details, items, `needs`, `missing`, `editable`, `revision`. `shipment` holds the courier and tracking once the parcel has left. Every route below answers with the same object |
| PATCH | `/api/subscriptions/orders/:id/gifts` | `{ revision, subscriber?, shipping?, billing? }`. Only the sections sent are saved. They may be incomplete, but what is filled in must be valid. `billing: null` means same as shipping |
| POST / PATCH / DELETE | `/api/subscriptions/orders/:id/gifts/family[/:memberId]` | Limit comes from the parcel's own items. A member must be complete. PATCH needs `revision`. Adding the identical person again answers 200 without a second copy |
| POST | `/api/subscriptions/orders/:id/gifts/submit` | `{ revision, kundaliCount, familyConsent, acceptFewer }`. `acceptFewer` is needed when fewer Kundalis are added than bought |
| POST | `/api/subscriptions/orders/:id/gifts/reopen` | "Change details": back to draft until preparation starts. The customer has to confirm again |

`order.state` is one of `AWAITING_PAYMENT`, `ATTEMPT_FAILED`, `VERIFYING`, `UNDER_REVIEW`, `ABANDONED`, `PAID_ACTIVATING`,
`ACTIVE`, `DUPLICATE_REVIEW`, `REFUNDED`. `order.subscription` holds the dates once active,
`order.giftStatus` is the parcel's status, or null when there is no parcel. `order.extraPaymentUnderReview` is true when a second payment for the order is waiting
for the team.

| Code | HTTP | Meaning |
|---|---|---|
| `OFFER_CHANGED` | 409 | Version is no longer current; `data.offer` holds the new one |
| `OFFER_UNAVAILABLE` | 409 | Disabled, not started or ended |
| `PURCHASE_LIMIT` | 409 | Limit for this offer reached, counted across all its versions |
| `PAYMENT_UNRESOLVED` | 409 | An earlier payment is still being checked; `data.orderId` |
| `ORDER_REPLACED` | 409 | A newer version was accepted instead; this order cannot be reopened |
| `PAYMENT_NOT_STARTED` | 503 | Razorpay did not create its order. Nothing was charged; trying again is safe |
| `PAYMENTS_UNAVAILABLE` | 503 | Payments are not configured |
| `STALE_REVISION` | 409 | Edited elsewhere; reload |
| `INVALID_FIELDS` | 400 | `data.fields` maps field to message |
| `SCHEDULE_EXISTS` | 409 | A future version is already scheduled |
| `DETAILS_LOCKED` | 409 | Preparation has started |
| `FAMILY_LIMIT` | 409 | Maximum reached |
| `DETAILS_CONFIRMED` | 409 | Already confirmed; "Change details" first |
| `DETAILS_MISSING` | 409 | Something is still needed before confirming |
| `DUPLICATE_MEMBER` | 409 | Same name and date of birth already added |

Customer-facing `state`: `AWAITING_PAYMENT`, `VERIFYING`, `ATTEMPT_FAILED`, `PAID_ACTIVATING`, `ACTIVE`, `REFUNDED`,
`ABANDONED`,
`DUPLICATE_REVIEW` (paid, but above the purchase limit: "your additional payment is under review").

## Admin (`/api/admin/subscriptions`, SUPERADMIN, audited)

| Method | Path | Notes |
|---|---|---|
| GET / POST | `/plans` | Minimal list and create |
| GET / POST | `/offers` | `?q=&status=&page=&pageSize=` |
| GET | `/offers/:id` | Live, scheduled and draft versions, what publishing would change, history |
| PUT | `/offers/:id/draft` | `{ revision, price: "499.50", purchaseLimit, startsAt, endsAt, gifts[], … }`; price is a decimal string. Creates the draft if there is none |
| POST | `/offers/:id/publish` | `{ revision, reason? }`. A future `startsAt` schedules it and leaves the live version on sale |
| POST | `/offers/:id/cancel-schedule` | Withdraws the scheduled version |
| POST | `/offers/:id/disable`, `/enable`, `/archive` | `{ revision }`. No delete |
| GET | `/offers/:id/audit` | Audit records for this offer, paged |
| GET | `/orders` | `q` (order number, name, email, phone, tracking), `stage`, `payment` (`PAID`, `UNPAID`), `attention=1`, `sort` (`newest`, `oldest`), `page`. `emails=failed` finds orders with an email that could not be sent. Also returns `failedEmails`, `emailStatus` (`ON`, `OFF`, `NOT_CONFIGURED`, `LOCAL_LINKS`), the count for each stage, the number of flagged orders and of payment messages without an order. No address or birth data |
| GET | `/orders/:id` | Everything for one order. `gift.actions` lists what can be done now. Opening is audited once an hour for each admin |
| POST | `/orders/:id/check-payment` | Asks Razorpay. Returns `{ answer, order }`; `answer` is `paid`, `authorized`, `started`, `none` or `unknown`. There is no "mark as paid" |
| POST | `/orders/:id/close-flag` | `{ reason, note }`. Closes the flag that is showing, of any kind. Moves no money |
| POST | `/orders/:id/details/verify` | `{ revision }` |
| POST | `/orders/:id/details/clarify` | `{ revision, message }`, before preparation. The customer's form opens again |
| POST | `/orders/:id/details/reopen` | `{ revision, message }`, after preparation has started and before sending |
| POST | `/orders/:id/fulfilment` | `{ revision, to }`. `SHIPPED` needs `courier` and `trackingNumber`, `trackingUrl` is optional; `EXCEPTION` and `RETURNED` need `note` |
| PATCH | `/orders/:id/shipment` | `{ revision, courier, trackingNumber, trackingUrl }`. Corrects a mistake after sending |
| PATCH | `/orders/:id/items/:itemId` | `{ revision, prepared }`, while preparing, from 0 to the confirmed number |
| POST | `/orders/:id/notes` | `{ body }`. Never shown to customers |
| GET | `/orders/export?stage=` | CSV of delivery details for one stage, through the existing formula-safe `toCsv`. No birth data. Audited with the order ids |
| POST | `/orders/:id/emails/:emailId/retry` | Only for an email that could not be sent. It is checked again first, so an outdated one is dropped. Answers with the order. Audited |

Every parcel change answers with the whole order. Errors: 409 `STALE_REVISION`, 409 `NOT_ALLOWED_NOW`, 409 `SENDING_HELD`, 400 `INVALID_FIELDS`.

## Webhook

`POST /api/payments/razorpay/webhook` (existing URL). Add `order.paid` to the subscribed events in the Razorpay Dashboard;
keep the current five. That is a manual change for the owner.
