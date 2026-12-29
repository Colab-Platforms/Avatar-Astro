# Phase 6: admin orders and gift fulfilment

> Task-by-task plan. Steps use checkboxes. Spec: `../ARCHITECTURE.md` ("Gift details and the parcel", "Refunds"), brief Phase 6.

**Goal:** the team can see every order, check the customer's details, prepare and send the parcel, and settle payment questions,
without ever being able to change what was bought or paid.

**Architecture:** one service for reading (`orders.admin.service.ts`), one for changing a parcel (`fulfilment.service.ts`), pure
rules in `fulfilment.rules.ts`. Every parcel change takes the order lock (shared with refunds and the customer's form), needs the
revision the admin was looking at, and writes its audit row in the same transaction. Two list pages share one list API and one
order page.

## Decisions used

- Steps: details confirmed → **checked** → **preparing** → **ready** → **sent** → **delivered**; also problem and returned.
- Preparing starts only from checked details. Ready needs every gift counted as prepared; Kundalis up to the confirmed number.
- Asking the customer again, before or after preparation starts, opens their form. Personalised gifts then count as not prepared.
- Sending is refused while a refund is pending, or a partial refund or dispute is not settled by a person.
- A flag is closed with a note. It returns only if something new happens. Closing never moves money.
- There is no "mark as paid". "Check with Razorpay" asks the provider and records its answer.
- Lists hold no address or birth details. Opening an order and exporting are audited by id only.

## Review focus

1. The customer changes details while the admin is checking them (Task 2).
2. A refund completes between "ready" and "sent" (Task 2).
3. An operator presses twice, or two operators work on one order (Task 2).
4. A tracking link or a customer's name carries a script or a spreadsheet formula (Tasks 2 and 3).
5. A flag is closed and the same payment is reported again (Task 1).

### Task 1: Migration `20261230100000_gift_fulfilment` and flags

- [x] Shipment columns, `prepared_count`, `subscription_order_notes`, `review_closed`. Flags as a pure list; close with a note.

### Task 2: Parcel changes

- [x] Failing DB tests: A1, A3, stale revision, refund hold, reopen (G5 admin half), access, one audit row per change, none on failure.
- [x] `fulfilment.rules.ts`, `fulfilment.service.ts`, routes.

### Task 3: List, detail, export

- [x] Failing tests: A2, A4, search, filters, paging, exact keys, view audited once.
- [x] `orders.admin.service.ts`, routes. The customer sees courier and tracking once the parcel is sent.

### Task 4: Screens

- [x] Subscription Orders, Gift Fulfilment, order page, work sheet for printing, nav items.

### Task 5: Verification

- [x] All suites, type checks, lint, builds against the baseline; browser pass at 360, 768 and 1440 px, keyboard, print.
