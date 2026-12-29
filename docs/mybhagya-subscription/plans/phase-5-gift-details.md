# Phase 5: gift details

> Task-by-task plan. Steps use checkboxes. Spec: `../ARCHITECTURE.md` ("Gift details and the parcel").

**Goal:** the customer gives everything the team needs for one parcel, in any order, on any device, without losing anything.

**Architecture:** details live on `gift_orders` and `gift_family_members`, never on the profile. Every change takes the order lock
(shared with refunds and Phase 6). Section saves carry the `revision` they were read at. Which sections exist comes from the
parcel's own items, never from the live offer.

## Decisions used

- Drafts may be incomplete, but a value that is filled in must be valid. A family member is saved only when complete.
- Confirming needs the exact revision and count on screen. Fewer Kundalis than bought needs its own tick.
- After confirming, details are read-only. "Change details" returns them to draft, until preparation starts.
- Delivery country is India (phone numbers are Indian too). No promise is made about any PIN code.
- Birth details are prefilled from the profile and never written back to it.
- An identical repeated "add" is treated as the same add, so a lost answer does not make a duplicate.

## Review focus

1. The answer to a save is lost and the customer presses again (Tasks 2 and 3).
2. Two devices edit at once (Task 2).
3. A refund or "Start preparing" happens while the form is open (Task 2).
4. The customer confirms while a section has unsaved changes (Task 3).
5. A parcel with no birth or family gifts must not ask for them (Tasks 2 and 3).

### Task 1: Migration `20261229120000_gift_details`

- [x] Columns on `gift_orders`, table `gift_family_members`. Prove: applies to the old schema, no difference.

### Task 2: Service and routes

- [x] Failing DB tests: G2, G3, G4, G5 (customer half), ownership, stale revision, validation, lock, personal data never logged.
- [x] `gift.validation.ts`, `gift.details.ts`; `GET/PATCH /orders/:id/gifts`, `POST …/family`, `PATCH/DELETE …/family/:memberId`,
  `POST …/submit`, `POST …/reopen`.

### Task 3: Screens

- [x] `/dashboard/gifts/:orderId`: four sections, review, confirmed view. My Gifts and the order page follow the real status.
- [x] G4 and G6 in component tests.

### Task 4: Verification

- [x] All suites, type checks, lint, builds against the baseline; browser pass at 360, 768 and 1440 px, keyboard and lost connection.
