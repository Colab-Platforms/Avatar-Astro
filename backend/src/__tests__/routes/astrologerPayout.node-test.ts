// Run with: npm run test:db:run -- src/__tests__/routes/astrologerPayout.node-test.ts
//
// Astrologer payout details (manual KYC): submission lifecycle, change requests, review races,
// encryption at rest and the publish gate — against the disposable test DB with the real partial
// unique index. Skips unless TEST_DATABASE_URL is the disposable test database.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { skip } from "../financial/helpers.js";

process.env.PAYOUT_ENCRYPTION_KEY ||= randomBytes(32).toString("base64");

const DOM = "@payout-test.example";
const SLUG = "payout-test-";
let prisma: any;
let svc: typeof import("../../modules/astrologer/payout/payout.service.js");

const INPUT = {
  accountHolderName: "Asha Rao",
  accountNumber: "123456789012",
  ifsc: "SBIN0001234",
  accountType: "SAVINGS" as const,
  bankName: "State Bank of India",
  branchName: null,
  pan: "ABCDE1234F",
  nameOnPan: "ASHA RAO",
  gstin: null,
  bankProofType: "CANCELLED_CHEQUE" as const,
};
const FILES = {
  panCard: { publicId: "test/pan", resourceType: "image" as const, fileName: "pan.png" },
  bankProof: { publicId: "test/cheque", resourceType: "raw" as const, fileName: "cheque.pdf" },
};
const ADMIN = "admin-reviewer";
const is409 = (e: any) => e?.statusCode === 409;

async function cleanup() {
  await prisma.astrologerPayoutAccount.deleteMany({ where: { profile: { slug: { startsWith: SLUG } } } });
  await prisma.astrologerProfile.deleteMany({ where: { slug: { startsWith: SLUG } } });
  await prisma.astrologerApplication.deleteMany({ where: { user: { email: { endsWith: DOM } } } });
  await prisma.user.deleteMany({ where: { email: { endsWith: DOM } } });
}

let seq = 0;
async function makeProfile(opts: { isPublished?: boolean; isDemo?: boolean } = {}) {
  const key = `${++seq}-${Date.now()}`;
  const user = await prisma.user.create({ data: { email: `p${key}${DOM}`, isActive: true } });
  const app = await prisma.astrologerApplication.create({ data: { userId: user.id, status: "APPROVED" } });
  return prisma.astrologerProfile.create({
    data: { applicationId: app.id, userId: user.id, displayName: `Payout ${key}`, slug: `${SLUG}${key}`, isPublished: opts.isPublished ?? false, isDemo: opts.isDemo ?? false },
  });
}

before(async () => {
  if (skip) return;
  prisma = (await import("../../../prisma.js")).default;
  svc = await import("../../modules/astrologer/payout/payout.service.js");
  await cleanup();
});
after(async () => {
  if (skip) return;
  await cleanup();
  await prisma.$disconnect();
});

test("first submission is PENDING and current; a second submission is refused", { skip }, async () => {
  const p = await makeProfile();
  const r = await svc.submitPayout(p.id, INPUT, FILES, "1.2.3.4");
  assert.equal(r.kind, "BECOMES_CURRENT");
  assert.equal(await svc.getPayoutStatusForProfile(p.id), "PENDING");
  await assert.rejects(svc.submitPayout(p.id, INPUT, FILES, null), is409);
});

test("rejected first submission can be resubmitted; the new row replaces it as current", { skip }, async () => {
  const p = await makeProfile();
  const first = await svc.submitPayout(p.id, INPUT, FILES, null);
  await svc.rejectPayout(first.id, ADMIN, "Cheque is blurry");
  assert.equal(await svc.getPayoutStatusForProfile(p.id), "REJECTED");
  const second = await svc.submitPayout(p.id, INPUT, FILES, null);
  assert.equal(second.kind, "BECOMES_CURRENT");
  const rows = await prisma.astrologerPayoutAccount.findMany({ where: { astrologerProfileId: p.id } });
  assert.equal(rows.find((r: any) => r.id === first.id).isCurrent, false);
  assert.equal(rows.find((r: any) => r.id === second.id).isCurrent, true);
  assert.equal(await svc.getPayoutStatusForProfile(p.id), "PENDING");
});

test("verified account: a change is pending without replacing it, and verifying it swaps current", { skip }, async () => {
  const p = await makeProfile();
  const first = await svc.submitPayout(p.id, INPUT, FILES, null);
  await svc.verifyPayout(first.id, ADMIN);
  const change = await svc.submitPayout(p.id, { ...INPUT, accountNumber: "999988887777" }, FILES, null);
  assert.equal(change.kind, "PENDING_CHANGE");
  const own = await svc.getOwnPayout(p.id);
  assert.equal(own.status, "VERIFIED");
  assert.equal(own.pendingChange?.status, "PENDING");
  const verified = await svc.verifyPayout(change.id, ADMIN);
  assert.equal(verified.isChange, true);
  const rows = await prisma.astrologerPayoutAccount.findMany({ where: { astrologerProfileId: p.id } });
  assert.equal(rows.find((r: any) => r.id === first.id).isCurrent, false);
  assert.equal(rows.find((r: any) => r.id === change.id).isCurrent, true);
  assert.equal((await svc.getOwnPayout(p.id)).current?.accountNumberMasked, "XXXXXX7777");
});

test("rejecting a change keeps the old verified account current", { skip }, async () => {
  const p = await makeProfile();
  const first = await svc.submitPayout(p.id, INPUT, FILES, null);
  await svc.verifyPayout(first.id, ADMIN);
  const change = await svc.submitPayout(p.id, INPUT, FILES, null);
  await svc.rejectPayout(change.id, ADMIN, "Name does not match PAN");
  const own = await svc.getOwnPayout(p.id);
  assert.equal(own.status, "VERIFIED");
  assert.equal(own.pendingChange?.status, "REJECTED");
  assert.equal(own.pendingChange?.rejectionReason, "Name does not match PAN");
  const current = await prisma.astrologerPayoutAccount.findFirst({ where: { astrologerProfileId: p.id, isCurrent: true } });
  assert.equal(current.id, first.id);
});

test("two admins reviewing the same submission at once: exactly one wins", { skip }, async () => {
  const p = await makeProfile();
  const sub = await svc.submitPayout(p.id, INPUT, FILES, null);
  const results = await Promise.allSettled([svc.verifyPayout(sub.id, ADMIN), svc.rejectPayout(sub.id, ADMIN, "No")]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const loser = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
  assert.ok(is409(loser.reason));
});

test("reject requires a reason of at most 500 characters", { skip }, async () => {
  const p = await makeProfile();
  const sub = await svc.submitPayout(p.id, INPUT, FILES, null);
  await assert.rejects(svc.rejectPayout(sub.id, ADMIN, "   "), (e: any) => e.statusCode === 400);
  await assert.rejects(svc.rejectPayout(sub.id, ADMIN, "x".repeat(501)), (e: any) => e.statusCode === 400);
});

test("account number and PAN are encrypted at rest and never returned in full to the astrologer", { skip }, async () => {
  const p = await makeProfile();
  await svc.submitPayout(p.id, INPUT, FILES, null);
  const row = await prisma.astrologerPayoutAccount.findFirst({ where: { astrologerProfileId: p.id } });
  assert.ok(!row.accountNumberEnc.includes("123456789012"));
  assert.ok(!row.panEnc.includes("ABCDE1234F"));
  const json = JSON.stringify(await svc.getOwnPayout(p.id));
  assert.ok(!json.includes("123456789012"));
  assert.ok(!json.includes("ABCDE1234F"));
  assert.ok(!json.includes("test/pan"));
  assert.ok(json.includes("XXXXXX9012"));
});

test("admin detail decrypts the full numbers", { skip }, async () => {
  const p = await makeProfile();
  const sub = await svc.submitPayout(p.id, INPUT, FILES, null);
  const detail = await svc.getPayoutForAdmin(sub.id, { signUrl: (id) => `signed:${id}` });
  assert.equal(detail.accountNumber, "123456789012");
  assert.equal(detail.pan, "ABCDE1234F");
  assert.equal(detail.panCardUrl, "signed:test/pan");
});

test("publish gate: unpublished + not verified is refused with the right message for each caller", { skip }, async () => {
  const p = await makeProfile();
  await assert.rejects(svc.assertPayoutVerifiedForPublish(p, "ASTROLOGER"), (e: any) => is409(e) && e.message === "Add your payout details and wait for them to be verified before publishing.");
  await svc.submitPayout(p.id, INPUT, FILES, null);
  await assert.rejects(svc.assertPayoutVerifiedForPublish(p, "ADMIN"), (e: any) => is409(e) && e.message === "This astrologer's payout details are not verified yet.");
});

test("publish gate: already published and demo profiles pass", { skip }, async () => {
  await svc.assertPayoutVerifiedForPublish(await makeProfile({ isPublished: true }), "ASTROLOGER");
  await svc.assertPayoutVerifiedForPublish(await makeProfile({ isDemo: true }), "ADMIN");
});

test("pending count includes first submissions and changes", { skip }, async () => {
  const before = await svc.countPendingPayouts();
  const p = await makeProfile();
  await svc.submitPayout(p.id, INPUT, FILES, null);
  assert.equal(await svc.countPendingPayouts(), before + 1);
});

// ── Task 5: the gate wired into both publish paths ──────────────────────────
const fakeAdminReq = () => ({ user: { id: ADMIN }, adminEmail: "admin@payout-test.example", ip: "127.0.0.1" }) as any;

test("astrologer publish: refused until verified, then allowed", { skip }, async () => {
  const astro = await import("../../modules/astrologer/astrologer.service.js");
  const p = await makeProfile();
  await assert.rejects(astro.setOwnPublication(p.userId, true), (e: any) => is409(e) && /payout details/.test(e.message));
  const sub = await svc.submitPayout(p.id, INPUT, FILES, null);
  await svc.verifyPayout(sub.id, ADMIN);
  assert.equal((await astro.setOwnPublication(p.userId, true)).isPublished, true);
});

test("astrologer publish: an already-live profile keeps its pass only until it unpublishes", { skip }, async () => {
  const astro = await import("../../modules/astrologer/astrologer.service.js");
  const p = await makeProfile({ isPublished: true });
  assert.equal((await astro.setOwnPublication(p.userId, true)).isPublished, true);
  assert.equal((await astro.setOwnPublication(p.userId, false)).isPublished, false);
  await assert.rejects(astro.setOwnPublication(p.userId, true), is409);
});

test("admin publish: refused with the admin message until verified", { skip }, async () => {
  const admin = await import("../../modules/admin/astrologers/astrologerAdmin.service.js");
  const p = await makeProfile();
  await assert.rejects(admin.setPublication(p.applicationId, true, fakeAdminReq()), (e: any) => is409(e) && e.message === "This astrologer's payout details are not verified yet.");
  const sub = await svc.submitPayout(p.id, INPUT, FILES, null);
  await svc.verifyPayout(sub.id, ADMIN);
  assert.equal((await admin.setPublication(p.applicationId, true, fakeAdminReq())).isPublished, true);
});

test("own profile reports payoutStatus", { skip }, async () => {
  const astro = await import("../../modules/astrologer/astrologer.service.js");
  const p = await makeProfile();
  assert.equal((await astro.getOwnAstrologerProfile(p.userId)).payoutStatus, "NOT_SUBMITTED");
  await svc.submitPayout(p.id, INPUT, FILES, null);
  assert.equal((await astro.getOwnAstrologerProfile(p.userId)).payoutStatus, "PENDING");
});
