# Subscription offer: design

Date: 2026-12-28 · Status: **approved with conditions, 2026-12-28** · Source brief: `/MyBhagya_Subscription_Implementation_Prompt.md`
(the admin-priced version). Decisions and who made them: `DECISIONS.md`.

## Intent

An admin publishes a promotional offer (first one: ₹499 with four physical gifts). A customer buys it in under a
minute, the payment is never lost even on a bad connection, a subscription becomes active, and afterwards the customer
fills in what the team needs to prepare and post the gifts. The team works from one order screen.

Why it is shaped this way: payment has to be fast, so everything slow (birth details, five family members, address)
comes after it.

## Goals

- Price, gifts and quantities are changed in the admin panel, never in code.
- A captured payment within the purchase limit always ends in an active subscription and exactly one gift package. One
  above the limit is kept, flagged and shown to the customer as under review.
- Customers can stop and resume the gift form on any device.
- The team sees everything needed to print, pack and post one parcel.

## Non-goals

Auto-renewal, WhatsApp/SMS, wallet or coin changes, Kundali generation or PDFs, digital credits, final banner artwork,
core plan management UI, tax invoices, automatic refunds.

## Anti-goals (a failure even if it works)

- An offer payment credited to a wallet.
- A customer charged a price they did not see.
- "Payment failed" shown when the outcome is simply unknown.
- Birth details or addresses in emails, logs, audit summaries or list responses.
- Family profiles silently dropped because fewer than five were sent.
- A scheduled price taking the current offer off sale early.
- Promising delivery everywhere, or premium tools, before either is true.

## What exists today (audit)

| Area | Today | Effect on this work |
|---|---|---|
| Stack | Express 4 + Prisma 7 + Postgres (Neon); Vite + React 18 + React Router + React Query + Tailwind | Reuse. The Next.js parts of the React skill do not apply |
| Subscriptions | None, on `main` or any pushed branch | We add a minimal shared plan and subscription record |
| Payments | `modules/payment`: Razorpay adapter, `payment_orders`, raw-body webhook, `payment_refunds`, daily sweep | Extend. See "Changes to live payment code" |
| Jobs | In-process timers, single instance by rule (`server.ts`) | Database-backed job rows, driven by one more timer. No new dependency |
| Email | Resend through `utils/mailer.ts`, fire-and-forget, no log | We add an outbox table |
| Admin | Every `/api/admin` route is SUPERADMIN only; `ADMIN` opens nothing; `MAIN_ADMIN_EMAIL` can pin it to one person | Price editing and fulfilment cannot be split between people without a new role, which the brief rules out |
| Audit log | `writeAudit(req, …, tx)` commits with the change | Reuse |
| Login return | `state.from` survives only password and Google sign-in on `/login`; register, OTP, onboarding and `PublicRoute` drop it | We add a saved return path |
| Addresses, orders | None (`/dashboard/orders` is a "not available" page) | New tables |
| Legal pages | Footer links to `/privacy-policy` and `/terms-and-conditions` have no route | Owner must supply before launch |

## Approaches

| | Approach | Trade-off | Verdict |
|---|---|---|---|
| A | Each payment attempt is a `payment_orders` row with purpose `SUBSCRIPTION_OFFER`, linked to a new `subscription_orders` row, with its own finalizer | One webhook, one refund record and one revenue figure. Needs guarded edits to live payment code | **Chosen by owner** |
| B | Separate subscription payment tables | No edits to wallet crediting, but refunds, webhook handling and revenue reporting exist twice | Rejected |
| C | Razorpay Subscriptions | Creates a recurring mandate, which the brief rules out | Not offered |

## Data model (all additive)

```
SubscriptionPlan ──< PromotionalOfferVersion >── PromotionalOffer
                          │  └──< PromotionalOfferGift
                          ▼ (snapshot copied, never read live)
User ──< SubscriptionOrder ──< PaymentOrder (existing, purpose=SUBSCRIPTION_OFFER) ──< PaymentRefund (existing)
              ├── UserSubscription (0..1)
              └── GiftOrder (0..1) ──< GiftOrderItem
                                   └──< GiftFamilyMember
EmailOutbox        PaymentWebhookEvent (existing + processing columns)
```

- **SubscriptionPlan**: code, name, description, `durationDays`, active. No price. This is the table the other developer
  extends.
- **PromotionalOffer**: the stable identity. Slug, `disabledAt`, `archivedAt`, `revision` for stale-editor checks.
  Purchase limits are counted against this id.
- **PromotionalOfferVersion**: `DRAFT`, `PUBLISHED` or `WITHDRAWN` (a cancelled schedule). Title, plan, `pricePaise`,
  optional `compareAtPaise`, window, terms, shipping policy, `purchaseLimit` (default 1), and `effectiveFrom`, set on
  publish. Frozen once published, including a copy of the plan's name and duration. One draft per offer (partial unique
  index).
- **PromotionalOfferGift**: code, title, quantity, image, order, `requirement`: `SHIPPING_ONLY | SUBSCRIBER_BIRTH |
  FAMILY_BIRTH`. Any other requirement is rejected on save.
- **SubscriptionOrder**: public order number, user, offer version, full snapshot, amount, contact details, idempotency
  key, `paymentState`, `activationState`, refund state, review flag and reason, next check time.
- **PaymentOrder**: gains a nullable foreign key `subscriptionOrderId`.
- **UserSubscription**: plan, start, end, status, unique source order.
- **GiftOrder**: unique per order; form status, fulfilment status, subscriber birth details, addresses, consent time,
  confirmed Kundali count, courier and tracking, `revision`.
- **EmailOutbox**: unique `dedupeKey`, type, recipient, state, attempts, next attempt, provider id.

New financial tables use `onDelete: Restrict` to the user. Account deletion in this app is a soft delete, so nothing
changes for it. The existing `payment_orders` cascade is left as it is.

### Which version is on sale

One function, `resolveVersions(versions, now)`, answers this for the banner, the checkout and order creation:

- **Live** = the published version with the latest `effectiveFrom` that is not in the future, unless its end date has
  passed or the offer is disabled or archived.
- **Scheduled** = a published version whose `effectiveFrom` is in the future.

So a live ₹499 version stays on sale until the moment the ₹699 version starts, with no timer involved.

### The ad

`components/promo/SubscriptionOfferPopup.tsx` opens about 5 seconds after landing on the home page, once per page load, when an
offer is on sale and the visitor has no running subscription. `useHomeOffer.ts` turns the first live offer into what the design
draws: price, length, gifts and pictures come from the offer, and there is no fallback offer. The button goes to
`/subscribe/:slug`. To take the ad down, disable the offer in the admin.

### The duplicate tables from `main`

`20261228120000_add_promo_offers` created `promo_offers` and `promo_offer_gifts`. It stays as history, and
`20261230120000_remove_duplicate_promo_offers` drops both tables. If either holds a row it stops and deletes nothing. Then:
re-create those offers under Promotional Offers, empty the two tables, run
`npx prisma migrate resolve --rolled-back 20261230120000_remove_duplicate_promo_offers`, and deploy again.

**`prisma db push` skips that check.** The two tables are no longer in the Prisma schema, so a push would remove them itself.
Before pushing to a shared database, look whether they exist and are empty.

## Money

Admin input is a string. The server accepts `^\d+(\.\d{1,2})?$` and converts by string arithmetic, no floats.
Minimum 100 paise (Razorpay's documented minimum); ceiling ₹1,00,000, our own typo guard. Razorpay's maximum is
per account and unpublished. The total always equals the offer price.

## Buying

```
banner ─▶ /subscribe/:slug ─(signed out)─▶ login / register / OTP / Google ─▶ back to /subscribe/:slug
       confirm name, email, phone ─▶ POST /api/subscriptions/orders {offerId, versionId, contact, idempotencyKey}
         409 OFFER_CHANGED ─▶ show the new summary, ask again      (never charge the new price silently)
         201 ─▶ Razorpay Checkout ─▶ /subscribe/orders/:id (status page)
```

- `versionId` is the acknowledged quote: versions are immutable, so it fixes price, gifts and terms.
- Creation takes an advisory lock on (user, offer id), so two clicks or two tabs produce one order.
- An unpaid order can be reopened at its accepted price for 30 minutes, even if the price has since changed, unless the
  offer was disabled or has ended. Checkout's own `timeout` is set to the time left.
- **Expiry only limits opening checkout.** It never means "unpaid". Before a replacement order is created, the earlier
  one is checked with Razorpay:

| Razorpay's answer | What happens |
|---|---|
| Captured payment | Finalize the earlier order. No new order |
| API error or timeout | `PAYMENT_UNRESOLVED`. No new order until there is an answer |
| A payment is authorized or still in progress | `PAYMENT_UNRESOLVED` |
| Confirmed no payment, same version | Reopen the same Razorpay order |
| Confirmed no payment, version changed | New order at the newly accepted price; the earlier one stays under reconciliation |

- If the customer already has an active subscription, checkout shows the new purchase's own start and end dates and says
  the existing one is not changed or extended.
- The internal row is written first and its id is the Razorpay `receipt`. Razorpay documents `receipt` as unique and
  as an idempotency key, and orders can be listed by it, so a timed-out creation is looked up, not repeated blindly.
  **This must be proven in Razorpay test mode before it is relied on.** Nothing depends on it for safety: after a
  timeout the customer has not been given any Razorpay order id, so an order the lookup misses can never be paid. The
  worst case is an unused order at Razorpay, never a second charge.

## Confirming payment

Three callers, one function: `finalizeVerifiedSubscriptionPayment()`.

1. **Browser callback**: signature checked against the *stored* Razorpay order id, then the payment is fetched from
   Razorpay.
2. **Webhook**: signature over raw bytes; the event is saved as `PENDING` before we answer 200, then processed. Razorpay
   implies a 5-second limit and disables a webhook after 24 hours of failures, so we answer fast.
3. **Reconciliation**: unresolved orders are checked against Razorpay at 2, 5, 15 and 60 minutes, then 6, 24 and 72 hours.

Recording is one transaction; allocation and activation are a second, so an activation fault can never look like a
payment fault:

- **Record**: lock order and payment row; check status is captured, amount, currency and order match; mark paid.
- **Allocate**: under the same (user, offer id) lock used at creation, count activated purchases for that offer. Within the
  limit, continue. Over it, mark the order `DUPLICATE_REVIEW` and stop.
- **Activate**: create the subscription, gift order, items and confirmation email. Each has a unique key on the order, so
  repeating it changes nothing. If it fails the order stays "activation pending" and the worker retries.

| Situation | Result |
|---|---|
| Same payment again, any source, any order | No change |
| Second captured payment for one order | Kept as its own `payment_orders` row: its real payment id, a link to the original payment, and the real Razorpay order id in a new non-unique `providerOrderRef` column (`providerOrderId` is unique and stays empty). Flagged. No second package, no refund by us |
| Two separate orders for one offer both captured, over the purchase limit | The first activates. The second is recorded as paid and flagged. The customer sees that the additional payment is under review; a person resolves it |
| Refund of an extra payment | Clears that flag. The subscription and parcel are untouched |
| Amount, currency or order mismatch | Not activated, flagged |
| `payment.failed` after capture | Ignored |
| Capture after our local expiry, or after the offer was disabled | Honoured at the original price, within the purchase limit |
| Authorized but not captured | Stays "verifying"; flagged after 24 hours |

### Webhook arrives before the order is linked

A verified event whose Razorpay order id we do not know yet is stored as `UNMATCHED`, never dropped. The worker retries it
with backoff: look for the order id again, then ask Razorpay for that order and match its `receipt` to our row. If it is
still unmatched when attempts run out, it stays visible to the admin.

## Refunds

| Situation | Result |
|---|---|
| Refund created or pending | Recorded. Dispatch is held. Nothing is cancelled yet |
| Refunds processed for the full activating payment, before dispatch | Subscription ends, parcel cancelled |
| Partial refund, or any refund after dispatch | Flagged for a person |
| Refund failed | Hold released, flagged |
| Refund of an extra or duplicate payment | Clears that flag. The valid purchase is untouched |
| Capture arrives after a full refund was recorded | Payment recorded; the order is not reactivated |

The refunded total is summed from stored refund rows, so event order does not matter. Marking an order shipped is refused
while it is cancelled or a refund is unresolved. Every step is audited or stored with its source event.

## Worker

All job state is in Postgres; nothing is lost on restart. Neon suspends an idle database, so the worker sleeps instead of
polling:

- After each pass it reads the earliest `next_attempt_at` from partial indexes and sleeps until then, up to
  `SUBSCRIPTION_WORKER_IDLE_MS` (default 30 minutes).
- Creating a job in this process wakes it at once. The backend runs as a single instance, so nothing else creates jobs.
- Batches are bounded and claimed with `FOR UPDATE SKIP LOCKED` and a lease, so a crashed pass is retried.
- Failures back off. When attempts run out the row is kept, shown in the admin screen, and can be checked by hand.
- The admin order screen counts stale and unresolved payment jobs.

## Changes to live payment code

Kept as small as possible, each with a regression test on wallet recharge and Dasha:

1. `creditOrderOnce` refuses `SUBSCRIPTION_OFFER`. Today it would credit the wallet for any purpose except Dasha.
2. The webhook hands subscription orders to the inbox before the existing switch.
3. `sweepAbandonedOrders` skips `SUBSCRIPTION_OFFER`.
4. The adapter gains `findOrderByReceipt` and a version of `fetchOrderPayments` that throws on API errors.
5. Admin Payments shows what each payment was for, and marks duplicates.
6. Refunds on subscription orders are matched by payment id only. `recordRefundOrDispute` matches payment id *or* order
   id, which could attach an extra payment's refund to the original payment.

One shared change outside payments: `ApiError` gains an optional `data` field that `errorHandler` passes through, and the
frontend's `AuthApiError` exposes it. Today error responses always send `data: null`, so typed codes such as
`OFFER_CHANGED` could not reach the browser. Existing errors are unaffected.

**Existing wallet defect:** `fetchOrderPayments` returns an empty list when Razorpay's API fails, so
`sweepAbandonedOrders` marks the recharge `EXPIRED` and never looks again. Fixed separately on
`fix/wallet-recharge-recovery`, not in this feature's changes.

## Gift details and the parcel

Form status: `DRAFT → SUBMITTED → VERIFIED`, with `NEEDS_CLARIFICATION` returning it to the customer.
Fulfilment: `AWAITING_DETAILS → PREPARING → READY → SHIPPED → DELIVERED`, plus `EXCEPTION`, `RETURNED`, `CANCELLED`.
The allowed steps are one table in `fulfilment.rules.ts`. The service checks it under the order lock, and the admin screen shows
the same list. Preparing needs checked details; ready needs every gift counted; a delivered or lost parcel can become a problem
or a return; a returned one can be sent again. Every change needs the revision the admin was looking at.

- One parcel. The customer confirms the final Kundali count on submit, and is told plainly how many they have not used.
- They can change anything until an admin presses **Start preparing**, which covers printing and packing. After that the
  form is read-only and points to support; an admin can reopen it, which is audited.
- The family limit comes from the order's snapshot and is checked under a row lock.
- Birth fields reuse `BirthDateTimePlaceFields` and the central profile validation. Corrections stay on the gift order
  and never overwrite the profile.

## Email

`email.queue.ts` writes a row to `EmailOutbox` in the transaction that changes the order. `email.worker.ts` runs at the end of each
worker pass: claim, read the order, drop what is no longer true, render (`email.templates.ts`), send (`email.sender.ts`), record.
Tries are spread over less than 21 hours with one idempotency key. An outage pauses all emails for five minutes. After the last try
the row is `FAILED` and shows in the admin order list. Reminders are queued one at a time, and stop when the customer confirms.

## Screens (text sketches)

Existing look throughout: `home-*` tokens and serif headings for customers, `panel/ui.tsx` for admin.

```
/subscribe/:slug                                /dashboard/gifts/:orderId
┌ Your details ──────┬ Order summary ───────┐   ┌ Your gifts     Order MB-7K2Q9 · Active to 28 Dec 2027 ┐
│ Name   [_________] │ {offer title}        │   │ 1 About you      ✓ complete                          │
│ Email  [_________] │ {qty} × {gift} …     │   │ 2 Family Kundalis  2 of 5 added    [Add a member]     │
│ Mobile [_________] │ Valid {n} days       │   │ 3 Delivery       Needs a PIN code                     │
│                    │ Total ₹{price}       │   │ 4 Review and confirm                                  │
│ We'll ask for gift │ {shipping text}      │   ├───────────────────────────────────────────────────────┤
│ details after you  │ {terms link}         │   │ {gift}  ×1   Waiting for your details                 │
│ pay.               │ [Pay ₹{price}]       │   │ {gift}  ×1   Waiting for your details                 │
└────────────────────┴──────────────────────┘   └───────────────────────────────────────────────────────┘

/admin/subscriptions/offers/:id
┌ Diwali offer        Live: v3 ₹499   Draft: v4 (unpublished changes) ┐
│ Title · Plan · Price ₹[____] · Was ₹[____] · Starts/Ends (IST)      │
│ Purchases per customer [1]   Terms [____]   Shipping text [____]     │
│ Gifts  ↑↓ [name] [qty] [needs: delivery | your birth | family] [×]  │
│ [Save draft]  [Preview]  [Publish…] → "₹499 → ₹699, Yantra removed" │
└─────────────────────────────────────────────────────────────────────┘
```

## Security and privacy

- Every customer query filters by the token's user id; someone else's order answers 404.
- Tokens travel in the `Authorization` header, not cookies, so CSRF does not apply.
- Admin lists return no address or birth data. Opening an order and exporting are audited, by id only.
- Webhook rows for these orders store ids, amount and status, not Razorpay's full payload.
- Consent for family members' details is a required tick with a stored time.

## Left to the builder

File layout inside `modules/subscriptions`, component breakdown, exact copy, retry backoff within the limits above.
