# Historical Premium-Tool Billing Audit & Remediation Proposal

**Status:** design + validation only. Nothing here has been run against production, and no
remediation has been executed. Requires explicit approval before any production use.

Scope: premium **tool** billing (`reason='TOOL_EXECUTION'` ledger rows, `purpose='TOOL_EXECUTION'`
reservations, `tool_executions`). Chat per-minute billing (`CHAT_CONSUMPTION` / `CHAT_LOOKAHEAD`) and
Razorpay recharges/refunds are out of scope.

## 1. What we are looking for and why

Before commit `ea57726` ("fix the transaction wallet issue"), `settleToolExecution` committed the
wallet debit and *then* wrote the `ToolExecution` result/status in a **separate** step. If that second
write failed (the observed trigger was a non-UTF-8 result payload rejected by Postgres, `P2039`/`22P05`),
the debit stayed committed while the execution never reached `SETTLED` and stored no result. Outcome:
coins gone, no durable paid result, reservation `SETTLED`, execution `FAILED`/`COINS_RESERVED`.

The fix settles the wallet and persists the execution result+status inside **one**
`prisma.$transaction` (shared tx client, `FOR UPDATE` row lock), so new rows cannot reach these states.
The audit finds rows written **before** the fix.

## 2. Audit (read-only)

- Queries: [`historical-billing-audit.sql`](./historical-billing-audit.sql) — nine read-only `SELECT`
  blocks (Q0 headline counts, Q1–Q9 detail). Run inside `BEGIN; SET TRANSACTION READ ONLY; … ROLLBACK;`.
- Privilege required: `SELECT` on the public schema only (a dedicated `billing_audit` login role is
  described in the SQL header). **No** access to production balances is needed for Q1–Q6; Q7/Q9 read
  wallet columns — run those only with explicit approval.
- Validation: [`validate-audit.mts`](./validate-audit.mts) seeds synthetic historical scenarios into the
  **disposable** test DB (port 54329 only; it refuses any other target), runs the queries, asserts each
  flags exactly the right rows, then deletes the synthetic rows. Result on 2026-12-12:
  `Q0 = { q1:2, q2:2, q3:0, q4:0, q5:1, q6:1, q7a:0 }`, `Q9 = [B]` → **ALL ASSERTIONS PASSED**.

| Query | Finds | Expected healthy value |
|---|---|---|
| Q1 | `SETTLED` reservation on a non-`SETTLED` execution (core victim signature) | 0 |
| Q2 | `TOOL_EXECUTION` debit with no successfully settled result (money-centric superset of Q1) | 0 |
| Q3 | `SETTLED` execution with null `result_payload` | 0 |
| Q4 | `TOOL_EXECUTION` debit with no execution row at all | 0 |
| Q5 | >1 debit for one `execution_id` (double charge) | 0 |
| Q6 | `TOOL_EXECUTION` reservation stuck `HELD` > 1h | 0 |
| Q7 | Wallet/ledger invariant breaks (identity, reserved≤balance, reserved=Σheld, amount=Σallocations) | 0 |
| Q8 | Refunds/reversals (context) + duplicate reversals of one debit | — / 0 |
| Q9 | Q2 victims **not** already refunded/adjusted → remediation candidates | 0 |

False-positive guards are built into every query: free executions (no row), rule-based/provider-failed
releases (no debit), report reuse/replay (no new debit, stays `SETTLED`), post-fix legacy-debit recovery
(new reservation, ends `SETTLED` with result), chat billing (different purpose/reason), and in-flight
reservations (freshness window).

### Performance & safe execution

Every query is an index scan / hash join on PK/unique or indexed columns (`execution_id`,
`reservation_id`, `reference_id`, `(wallet_id,status)`); sub-second on a few-hundred-thousand-row ledger.
Prepend `EXPLAIN` on the real dataset first. Run against a **read replica** if one exists; otherwise a
read-only transaction on the primary at a low-traffic time. Never against production without approval.

## 3. Remediation proposal (NOT executed — approval required)

If Q9 returns candidates, reconcile them with a **dry-run-first, idempotent, transactional, admin-gated**
script. Design only; no code is shipped for this yet.

1. **Identify.** Input = Q9 output (un-refunded `TOOL_EXECUTION` debits whose execution never produced a
   stored result). Each candidate = one `wallet_transactions` DEBIT row id + its `execution_id`.
2. **Recover the original allocation.** Read the victim DEBIT's `wallet_ledger_allocations` rows; refund
   the **exact same** promotional/purchased split (reuse `refundTransaction(originalTransactionId)` in
   `wallet.service.ts`, which already mirrors the original bucket split and never re-runs promotional-first).
3. **Correct bucket restoration.** Because step 2 reuses the existing refund path, promotional coins are
   credited back as promotional and purchased as purchased — matching how they were spent.
4. **Detect existing refunds.** Skip any candidate where a CREDIT with `reversal_of_id = victim.id` or a
   `REFUND`/`ADJUSTMENT` CREDIT on the same `reference_id` already exists (this is exactly Q9's filter, re-
   checked inside the settlement transaction to close any gap between audit and run).
5. **Prevent duplicate refunds.** `refundTransaction` is idempotent on `refund:<originalTransactionId>` —
   a second run is a safe no-op. The run also records processed ids in a batch log.
6. **Ledger trail.** Every correction is a normal `REFUND` CREDIT row (append-only ledger) with
   `reversalOfId` set; no balances are written directly. A batch/audit record stores operator, timestamp,
   candidate set, dry-run vs apply, and per-row outcome.
7. **Dry-run mode (default).** Prints the candidate set and the refunds it *would* post, with totals per
   wallet and per bucket, and writes nothing. `--apply` is required to post, and only after an admin
   reviews the dry-run output.
8. **Transaction safety.** Each refund posts in its own `prisma.$transaction` with the same wallet
   `FOR UPDATE` lock the live code uses; one failed row never half-applies and never blocks the rest.
9. **Administrator approval + audit trail.** Gated behind a SUPERADMIN action; the dry-run report is the
   approval artifact; the batch log is the permanent record.

**Not in scope / explicitly not done:** no automatic refunds, no production execution, no schema change,
no change to pricing / coin-allocation / auth rules.
