// DB-backed integration proof of the Palmistry AI-narrative endpoints through the REAL server (src/index.ts),
// a real local test database and real JWT auth. SKIPS without a local TEST_DATABASE_URL.
//   npm run test:db:run -- src/modules/palmistry/__tests__/aiNarrativeApi.node-test.ts
//
// The LLM provider is never really called: a dev-preview-gated request header `x-palm-narrative-stub` makes the
// route return a canned valid narrative, so the reserve→settle→debit money path is exercised deterministically.
// A request WITHOUT the stub (fake OPENROUTER_API_KEY) exercises the provider-failure → release (no charge) path.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import path from "node:path";
import jwt from "jsonwebtoken";

const TEST_DB = process.env.TEST_DATABASE_URL || "";
const isLocal = /@(127\.0\.0\.1|localhost)(:|\/)/.test(TEST_DB);
const skip = !isLocal ? "set TEST_DATABASE_URL to a disposable localhost Postgres to run" : false;

const SECRET = "palm-narr-test-only-secret-0123456789abcdef";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BACKEND = path.resolve(HERE, "../../../..");
const EMAIL = "palm-narr@palm-narr-test.example";
const TOOL_KEY = "palm.narrative";

let child: ChildProcess | undefined;
let base = "";
let token = "";
let userId = "";
let log = "";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise<number>((res) => { const s = createServer().listen(0, () => { const p = (s.address() as any).port; s.close(() => res(p)); }); });

async function prismaClient() {
  process.env.DATABASE_URL = TEST_DB;
  return (await import("../../../../prisma.js")).default as any;
}

async function call(method: string, p: string, tok?: string, body?: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(base + p, {
    method,
    headers: { "Content-Type": "application/json", ...(tok ? { Authorization: `Bearer ${tok}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data: any = null; const text = await res.text();
  try { data = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, data };
}

const slopingPath = [{ u: 0.88, v: 0.06 }, { u: 0.6, v: 0.34 }, { u: 0.4, v: 0.62 }, { u: 0.2, v: 0.92 }];
const validObservation = { schemaVersion: "palm-obs@1.0.0", handedness: "Right", mountsSupported: false,
  lines: { head: { status: "DETECTED", provenance: "USER_TRACED", path: slopingPath } } };

const price = (tok?: string) => call("GET", "/api/palm-reading/ai-narrative/price", tok);
const narrative = (tok: string | undefined, opts: { idem?: string; stub?: boolean; observation?: unknown } = {}) =>
  call("POST", "/api/palm-reading/ai-narrative", tok,
    { observation: opts.observation ?? validObservation },
    { ...(opts.idem ? { "Idempotency-Key": opts.idem } : {}), ...(opts.stub ? { "x-palm-narrative-stub": "1" } : {}) });

async function setFeature(enabled: boolean) {
  const prisma = await prismaClient();
  await prisma.platformSetting.upsert({ where: { key: "feature.palm-reading.enabled" }, update: { value: enabled, updatedBy: "test" }, create: { key: "feature.palm-reading.enabled", value: enabled, updatedBy: "test" } });
  await prisma.$disconnect();
}
async function setPrice(coins: number | null) {
  const prisma = await prismaClient();
  if (coins === null) await prisma.toolPrice.deleteMany({ where: { toolKey: TOOL_KEY } });
  else await prisma.toolPrice.upsert({ where: { toolKey: TOOL_KEY }, update: { coinPriceSubunits: coins * 100, isActive: true }, create: { toolKey: TOOL_KEY, coinPriceSubunits: coins * 100, isActive: true, updatedBy: "test" } });
  await prisma.$disconnect();
}
async function setWalletCoins(coins: number) {
  const prisma = await prismaClient();
  await prisma.wallet.upsert({ where: { userId }, update: { balancePaise: coins * 100, purchasedBalancePaise: coins * 100, reservedBalancePaise: 0 }, create: { userId, balancePaise: coins * 100, purchasedBalancePaise: coins * 100 } });
  await prisma.$disconnect();
}
async function walletCoins(): Promise<number> {
  const prisma = await prismaClient();
  const w = await prisma.wallet.findUnique({ where: { userId } });
  await prisma.$disconnect();
  return (w?.balancePaise ?? 0) / 100;
}

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL = TEST_DB; process.env.JWT_SECRET = SECRET; process.env.DB_POOL_MAX = "1";
  const prisma = await prismaClient();
  await prisma.platformSetting.deleteMany({ where: { key: "feature.palm-reading.enabled" } });
  await prisma.toolExecution?.deleteMany?.({ where: {} }).catch(() => {});
  await prisma.toolPrice.deleteMany({ where: { toolKey: TOOL_KEY } });
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  const roleId = (await prisma.role.upsert({ where: { name: "USER" }, update: {}, create: { name: "USER" } })).id;
  const u = await prisma.user.create({ data: { email: EMAIL, firstName: "Palm", lastName: "N", password: "HASH", isActive: true, userRoleMappings: { create: { roleId } } } });
  userId = u.id;
  token = jwt.sign({ id: u.id, role: "USER" }, SECRET);
  await prisma.$disconnect();

  const port = await freePort();
  base = `http://127.0.0.1:${port}`;
  child = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
    cwd: BACKEND,
    env: { ...process.env, PORT: String(port), NODE_ENV: "development", PALMISTRY_LOCAL_PREVIEW: "1",
      DATABASE_URL: TEST_DB, DB_POOL_MAX: "1", JWT_SECRET: SECRET,
      OPENROUTER_API_KEY: "fake", GROQ_API_KEY: "fake", SARVAM_API_KEY: "fake",
      MAIN_ADMIN_EMAIL: "", RESEND_API_KEY: "", YOUTUBE_API_KEY: "", BACKEND_PUBLIC_URL: "", DARSHAN_WEBSUB_SECRET: "", GOOGLE_CLIENT_ID: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout?.on("data", (d) => (log += d));
  child.stderr?.on("data", (d) => (log += d));
  for (let i = 0; i < 90; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) { await setFeature(true); await sleep(100); return; } } catch { /* starting */ }
    await sleep(1000);
  }
  throw new Error("server did not start:\n" + log.split("\n").filter((l) => !/key|secret|token/i.test(l)).slice(-15).join("\n"));
});

after(async () => {
  if (skip) return;
  if (child?.pid) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { shell: true });
  child?.kill();
  await sleep(300);
  const prisma = await prismaClient();
  await prisma.platformSetting.deleteMany({ where: { key: "feature.palm-reading.enabled" } });
  await prisma.toolPrice.deleteMany({ where: { toolKey: TOOL_KEY } });
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  await prisma.$disconnect();
});

test("POST requires authentication (route mounted)", { skip }, async () => {
  assert.equal((await narrative(undefined, { stub: true })).status, 401);
});

test("a malformed observation is rejected with 400", { skip }, async () => {
  await setPrice(null);
  assert.equal((await narrative(token, { stub: true, observation: { nonsense: true } })).status, 400);
});

test("GET /price with no active price → priced:false", { skip }, async () => {
  await setPrice(null);
  const r = await price(token);
  assert.equal(r.status, 200);
  assert.equal(r.data.data.priced, false);
  assert.equal(r.data.data.coins, null);
  assert.equal(r.data.data.canAfford, true);
});

test("unpriced (skip) + stub → 200 usedLLM narrative, no charge", { skip }, async () => {
  await setPrice(null);
  await setWalletCoins(0);
  const r = await narrative(token, { stub: true, idem: "u-skip-1" });
  assert.equal(r.status, 200);
  assert.equal(r.data.data.usedLLM, true);
  assert.ok(typeof r.data.data.narrative.overview === "string");
  assert.equal(await walletCoins(), 0, "skip path never debits");
});

test("provider failure (no stub, fake key) → 502, nothing charged", { skip }, async () => {
  await setPrice(5);
  await setWalletCoins(20);
  const r = await narrative(token, { idem: "u-fail-1" }); // no stub → real OpenRouter call fails
  assert.equal(r.status, 502);
  assert.equal(await walletCoins(), 20, "a failed provider call must release the hold, not charge");
});

test("priced + stub → debits once; replay with same key does not double-charge", { skip }, async () => {
  await setPrice(5);
  await setWalletCoins(20);
  const first = await narrative(token, { stub: true, idem: "u-pay-1" });
  assert.equal(first.status, 200);
  assert.equal(await walletCoins(), 15, "debited exactly the 5-coin price");
  const replay = await narrative(token, { stub: true, idem: "u-pay-1" });
  assert.equal(replay.status, 200);
  assert.deepEqual(replay.data.data.narrative, first.data.data.narrative, "replay returns the stored payload");
  assert.equal(await walletCoins(), 15, "replay does not charge again");

  const p = await price(token);
  assert.equal(p.data.data.priced, true);
  assert.equal(p.data.data.coins, 5);
  assert.equal(p.data.data.canAfford, true);
});

test("priced + empty wallet → 403, nothing charged", { skip }, async () => {
  await setPrice(5);
  await setWalletCoins(0);
  const r = await narrative(token, { stub: true, idem: "u-broke-1" });
  assert.equal(r.status, 403);
  assert.equal(await walletCoins(), 0);
});

test("feature disabled → 503", { skip }, async () => {
  await setPrice(null);
  await setFeature(false);
  await sleep(16_000); // settings cache TTL is 15s
  assert.equal((await narrative(token, { stub: true })).status, 503);
  await setFeature(true);
  await sleep(16_000);
});
