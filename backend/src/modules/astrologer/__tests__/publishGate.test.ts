import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";

// No database: Prisma is replaced by an in-memory stub holding one profile and its current payout
// row, so the publish gate's wiring into BOTH publish paths can be exercised without the test DB.
// Needs --experimental-test-module-mocks (npm run test:astrologer).
process.env.DOTENV_CONFIG_PATH = "__publish_gate_test_no_such_env_file__";
process.env.DATABASE_URL = "postgresql://forbidden:forbidden@127.0.0.1:1/forbidden";

type Profile = { id: string; userId: string; applicationId: string; isPublished: boolean; isDemo: boolean; suspendedAt: Date | null; publishedAt: Date | null };
let profile: Profile;
let payoutStatus: "PENDING" | "VERIFIED" | "REJECTED" | null;
let payoutRows: any[] = [];

const stub = {
  astrologerProfile: {
    findUnique: async () => ({ ...profile }),
    update: async ({ data }: any) => (profile = { ...profile, ...data }),
  },
  astrologerPayoutAccount: {
    findFirst: async () => (payoutStatus ? { status: payoutStatus } : null),
    findMany: async () => payoutRows,
    count: async ({ where }: any) => payoutRows.filter((r) => r.status === where?.status).length,
  },
  astrologerApplication: {
    findUnique: async () => ({ id: "app-1", profile: { ...profile } }),
    groupBy: async () => [{ status: "APPROVED", _count: { _all: 2 } }],
  },
  adminAuditLog: { create: async () => ({}) },
};
mock.module("@root/prisma.js", {
  defaultExport: new Proxy(stub, {
    get: (t: any, prop) => {
      if (prop in t) return t[prop];
      if (prop === "then") return undefined;
      throw new Error(`Unexpected prisma.${String(prop)} in publish gate test`);
    },
  }),
});

const astro = await import("../astrologer.service.js");
const admin = await import("../../admin/astrologers/astrologerAdmin.service.js");
const adminReq = { user: { id: "admin-1" }, adminEmail: "a@example.com", ip: "127.0.0.1" } as any;
const is409 = (msg: string) => (e: any) => e?.statusCode === 409 && e.message === msg;

beforeEach(() => {
  profile = { id: "prof-1", userId: "user-1", applicationId: "app-1", isPublished: false, isDemo: false, suspendedAt: null, publishedAt: null };
  payoutStatus = null;
  payoutRows = [];
});

test("astrologer publish is refused without verified payout details", async () => {
  await assert.rejects(astro.setOwnPublication("user-1", true), is409("Add your payout details and wait for them to be verified before publishing."));
  assert.equal(profile.isPublished, false);
});

test("astrologer publish is refused while payout details are pending", async () => {
  payoutStatus = "PENDING";
  await assert.rejects(astro.setOwnPublication("user-1", true), is409("Add your payout details and wait for them to be verified before publishing."));
});

test("astrologer publish succeeds once payout details are verified", async () => {
  payoutStatus = "VERIFIED";
  assert.equal((await astro.setOwnPublication("user-1", true)).isPublished, true);
});

test("astrologer can always unpublish", async () => {
  profile.isPublished = true;
  assert.equal((await astro.setOwnPublication("user-1", false)).isPublished, false);
});

test("admin publish is refused with the admin message without verified payout details", async () => {
  await assert.rejects(admin.setPublication("app-1", true, adminReq), is409("This astrologer's payout details are not verified yet."));
  assert.equal(profile.isPublished, false);
});

test("admin publish succeeds once verified, and demo profiles are exempt", async () => {
  payoutStatus = "VERIFIED";
  assert.equal((await admin.setPublication("app-1", true, adminReq)).isPublished, true);
  profile = { ...profile, isPublished: false, isDemo: true };
  payoutStatus = null;
  assert.equal((await admin.setPublication("app-1", true, adminReq)).isPublished, true);
});

test("own profile includes payoutStatus", async () => {
  payoutStatus = "REJECTED";
  assert.equal((await astro.getOwnAstrologerProfile("user-1")).payoutStatus, "REJECTED");
});

test("admin application detail reports payout status and the row to review", async () => {
  const t = Date.now();
  payoutRows = [
    { id: "pay-new", status: "PENDING", isCurrent: false, submittedAt: new Date(t), rejectionReason: null },
    { id: "pay-old", status: "VERIFIED", isCurrent: true, submittedAt: new Date(t - 60_000), rejectionReason: null },
  ];
  const detail = await admin.getApplicationDetail("app-1");
  assert.equal(detail.payoutStatus, "VERIFIED");
  assert.equal(detail.payoutAccountId, "pay-new");
});

test("admin application detail with no payout rows", async () => {
  const detail = await admin.getApplicationDetail("app-1");
  assert.equal(detail.payoutStatus, "NOT_SUBMITTED");
  assert.equal(detail.payoutAccountId, null);
});

test("admin overview includes the number of payout submissions awaiting review", async () => {
  payoutRows = [{ status: "PENDING" }, { status: "PENDING" }, { status: "VERIFIED" }];
  const overview = await admin.getOverview();
  assert.equal(overview.pendingPayouts, 2);
  assert.equal(overview.counts.APPROVED, 2);
});
