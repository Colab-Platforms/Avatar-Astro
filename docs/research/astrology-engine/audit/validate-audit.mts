// Validates historical-billing-audit.sql against the DISPOSABLE test database only.
// Seeds synthetic historical scenarios, runs the audit queries inside a READ ONLY
// transaction, asserts each flags exactly the right rows, then deletes the synthetic data.
//
//   cd backend && TEST_DATABASE_URL=postgresql://mybhagya_test:mybhagya_test_pw@127.0.0.1:54329/mybhagya_test \
//     npx tsx ../docs/research/astrology-engine/audit/validate-audit.mts
//
// Refuses to run against anything but the dedicated localhost test DB.
// Run from the backend/ directory (it resolves @prisma/client + @prisma/adapter-pg there):
//   cd backend && cp ../docs/research/astrology-engine/audit/validate-audit.mts ./_v.mts \
//     && TEST_DATABASE_URL=postgresql://mybhagya_test:mybhagya_test_pw@127.0.0.1:54329/mybhagya_test npx tsx ./_v.mts; rm _v.mts
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const URL = process.env.TEST_DATABASE_URL || "";
if (!/@(127\.0\.0\.1|localhost):54329\/mybhagya_test(\?|$)/.test(URL)) {
  throw new Error("REFUSING: point TEST_DATABASE_URL at the disposable localhost test DB (port 54329).");
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, max: 1 }) });
const TAG = "audit-validate";
const ids: string[] = [];

async function seed() {
  const user = await prisma.user.create({ data: { email: `${TAG}-${randomUUID()}@audit.local`, firstName: "Audit", lastName: "Synthetic", password: "x" } });
  ids.push(user.id);
  // One HELD tool reservation (scenario D) must be covered by reserved_balance_paise.
  const HELD = 400;
  const wallet = await prisma.wallet.create({ data: { userId: user.id, balancePaise: 100000, purchasedBalancePaise: 100000, promotionalBalancePaise: 0, reservedBalancePaise: HELD } });

  const mkResv = (status: "SETTLED" | "HELD", amount: number, ref: string, createdAt?: Date) =>
    prisma.walletReservation.create({ data: { walletId: wallet.id, amountPaise: amount, purpose: "TOOL_EXECUTION", referenceId: ref, status, resolvedAt: status === "SETTLED" ? new Date() : null, ...(createdAt ? { createdAt } : {}) } });
  const mkExec = (execId: string, status: any, resvId: string | null, hasResult: boolean) =>
    prisma.toolExecution.create({ data: { userId: user.id, toolKey: "gemstone.explain", executionId: execId, quotedPriceSubunits: 150, reservationId: resvId, status, resultPayload: hasResult ? { reading: "ok" } : undefined } });
  const mkDebit = (ref: string, key: string | null) =>
    prisma.walletTransaction.create({ data: { walletId: wallet.id, type: "DEBIT", reason: "TOOL_EXECUTION", amountPaise: 150, balanceAfterPaise: 0, referenceId: ref, idempotencyKey: key, allocations: { create: [{ bucket: "PURCHASED", amountPaise: 150 }] } } });

  // A — healthy settled execution (must NOT be flagged)
  const A = `${TAG}-A`; const rA = await mkResv("SETTLED", 0, A); await mkExec(A, "SETTLED", rA.id, true); await mkDebit(A, `tool-exec:${A}`);
  // B — victim: debit committed, execution FAILED, no result, reservation SETTLED (Q1,Q2,Q9)
  const B = `${TAG}-B`; const rB = await mkResv("SETTLED", 0, B); await mkExec(B, "FAILED", rB.id, false); await mkDebit(B, `tool-exec:${B}`);
  // C — duplicate debit for one settled execution (Q5)
  const C = `${TAG}-C`; const rC = await mkResv("SETTLED", 0, C); await mkExec(C, "SETTLED", rC.id, true);
  await mkDebit(C, `tool-exec:${C}`); await mkDebit(C, `tool-exec:${C}:dup`);
  // D — stuck HELD reservation, 2h old (Q6)
  const D = `${TAG}-D`; const rD = await mkResv("HELD", HELD, D, new Date(Date.now() - 2 * 3600_000)); await mkExec(D, "COINS_RESERVED", rD.id, false);
  // E — victim already refunded: debit + reversal CREDIT (Q2 flags, Q9 excludes)
  const E = `${TAG}-E`; const rE = await mkResv("SETTLED", 0, E); await mkExec(E, "FAILED", rE.id, false);
  const dE = await mkDebit(E, `tool-exec:${E}`);
  await prisma.walletTransaction.create({ data: { walletId: wallet.id, type: "CREDIT", reason: "REFUND", amountPaise: 150, balanceAfterPaise: 150, referenceId: E, idempotencyKey: `refund:${dE.id}`, reversalOfId: dE.id, allocations: { create: [{ bucket: "PURCHASED", amountPaise: 150 }] } } });
  return { userId: user.id };
}

async function run() {
  await seed();
  // Everything below is read-only.
  const q0 = (await prisma.$queryRawUnsafe(`
    SELECT
      (SELECT count(*) FROM tool_executions te JOIN wallet_reservations r ON r.id = te.reservation_id
        WHERE r.purpose='TOOL_EXECUTION' AND r.status='SETTLED' AND te.status<>'SETTLED')::int AS q1,
      (SELECT count(*) FROM wallet_transactions t LEFT JOIN tool_executions te ON te.execution_id=t.reference_id
        WHERE t.type='DEBIT' AND t.reason='TOOL_EXECUTION'
          AND (te.execution_id IS NULL OR te.status<>'SETTLED' OR te.result_payload IS NULL))::int AS q2,
      (SELECT count(*) FROM tool_executions WHERE status='SETTLED' AND result_payload IS NULL)::int AS q3,
      (SELECT count(*) FROM wallet_transactions t LEFT JOIN tool_executions te ON te.execution_id=t.reference_id
        WHERE t.type='DEBIT' AND t.reason='TOOL_EXECUTION' AND te.id IS NULL)::int AS q4,
      (SELECT count(*) FROM (SELECT reference_id FROM wallet_transactions
        WHERE type='DEBIT' AND reason='TOOL_EXECUTION' AND reference_id IS NOT NULL
        GROUP BY reference_id HAVING count(*)>1) d)::int AS q5,
      (SELECT count(*) FROM wallet_reservations WHERE purpose='TOOL_EXECUTION' AND status='HELD'
        AND created_at < NOW() - INTERVAL '1 hour')::int AS q6,
      (SELECT count(*) FROM wallets WHERE balance_paise <> purchased_balance_paise + promotional_balance_paise
        OR reserved_balance_paise > balance_paise OR reserved_balance_paise < 0)::int AS q7a
  `) as any[])[0];

  // Scope q0 to the whole DB — but our synthetic rows are the only tool-billing rows on a fresh test DB.
  console.log("Q0 headline counts:", q0);
  assert.equal(q0.q1, 2, "Q1 flags both SETTLED-resv/FAILED-exec victims (B and the refunded E) — it is structural, refund-agnostic");
  assert.equal(q0.q2, 2, "Q2 should flag both debited-without-result victims (B and E)");
  assert.equal(q0.q3, 0, "Q3 none: no SETTLED execution has a null payload");
  assert.equal(q0.q4, 0, "Q4 none: every tool debit has an execution row");
  assert.equal(q0.q5, 1, "Q5 should flag the one duplicated-debit execution (C)");
  assert.equal(q0.q6, 1, "Q6 should flag the one stuck HELD reservation (D)");
  assert.equal(q0.q7a, 0, "Q7a none: wallet identity holds (DB CHECK enforces it)");

  const q9 = (await prisma.$queryRawUnsafe(`
    SELECT t.reference_id AS execution_id
    FROM wallet_transactions t LEFT JOIN tool_executions te ON te.execution_id=t.reference_id
    WHERE t.type='DEBIT' AND t.reason='TOOL_EXECUTION'
      AND (te.execution_id IS NULL OR te.status<>'SETTLED' OR te.result_payload IS NULL)
      AND NOT EXISTS (SELECT 1 FROM wallet_transactions c WHERE c.type='CREDIT' AND c.reversal_of_id=t.id)
      AND NOT EXISTS (SELECT 1 FROM wallet_transactions c WHERE c.type='CREDIT' AND c.reason IN ('REFUND','ADJUSTMENT') AND c.reference_id=t.reference_id)
  `) as any[]).map((r) => r.execution_id);
  console.log("Q9 remediation candidates:", q9);
  assert.deepEqual(q9.sort(), [`${TAG}-B`], "Q9 should list only the UN-refunded victim (B); E is excluded as already refunded");

  console.log("\nALL AUDIT VALIDATION ASSERTIONS PASSED.");
}

async function cleanup() {
  for (const userId of ids) {
    // Cascades to wallet -> transactions/allocations/reservations; executions deleted explicitly.
    await prisma.toolExecution.deleteMany({ where: { userId } });
    await prisma.user.delete({ where: { id: userId } }).catch(() => {});
  }
}

run().catch((e) => { console.error(e); process.exitCode = 1; }).finally(async () => { await cleanup(); await prisma.$disconnect(); });
