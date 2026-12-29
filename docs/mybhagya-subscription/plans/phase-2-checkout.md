# Phase 2: checkout

> Task-by-task plan. Steps use checkboxes. Spec: `../ARCHITECTURE.md` ("Buying"), decisions in `../DECISIONS.md`.

**Goal:** a signed-in customer accepts an offer at the price shown and gets exactly one order, linked to one Razorpay order.

**Architecture:** `subscription_orders` holds what was agreed (a snapshot). Each payment attempt is a `payment_orders` row with
purpose `SUBSCRIPTION_OFFER`. Recording and activating a payment is Phase 3; until then a captured payment is reported as
"being checked", never lost and never credited to a wallet.

## Global constraints

- Amount, plan, gifts and terms come from the published version on the server. The client sends ids only.
- No Razorpay call while a database lock is held.
- Unknown is never "failed" and never "unpaid".
- No wallet, coin or credit writes. Wallet and Dasha tests must still pass.
- English only. No promise of delivery everywhere or of premium tools.

## Review focus (likely to bite, each pinned to a task)

1. Razorpay creation times out, then the customer presses Pay again (Task 3).
2. Two tabs press Pay in the same second (Task 3).
3. The customer paid, the callback was lost, and they press Pay again (Task 3).
4. A person signs in through register + OTP and must come back to checkout (Task 5).
5. The admin changes the price while the checkout page is open (Tasks 3 and 6).

### Task 1: Migrations

- [x] `20261228130000_subscription_payment_purpose`: the enum value, alone.
- [x] `20261228130100_subscription_orders`: `subscription_orders`; on `payment_orders`: `subscription_order_id` (Restrict),
  `provider_order_ref`, `duplicate_of_id`, `create_started_at`; CHECK that the purpose and the link always agree; partial
  unique index for one waiting order per customer and offer.
- [x] Prove: apply to the old schema in the test database, `migrate diff` is empty.

### Task 2: Guards in live payment code

- [x] Failing tests: `creditOrderOnce`, `confirmRechargeOrder`, `markOrderFailed` and `sweepAbandonedOrders` leave a
  subscription payment and the wallet untouched.
- [x] Implement. Run every wallet and Dasha suite.

### Task 3: Order creation

`order.service.ts`: `createOrder(userId, input)`, `resumeOrder(userId, id)`, `getOrder(userId, id)`, `listOrders(userId)`.

- [x] Failing DB tests with a fake Razorpay: C4, C5, 18, 23, 24 (creation half), 29 (creation half), 30, other people's orders
  answer 404, snapshot unchanged after the offer changes, limit above 1.
- [x] Implement. `payment.provider.ts` gains `findOrderByReceipt` and a payments read that throws on API errors.

### Task 4: Routes

- [x] `/api/subscriptions/orders` create, resume, read, list; `auth("USER")`, no-store, rate limits, exact field lists.

### Task 5: Return path after sign-in (C1, C2)

- [x] `lib/returnPath.ts`: `rememberReturnPath`, `peekReturnPath`, `clearReturnPath`. Same-origin paths only, 60 minutes.
- [x] Failing tests for password, Google, register + phone, register + email OTP, onboarding. `getPostAuthPath` reads it.

### Task 6: Checkout page and temporary banner (C3, C5, C6, C8, C9)

- [x] `/subscribe/:slug`, `/subscribe/orders/:id`, banner behind `VITE_SUBSCRIPTION_BANNER`. Design skills apply.

### Task 7: Verification (C7)

- [x] Suites, type checks, lint, build against the baseline. Browser pass: 360 px, keyboard, slow network, worst-case text.
