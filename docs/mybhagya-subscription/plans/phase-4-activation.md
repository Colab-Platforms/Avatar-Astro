# Phase 4: activation and My Gifts

> Task-by-task plan. Steps use checkboxes. Spec: `../ARCHITECTURE.md` ("Confirming payment", "Refunds").

**Goal:** a confirmed payment within the purchase limit always ends in one active subscription and one gift package, and the
customer can find both later.

**Architecture:** `allocateOrder()` (Phase 3) also activates, in the same transaction and under the same locks. Everything it
creates has a unique key on the order. A failure rolls the whole step back; the order stays paid and the worker retries.

## Decisions used

- The subscription starts when the payment is recorded and lasts exactly the days in the order's snapshot.
- Buying while another subscription is active is allowed (owner, 2026-12-29). Each purchase has its own record. Checkout shows both.
- "Active" is worked out from the dates and `cancelled_at`. There is no stored "expired" state to go stale.
- An offer without gifts makes no gift package.

## Review focus

1. Activation fails half-way: no subscription without its parcel (Task 2).
2. The offer is edited after the purchase: gifts and days still come from the snapshot (Task 2).
3. A full refund after the parcel was sent must not cancel anything by itself (Task 2).
4. The confirmation arrives five ways at once (Task 2).
5. A customer with an active subscription buys another offer without seeing that the dates overlap (Task 4).

### Task 1: Migration `20261229100000_subscription_activation`

- [x] `user_subscriptions`, `gift_orders`, `gift_order_items`, `email_outbox`. Prove: applies to the old schema, no difference.

### Task 2: Activation and refunds after it

- [x] Failing DB tests: G1, 17, 20 (after dispatch), snapshot, no gifts, over the limit, second offer while active.
- [x] `activation.ts`: `activate(tx, order)`, `cancelActivation(tx, orderId)`. The outbox row is written now and sent in Phase 7.

### Task 3: Reading

- [x] `GET /api/subscriptions/current` (active ones), `GET /api/subscriptions/gifts`; order gains `subscription` and `hasGifts`.
- [x] Failing tests: own data only, exact fields.

### Task 4: Screens

- [x] Order page: active dates and a link to My Gifts. `/dashboard/gifts`: every package with its real items and status.
- [x] C8: checkout shows the existing end date and the new purchase's own dates.

### Task 5: Verification

- [x] All suites, type checks, lint, builds against the baseline; browser pass at 360, 768 and 1440 px.
