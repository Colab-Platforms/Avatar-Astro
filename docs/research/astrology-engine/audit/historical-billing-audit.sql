-- =============================================================================
-- Historical Premium-Tool Billing Integrity Audit  (READ-ONLY)
-- =============================================================================
-- Purpose
--   Find billing inconsistencies that the PRE-ea57726 ("fix the transaction
--   wallet issue") settlement implementation could have produced: a wallet DEBIT
--   that committed while the matching ToolExecution result write failed in a
--   separate step, leaving coins gone but no durable paid result. The fixed code
--   (toolBilling.service.ts: settleToolExecution) now settles the wallet and
--   persists the execution result/status in ONE prisma.$transaction, so new rows
--   cannot land in these states — this audit is for rows written before the fix.
--
-- Safety
--   Every statement is a SELECT. Run the whole file inside a read-only
--   transaction so nothing can mutate even by accident:
--
--       BEGIN;
--       SET TRANSACTION READ ONLY;
--       \i historical-billing-audit.sql
--       ROLLBACK;
--
--   Required DB privilege: CONNECT + SELECT on the public schema only. A dedicated
--   read-only role is recommended:
--       CREATE ROLE billing_audit LOGIN PASSWORD '***';
--       GRANT CONNECT ON DATABASE <db> TO billing_audit;
--       GRANT USAGE ON SCHEMA public TO billing_audit;
--       GRANT SELECT ON ALL TABLES IN SCHEMA public TO billing_audit;
--
-- Scope of "tool billing" rows (do NOT widen without re-checking false positives)
--   DEBIT ledger row:   wallet_transactions WHERE type='DEBIT' AND reason='TOOL_EXECUTION'
--                       reference_id   = ToolExecution.executionId
--                       idempotency_key= 'tool-exec:' || ToolExecution.executionId
--   Reservation:        wallet_reservations WHERE purpose='TOOL_EXECUTION'
--                       reference_id   = ToolExecution.executionId
--                       (tool_executions.reservation_id = wallet_reservations.id, 1:1 unique)
--   Execution:          tool_executions, execution_id = executionId
--
-- Legitimate states that are NOT anomalies (built into every query below):
--   * Free executions  — a tool with no active ToolPrice never creates a
--     ToolExecution row or a reservation at all (reserveToolExecution returns
--     {skip:true}); they can never appear here.
--   * Rule-based / provider-failed fallback — releaseToolExecution() sets the
--     execution to RELEASED/FAILED and the reservation to RELEASED with NO debit.
--     Excluded because there is no TOOL_EXECUTION debit.
--   * Report reuse / replay — a settled execution replayed produces no new debit;
--     status stays SETTLED with result_payload present. Excluded.
--   * Legacy-debit recovery (post-fix) — a retry reserves a NEW reservation and
--     reuses the same ledger idempotency key; after it settles, execution=SETTLED
--     and result_payload is non-null. Excluded by the status/result guards.
--   * CHAT billing — purpose='CHAT_LOOKAHEAD' / reason='CHAT_CONSUMPTION'. Always
--     excluded; this audit is premium-tool only.
--   * Reservations still in flight — a short freshness window (NOW() - interval)
--     avoids flagging reservations that are legitimately mid-request right now.
--
-- Performance
--   All joins are on PK/unique columns (execution_id, reservation_id) or indexed
--   columns (reference_id has @@index; wallet_id,status indexed). On a few-hundred-
--   thousand-row ledger every query is an index scan / hash join well under a
--   second. Prepend EXPLAIN to confirm on the real dataset before a large run.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Q0. Headline counts — one row, a quick "is anything wrong at all" summary.
--     Expected on a healthy post-fix database: every count = 0.
-- -----------------------------------------------------------------------------
SELECT
  (SELECT count(*) FROM tool_executions te
     JOIN wallet_reservations r ON r.id = te.reservation_id
    WHERE r.purpose='TOOL_EXECUTION' AND r.status='SETTLED' AND te.status <> 'SETTLED'
  )                                                                       AS q1_settled_resv_unsettled_exec,
  (SELECT count(*) FROM wallet_transactions t
     LEFT JOIN tool_executions te ON te.execution_id = t.reference_id
    WHERE t.type='DEBIT' AND t.reason='TOOL_EXECUTION'
      AND (te.execution_id IS NULL OR te.status <> 'SETTLED' OR te.result_payload IS NULL)
  )                                                                       AS q2_debit_without_settled_result,
  (SELECT count(*) FROM tool_executions WHERE status='SETTLED' AND result_payload IS NULL
  )                                                                       AS q3_settled_missing_payload,
  (SELECT count(*) FROM wallet_transactions t
     LEFT JOIN tool_executions te ON te.execution_id = t.reference_id
    WHERE t.type='DEBIT' AND t.reason='TOOL_EXECUTION' AND te.id IS NULL
  )                                                                       AS q4_debit_without_execution,
  (SELECT count(*) FROM (
     SELECT reference_id FROM wallet_transactions
      WHERE type='DEBIT' AND reason='TOOL_EXECUTION' AND reference_id IS NOT NULL
      GROUP BY reference_id HAVING count(*) > 1) d
  )                                                                       AS q5_duplicate_debits,
  (SELECT count(*) FROM wallet_reservations
    WHERE purpose='TOOL_EXECUTION' AND status='HELD'
      AND created_at < NOW() - INTERVAL '1 hour'
  )                                                                       AS q6_stuck_held_reservations,
  (SELECT count(*) FROM wallets
    WHERE balance_paise <> purchased_balance_paise + promotional_balance_paise
       OR reserved_balance_paise > balance_paise
       OR reserved_balance_paise < 0
  )                                                                       AS q7a_wallet_identity_broken,
  (SELECT count(*) FROM wallet_transactions t
     LEFT JOIN (SELECT reversal_of_id FROM wallet_transactions
                 WHERE reversal_of_id IS NOT NULL GROUP BY reversal_of_id HAVING count(*)>1) dup
            ON dup.reversal_of_id = t.reversal_of_id
    WHERE dup.reversal_of_id IS NOT NULL
  )                                                                       AS q8_duplicate_refunds;


-- -----------------------------------------------------------------------------
-- Q1. SETTLED reservation on a non-SETTLED execution.  ← the core victim signature
--     Money was consumed (reservation SETTLED, coins left the wallet) but the
--     execution never reached SETTLED, so no durable paid result was stored.
--     This is exactly the pre-fix "debit committed, result write failed" fault.
-- -----------------------------------------------------------------------------
SELECT te.execution_id, te.user_id, te.tool_key,
       te.status                         AS exec_status,
       r.status                          AS reservation_status,
       (te.result_payload IS NOT NULL)   AS has_result,
       te.quoted_price_subunits          AS quoted_paise,
       r.resolved_at, te.created_at
FROM tool_executions te
JOIN wallet_reservations r ON r.id = te.reservation_id
WHERE r.purpose = 'TOOL_EXECUTION'
  AND r.status = 'SETTLED'
  AND te.status <> 'SETTLED'
ORDER BY te.created_at;


-- -----------------------------------------------------------------------------
-- Q2. Permanently deducted coins with no successfully settled result.
--     Money-centric view: every TOOL_EXECUTION debit whose execution is missing,
--     not SETTLED, or SETTLED-but-payload-null. Superset of Q1; the authoritative
--     "who actually lost coins" list used by the remediation candidate view (Q9).
-- -----------------------------------------------------------------------------
SELECT t.id                     AS txn_id,
       t.wallet_id,
       t.reference_id           AS execution_id,
       t.amount_paise,
       t.created_at             AS debited_at,
       te.status                AS exec_status,
       (te.result_payload IS NOT NULL) AS has_result
FROM wallet_transactions t
LEFT JOIN tool_executions te ON te.execution_id = t.reference_id
WHERE t.type = 'DEBIT' AND t.reason = 'TOOL_EXECUTION'
  AND (te.execution_id IS NULL OR te.status <> 'SETTLED' OR te.result_payload IS NULL)
ORDER BY t.created_at;


-- -----------------------------------------------------------------------------
-- Q3. SETTLED executions missing their durable report payload.
--     Should be structurally impossible post-fix (status+payload written in one
--     UPDATE). A hit means a row was marked SETTLED without a stored result.
-- -----------------------------------------------------------------------------
SELECT execution_id, user_id, tool_key, reservation_id, created_at, updated_at
FROM tool_executions
WHERE status = 'SETTLED' AND result_payload IS NULL
ORDER BY created_at;


-- -----------------------------------------------------------------------------
-- Q4. Debit ledger entries with no corresponding execution row at all.
--     A TOOL_EXECUTION charge whose reference_id matches no tool_executions row.
-- -----------------------------------------------------------------------------
SELECT t.id AS txn_id, t.wallet_id, t.reference_id AS execution_id,
       t.amount_paise, t.idempotency_key, t.created_at
FROM wallet_transactions t
LEFT JOIN tool_executions te ON te.execution_id = t.reference_id
WHERE t.type = 'DEBIT' AND t.reason = 'TOOL_EXECUTION'
  AND te.id IS NULL
ORDER BY t.created_at;


-- -----------------------------------------------------------------------------
-- Q5. Duplicate debits for one execution (double charge).
--     The `tool-exec:<id>` idempotency key should make this impossible; included
--     as a backstop. Each extra row beyond the first is an over-charge.
-- -----------------------------------------------------------------------------
SELECT reference_id AS execution_id,
       count(*)        AS debit_count,
       sum(amount_paise) AS total_debited_paise,
       min(created_at) AS first_debit,
       max(created_at) AS last_debit
FROM wallet_transactions
WHERE type = 'DEBIT' AND reason = 'TOOL_EXECUTION' AND reference_id IS NOT NULL
GROUP BY reference_id
HAVING count(*) > 1
ORDER BY debit_count DESC;


-- -----------------------------------------------------------------------------
-- Q6. Stuck HELD tool reservations (unreleased / effectively expired).
--     A one-shot tool reservation resolves in seconds; one HELD for over an hour
--     is leaked and is sterilising spendable balance. Widen the interval to tune.
-- -----------------------------------------------------------------------------
SELECT r.id AS reservation_id, r.wallet_id, r.reference_id AS execution_id,
       r.amount_paise, r.created_at, te.status AS exec_status
FROM wallet_reservations r
LEFT JOIN tool_executions te ON te.reservation_id = r.id
WHERE r.purpose = 'TOOL_EXECUTION'
  AND r.status = 'HELD'
  AND r.created_at < NOW() - INTERVAL '1 hour'
ORDER BY r.created_at;


-- -----------------------------------------------------------------------------
-- Q7. Wallet / ledger accounting invariants (DB-level truth checks).
--   7a — wallet identity: balance = purchased + promotional; 0 <= reserved <= balance
--   7b — reserved matches the sum of live HELD reservations
--   7c — each transaction amount equals the sum of its bucket allocations
-- -----------------------------------------------------------------------------
-- 7a
SELECT id AS wallet_id, user_id, balance_paise,
       purchased_balance_paise, promotional_balance_paise, reserved_balance_paise
FROM wallets
WHERE balance_paise <> purchased_balance_paise + promotional_balance_paise
   OR reserved_balance_paise > balance_paise
   OR reserved_balance_paise < 0;

-- 7b
SELECT w.id AS wallet_id, w.reserved_balance_paise, COALESCE(h.held, 0) AS sum_held_reservations
FROM wallets w
LEFT JOIN (
  SELECT wallet_id, sum(amount_paise) AS held
  FROM wallet_reservations WHERE status = 'HELD' GROUP BY wallet_id
) h ON h.wallet_id = w.id
WHERE w.reserved_balance_paise <> COALESCE(h.held, 0);

-- 7c
SELECT t.id AS txn_id, t.type, t.reason, t.amount_paise, COALESCE(a.alloc_sum, 0) AS alloc_sum
FROM wallet_transactions t
LEFT JOIN (
  SELECT transaction_id, sum(amount_paise) AS alloc_sum
  FROM wallet_ledger_allocations GROUP BY transaction_id
) a ON a.transaction_id = t.id
WHERE t.amount_paise <> COALESCE(a.alloc_sum, 0);


-- -----------------------------------------------------------------------------
-- Q8. Historical refunds / reversals (context + duplicate-refund detection).
--   8a — every refund/reversal row (so remediation can see what was already paid back)
--   8b — more than one reversal of the same original debit (double refund)
-- -----------------------------------------------------------------------------
-- 8a
SELECT t.id AS txn_id, t.wallet_id, t.type, t.reason, t.amount_paise,
       t.reversal_of_id, t.reference_id, t.idempotency_key, t.created_at
FROM wallet_transactions t
WHERE t.reason = 'REFUND' OR t.reversal_of_id IS NOT NULL
ORDER BY t.created_at DESC;

-- 8b
SELECT reversal_of_id, count(*) AS reversal_count, sum(amount_paise) AS total_refunded_paise
FROM wallet_transactions
WHERE reversal_of_id IS NOT NULL
GROUP BY reversal_of_id
HAVING count(*) > 1;


-- -----------------------------------------------------------------------------
-- Q9. Remediation candidate list — Q2 victims NOT already compensated.
--     A victim debit t is already made good if a CREDIT reverses it
--     (reversal_of_id = t.id) OR an ADJUSTMENT credit references the same
--     execution id. These are the only rows a reconciliation run would touch.
--     (Still READ-ONLY: this only SELECTs the candidates — it changes nothing.)
-- -----------------------------------------------------------------------------
SELECT t.id AS txn_id, t.wallet_id, t.reference_id AS execution_id,
       t.amount_paise, t.created_at AS debited_at,
       te.status AS exec_status
FROM wallet_transactions t
LEFT JOIN tool_executions te ON te.execution_id = t.reference_id
WHERE t.type = 'DEBIT' AND t.reason = 'TOOL_EXECUTION'
  AND (te.execution_id IS NULL OR te.status <> 'SETTLED' OR te.result_payload IS NULL)
  AND NOT EXISTS (
        SELECT 1 FROM wallet_transactions c
         WHERE c.type = 'CREDIT' AND c.reversal_of_id = t.id)
  AND NOT EXISTS (
        SELECT 1 FROM wallet_transactions c
         WHERE c.type = 'CREDIT' AND c.reason IN ('REFUND','ADJUSTMENT')
           AND c.reference_id = t.reference_id)
ORDER BY t.created_at;
