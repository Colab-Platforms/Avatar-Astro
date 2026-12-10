// DB-backed integration proof of the Palmistry standard-report route, through the REAL server (src/index.ts),
// a real local test database and real JWT auth. Run via:
//   npm run test:db:run -- src/modules/palmistry/__tests__/standardReportApi.node-test.ts
//
// The server is started in the EXPLICIT dev-preview configuration (NODE_ENV=development +
// PALMISTRY_LOCAL_PREVIEW=1 + loopback) so the §5 fail-closed gate opens and the deterministic pipeline can be
// exercised end-to-end. Production fail-closed behaviour is proven separately in releaseGate.node-test.ts.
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

const SECRET = "palm-report-test-only-secret-0123456789abcdef";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const BACKEND = path.resolve(HERE, "../../../..");
const EMAIL = "palm@palm-report-test.example";

let child: ChildProcess | undefined;
let base = "";
let token = "";
let log = "";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise<number>((res) => { const s = createServer().listen(0, () => { const p = (s.address() as any).port; s.close(() => res(p)); }); });

async function call(method: string, p: string, tok?: string, body?: unknown) {
  const res = await fetch(base + p, { method, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: `Bearer ${tok}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  let data: any = null; const text = await res.text();
  try { data = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, data };
}

// A sloping head trace in palm-frame (u=wrist→fingers, v=thumb→pinky). validateObservation RECOMPUTES the
// direction from the path, so this reliably yields head.direction === "sloping" → fires rule
// head.direction.sloping (a production rule) without the client labelling anything.
const slopingPath = [{ u: 0.88, v: 0.06 }, { u: 0.6, v: 0.34 }, { u: 0.4, v: 0.62 }, { u: 0.2, v: 0.92 }];
const validObservation = { schemaVersion: "palm-obs@1.0.0", handedness: "Right", mountsSupported: false,
  lines: { head: { status: "DETECTED", provenance: "USER_TRACED", path: slopingPath } } };
const report = (tok?: string, observation: unknown = validObservation) => call("POST", "/api/palm-reading/standard-report", tok, { observation });

async function setPalmFeature(enabled: boolean) {
  process.env.DATABASE_URL = TEST_DB;
  const prisma = (await import("../../../../prisma.js")).default as any;
  await prisma.platformSetting.upsert({ where: { key: "feature.palm-reading.enabled" }, update: { value: enabled, updatedBy: "test" }, create: { key: "feature.palm-reading.enabled", value: enabled, updatedBy: "test" } });
  await prisma.$disconnect();
}

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL = TEST_DB;
  process.env.JWT_SECRET = SECRET;
  process.env.DB_POOL_MAX = "1";
  const prisma = (await import("../../../../prisma.js")).default as any;
  await prisma.platformSetting.deleteMany({ where: { key: "feature.palm-reading.enabled" } });
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  const roleId = (await prisma.role.upsert({ where: { name: "USER" }, update: {}, create: { name: "USER" } })).id;
  const u = await prisma.user.create({ data: { email: EMAIL, firstName: "Palm", lastName: "T", password: "HASH", isActive: true, userRoleMappings: { create: { roleId } } } });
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
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* starting */ }
    await sleep(1000);
  }
  throw new Error("server did not start:\n" + log.split("\n").filter((l) => !/key|secret|token/i.test(l)).slice(-15).join("\n"));
});

after(async () => {
  if (skip) return;
  if (child?.pid) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { shell: true });
  child?.kill();
  await sleep(300);
  process.env.DATABASE_URL = TEST_DB;
  const prisma = (await import("../../../../prisma.js")).default as any;
  await prisma.platformSetting.deleteMany({ where: { key: "feature.palm-reading.enabled" } });
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  await prisma.$disconnect();
});

test("the standard-report route is MOUNTED and requires authentication", { skip }, async () => {
  const anon = await report(undefined);
  assert.equal(anon.status, 401, "unauthenticated caller is rejected by auth('USER'), proving the route is mounted (not 404)");
});

test("a malformed observation is rejected with 400, never a 500", { skip }, async () => {
  const bad = await report(token, { schemaVersion: "palm-obs@1.0.0", handedness: "Right", mountsSupported: true, lines: {} });
  assert.equal(bad.status, 400);
  assert.equal(bad.data.success, false);
  const garbage = await report(token, { nonsense: true });
  assert.equal(garbage.status, 400);
});

test("a valid observation returns a deterministic, zero-LLM, source-grounded report", { skip }, async () => {
  await setPalmFeature(true);
  await sleep(100);
  const ok = await report(token);
  assert.equal(ok.status, 200);
  assert.equal(ok.data.success, true);
  assert.equal(ok.data.data.usedLLM, false, "the standard report must never call an LLM");
  assert.equal(ok.data.data.generatedBy, "deterministic-rule-engine");
  const items = (ok.data.data.sections ?? []).flatMap((s: any) => s.items ?? []);
  assert.ok(items.some((i: any) => i.ruleId === "head.direction.sloping"), "the sloping head trace fires its source-grounded rule");
  for (const i of items) assert.equal(i.sourceVerified, true, "every rendered item is source-verified");
});

test("an oversized observation payload is rejected with 413 before parsing (§8 body-limit guard)", { skip }, async () => {
  await setPalmFeature(true);
  await sleep(100);
  // 150kb: ABOVE the route's 120kb guard but BELOW the global 200kb parser, so it exercises OUR guard
  // specifically (a >200kb body would be caught by the global parser first).
  const huge = { observation: { ...validObservation, filler: "x".repeat(150 * 1024) } };
  const res = await fetch(base + "/api/palm-reading/standard-report", {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(huge),
  });
  assert.equal(res.status, 413);
  const data = await res.json().catch(() => null) as { code?: string } | null;
  assert.equal(data?.code, "PAYLOAD_TOO_LARGE");
});

test("an admin DISABLING the feature closes the route with 503 FEATURE_DISABLED", { skip }, async () => {
  await setPalmFeature(false);
  await sleep(16_000); // settings cache TTL is 15s
  const off = await report(token);
  assert.equal(off.status, 503);
  assert.equal(off.data.code, "FEATURE_DISABLED");
});
