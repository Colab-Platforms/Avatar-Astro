import { test, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

// No database: Prisma is an in-memory stub holding payout rows, so the service's storage and
// disclosure rules can be checked here. The DB node-test covers transactions and locking.
// Needs --experimental-test-module-mocks (npm run test:astrologer).
process.env.DOTENV_CONFIG_PATH = "__payout_service_test_no_such_env_file__";
process.env.DATABASE_URL = "postgresql://forbidden:forbidden@127.0.0.1:1/forbidden";
const KEY = randomBytes(32).toString("base64");
process.env.PAYOUT_ENCRYPTION_KEY = KEY;

let rows: any[] = [];
const tx = {
  $queryRaw: async () => [],
  astrologerPayoutAccount: {
    findMany: async () => rows,
    updateMany: async () => ({ count: 0 }),
    create: async ({ data }: any) => {
      const row = { id: `row${rows.length + 1}`, status: "PENDING", submittedAt: new Date(), reviewedAt: null, rejectionReason: null, reviewNotes: null, ...data };
      rows.push(row);
      return row;
    },
  },
};
const stub = {
  ...tx,
  $transaction: async (fn: any) => fn(tx),
  astrologerPayoutAccount: {
    ...tx.astrologerPayoutAccount,
    findUnique: async () => ({ ...rows[0], profile: { id: "prof-1", displayName: "A", slug: "a", applicationId: "app-1", userId: "u1" } }),
    findFirst: async () => null,
  },
};
mock.module("@root/prisma.js", {
  defaultExport: new Proxy(stub, {
    get: (t: any, prop) => {
      if (prop in t) return t[prop];
      if (prop === "then") return undefined;
      throw new Error(`Unexpected prisma.${String(prop)} in payout service test`);
    },
  }),
});

const svc = await import("../payout/payout.service.js");

const INPUT = {
  accountHolderName: "Asha Rao",
  accountNumber: "123456789012",
  ifsc: "SBIN0001234",
  accountType: "SAVINGS" as const,
  bankName: "State Bank of India",
  branchName: null,
  pan: "ABCDE1234F",
  nameOnPan: "ASHA RAO",
  gstin: "27ABCDE1234F1Z5",
  bankProofType: "CANCELLED_CHEQUE" as const,
};
const FILES = {
  panCard: { publicId: "test/pan", resourceType: "image" as const, fileName: "pan.png" },
  bankProof: { publicId: "test/cheque", resourceType: "raw" as const, fileName: "cheque.pdf" },
};

beforeEach(() => {
  rows = [];
  process.env.PAYOUT_ENCRYPTION_KEY = KEY;
});

test("GSTIN is stored encrypted — the PAN it contains never lands in a plain column", async () => {
  await svc.submitPayout("prof-1", INPUT, FILES, null);
  const stored = JSON.stringify(rows[0]);
  assert.ok(!stored.includes("ABCDE1234F"), "PAN (alone or inside the GSTIN) must not be stored in plain text");
  assert.equal(rows[0].gstin, undefined);
});

test("astrologer view masks the GSTIN and never contains the full PAN", async () => {
  await svc.submitPayout("prof-1", INPUT, FILES, null);
  const own = await svc.getOwnPayout("prof-1");
  const json = JSON.stringify(own);
  assert.ok(!json.includes("ABCDE1234F"));
  assert.equal(own.current?.gstinMasked, "XXXXXXF1Z5");
});

test("submission without a GSTIN stores and shows none", async () => {
  await svc.submitPayout("prof-1", { ...INPUT, gstin: null }, FILES, null);
  assert.equal(rows[0].gstinEnc, null);
  assert.equal((await svc.getOwnPayout("prof-1")).current?.gstinMasked, null);
});

test("admin detail decrypts the GSTIN", async () => {
  await svc.submitPayout("prof-1", INPUT, FILES, null);
  rows[0].isCurrent = true;
  const detail = await svc.getPayoutForAdmin(rows[0].id, { signUrl: (id) => `signed:${id}` });
  assert.equal(detail.gstin, "27ABCDE1234F1Z5");
  assert.equal(detail.pan, "ABCDE1234F");
});

test("admin detail answers 503 (not a generic 500) when the encryption key is missing", async () => {
  await svc.submitPayout("prof-1", INPUT, FILES, null);
  delete process.env.PAYOUT_ENCRYPTION_KEY;
  await assert.rejects(svc.getPayoutForAdmin(rows[0].id, { signUrl: (id) => id }), (e: any) => e?.statusCode === 503);
});

test("admin detail answers 503 when the key is wrong (values cannot be decrypted)", async () => {
  await svc.submitPayout("prof-1", INPUT, FILES, null);
  process.env.PAYOUT_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  await assert.rejects(svc.getPayoutForAdmin(rows[0].id, { signUrl: (id) => id }), (e: any) => e?.statusCode === 503);
});
