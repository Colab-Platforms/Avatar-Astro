import { test } from "node:test";
import assert from "node:assert/strict";
import { derivePayoutState, planSubmission, canPublish, type PayoutRowLite } from "../payout/payout.state.js";

let n = 0;
const row = (status: PayoutRowLite["status"], isCurrent: boolean, minutesAgo: number, rejectionReason: string | null = null): PayoutRowLite => ({
  id: `r${++n}`,
  status,
  isCurrent,
  submittedAt: new Date(Date.now() - minutesAgo * 60_000),
  rejectionReason,
});
const is409 = (e: any) => e.statusCode === 409;

test("no rows: NOT_SUBMITTED, first submission becomes current", () => {
  const s = derivePayoutState([]);
  assert.equal(s.status, "NOT_SUBMITTED");
  assert.equal(s.current, null);
  assert.equal(s.pendingChange, null);
  assert.equal(planSubmission(s), "BECOMES_CURRENT");
});

test("current PENDING: status PENDING and resubmitting is refused", () => {
  const s = derivePayoutState([row("PENDING", true, 1)]);
  assert.equal(s.status, "PENDING");
  assert.throws(() => planSubmission(s), is409);
});

test("current REJECTED: resubmission becomes current", () => {
  const s = derivePayoutState([row("REJECTED", true, 5, "blurry cheque")]);
  assert.equal(s.status, "REJECTED");
  assert.equal(s.current?.rejectionReason, "blurry cheque");
  assert.equal(planSubmission(s), "BECOMES_CURRENT");
});

test("current VERIFIED, no change: a new submission is a pending change", () => {
  const s = derivePayoutState([row("VERIFIED", true, 60)]);
  assert.equal(s.status, "VERIFIED");
  assert.equal(s.pendingChange, null);
  assert.equal(planSubmission(s), "PENDING_CHANGE");
});

test("VERIFIED with a newer pending change: still VERIFIED, another change refused", () => {
  const s = derivePayoutState([row("VERIFIED", true, 60), row("PENDING", false, 1)]);
  assert.equal(s.status, "VERIFIED");
  assert.equal(s.pendingChange?.status, "PENDING");
  assert.throws(() => planSubmission(s), is409);
});

test("VERIFIED with a newer rejected change: still VERIFIED, can submit another change", () => {
  const s = derivePayoutState([row("VERIFIED", true, 60), row("REJECTED", false, 1, "name mismatch")]);
  assert.equal(s.status, "VERIFIED");
  assert.equal(s.pendingChange?.status, "REJECTED");
  assert.equal(s.pendingChange?.rejectionReason, "name mismatch");
  assert.equal(planSubmission(s), "PENDING_CHANGE");
});

test("older history rows are not reported as a pending change", () => {
  const s = derivePayoutState([row("VERIFIED", false, 120), row("REJECTED", false, 100), row("VERIFIED", true, 60)]);
  assert.equal(s.status, "VERIFIED");
  assert.equal(s.pendingChange, null);
});

test("canPublish: already published keeps its one-time pass", () => {
  assert.equal(canPublish({ isPublished: true, isDemo: false }, "NOT_SUBMITTED"), true);
});

test("canPublish: demo profiles are exempt", () => {
  assert.equal(canPublish({ isPublished: false, isDemo: true }, "NOT_SUBMITTED"), true);
});

test("canPublish: unpublished needs VERIFIED", () => {
  assert.equal(canPublish({ isPublished: false, isDemo: false }, "PENDING"), false);
  assert.equal(canPublish({ isPublished: false, isDemo: false }, "REJECTED"), false);
  assert.equal(canPublish({ isPublished: false, isDemo: false }, "VERIFIED"), true);
});
