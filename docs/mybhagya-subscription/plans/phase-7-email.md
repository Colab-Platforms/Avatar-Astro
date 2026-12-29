# Phase 7: email

> Task-by-task plan. Steps use checkboxes. Spec: brief Phase 7, `../DECISIONS.md` D5, D10, D12.

**Goal:** customers hear by email about their payment, details, parcel and refunds: once, truthfully, and never at the cost of the
purchase itself.

**Architecture:** the change that causes an email writes its outbox row in the same transaction (`email.queue.ts`). The existing
worker sends due rows (`email.worker.ts`). Just before sending it reads the order again, drops emails that are no longer true and
writes the text from current facts (`email.templates.ts`, pure). `email.sender.ts` is the only file that knows Resend.

## Rules

- Off unless `SUBSCRIPTION_EMAILS_ENABLED=true`, Resend is configured and links are `https`. While off, emails wait.
- No birth data, no address, no payment ids, no team notes in any email or log. Links lead to pages that need a sign-in.
- Resend remembers an idempotency key for 24 hours (checked in their docs, 2026-12-29). All retries of one email fit in 21 hours and
  use the row id as the key. If a retry would come later than that and an earlier try may have arrived, it stops and asks a person.
- An outage stops the pass, so payments are never held up by email.
- Reminders: one queued at a time, for each period in which we wait for the customer. `SUBSCRIPTION_REMINDER_HOURS`, default `24,72,168`.
- No promise about delivery dates, PIN codes, website tools or tax. No threat that gifts expire.

## Emails

| Type | Queued when | Dropped at sending unless |
|---|---|---|
| `SUBSCRIPTION_ACTIVE` | Activation | Order is active |
| `ACTIVATION_DELAYED` | Activation failed again in the worker, ten minutes' grace | Still paid and not active |
| `PAYMENT_UNDER_REVIEW` | Paid above the purchase limit | Still under review |
| `GIFT_REMINDER` | Activation, "Change details", question from the team | Details still not confirmed, parcel not started or cancelled |
| `DETAILS_RECEIVED` | Customer confirms, five minutes' grace | Still confirmed, not sent yet |
| `DETAILS_QUESTION` | Team asks or opens the details again | Question still open |
| `PARCEL_SENT`, `TRACKING_CHANGED`, `PARCEL_DELIVERED`, `PARCEL_PROBLEM`, `PARCEL_RETURNED` | The step itself | Parcel is still at that step |
| `REFUND` | Razorpay reports a refund as processed | Always true; the text follows what was refunded |

## Tasks

- [x] 1. Unit tests, then `email.templates.ts` (every type: facts shown, everything escaped, nothing private) and the pure parts of
  `email.queue.ts` and `email.sender.ts` (reminder setting, error classes, when sending is allowed)
- [x] 2. Migration: `email_outbox.first_attempt_at`
- [x] 3. DB tests, then queueing in activation, refunds, details and parcel steps
- [x] 4. DB tests, then the worker: claim, drop, send, retry, give up, outage, two workers at once
- [x] 5. DB tests, then `POST /orders/:id/emails/:emailId/retry`, failed count and filter in the order list
- [x] 6. Admin screen: email list, "Send again", failed filter, notice while sending is off
- [x] 7. Browser check, deliberate breaks, full regression, docs
