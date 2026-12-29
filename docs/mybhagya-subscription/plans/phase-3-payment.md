# Phase 3: confirming payment

> Task-by-task plan. Steps use checkboxes. Spec: `../ARCHITECTURE.md` ("Confirming payment", "Refunds", "Worker").

**Goal:** every captured payment for an offer is recorded exactly once, whichever way we hear about it, and nothing is ever
lost, credited to a wallet or refunded by us.

**Architecture:** one function, `finalizeVerifiedSubscriptionPayment()`, called by the browser callback, the webhook inbox and
reconciliation. Recording is one transaction. Allocation (is it within the purchase limit?) is a second one. Creating the
subscription itself is Phase 4 and joins the second transaction.

## Global constraints

- Only a captured payment confirmed by Razorpay (its API, or a webhook signed over the raw bytes) counts.
- A stored provider order id is always the real one. A captured payment is never dropped.
- No automatic refund, no wallet, coin or credit write.
- Stored webhook payloads for offers hold ids, amounts and states only. No email, phone or card data.
- Wallet recharge and Dasha behave exactly as before.

## Review focus (likely to bite, each pinned to a task)

1. The customer pays and closes the tab before the callback runs (Tasks 3 and 5).
2. `refund.processed` arrives before `payment.captured` (Task 4).
3. `refund.created` arrives after `refund.processed` and must not reopen it (Task 4).
4. The server restarts between saving an event and processing it (Task 3).
5. The worker keeps the hosted database awake by polling (Task 5).

### Task 1: Migration `20261228140000_subscription_payment_state`

- [x] `subscription_orders`: `activation_state` (`NONE`, `PENDING`, `ACTIVE`, `DUPLICATE_REVIEW`, `CANCELLED`), `paid_at`,
  `allocated_at`, `verifying_since`, `review_reason`, `review_detail`, `next_check_at`, `check_attempts`, `last_checked_at`.
- [x] `payment_webhook_events`: `state` (`DONE` by default, `PENDING`, `UNMATCHED`, `FAILED`), `attempts`, `next_attempt_at`,
  `processed_at`, `last_error`. Existing rows and the wallet code keep `DONE`.
- [x] Partial indexes on due work only. Prove: applies to the old schema, `migrate diff` is empty.

### Task 2: Finalizer: `payment.finalize.ts`

`finalizeVerifiedSubscriptionPayment({ paymentRowId, payment })` returns the outcome: `recorded`, `already`, `duplicate`,
`mismatch` or `not_captured`. `allocateOrder(orderId)`.

- [x] Failing DB tests: 1, 2, 3, 7–8, 9–10, 12, 17 (allocation half), 19, 22, 24, 25, 28, 29.
- [x] Implement.

### Task 3: Callback, check and webhook inbox

`POST /orders/:id/verify`, `POST /orders/:id/check`; `subscription.webhook.ts`: `takeWebhookEvent()`, `processEvent(id)`.

- [x] Failing tests: 5–6, 11, 13, 14–15, 31, other people's orders, one check per 10 seconds.
- [x] The earlier order is settled when creation finds it paid (extends rows 18 and 30).
- [x] Implement. The existing switch is reached unchanged for everything that is not ours.

### Task 4: Refunds and disputes

- [x] Failing tests: 20 (before dispatch), 26, 32, 33, and status never moving backwards. Row 34 belongs to Phase 6.
- [x] Matched by payment id only.

### Task 5: Reconciliation and worker: `subscription.worker.ts`

- [x] Failing tests: 16, 35, back-off steps, exhaustion stays visible, a crashed pass is retried, two passes never take the
  same job.
- [x] Implement. Started and stopped in `server.ts`, never in `createApp()`.

### Task 6: Order page and admin payments

- [x] Verify after Razorpay, poll with increasing gaps, "Check again", every customer state in plain words.
- [x] Admin Payments says what each payment was for and marks extra payments.

### Task 7: Verification

- [x] Suites 21 and 22, type checks, lint, build against the baseline. Browser pass for the paid journey.
- [ ] **RZP rows (1, 2, 16, 36) need Razorpay test keys from the owner.** They stay open until actually run.
