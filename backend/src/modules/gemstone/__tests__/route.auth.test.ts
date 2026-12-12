/**
 * Auth behaviour of the gemstone routes, with EVERY database and provider dependency stubbed.
 *
 * This test must never reach a database. The routes import the wallet/billing service and the shop service, and both import
 * `prisma.ts`, which begins with `import "dotenv/config"` (that loads the developer's real .env, including the production
 * DATABASE_URL). So, before anything is imported:
 *   1. dotenv is pointed at a file that does not exist and DATABASE_URL / provider keys are replaced with unreachable or blank values;
 *   2. the billing service is replaced by an in-memory stub (reserve / settle / release are recorded, never executed);
 *   3. the Prisma module is replaced by an object that THROWS on any use, so an accidental query fails the test loudly instead of
 *      silently reaching a database.
 * Requires `--experimental-test-module-mocks` (see the `test:gemstone` and `test:safe` scripts).
 */
process.env.DOTENV_CONFIG_PATH = "__route_auth_test_no_such_env_file__";
process.env.DATABASE_URL = "postgresql://forbidden:forbidden@127.0.0.1:1/forbidden";
for (const k of ["GROQ_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY", "ELEVENLABS_API_KEY"]) process.env[k] = "";
process.env.JWT_SECRET = "test-only-jwt-secret";

import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import jwt from "jsonwebtoken";
import type { KundaliResult } from "../kundali.js";

// ---- stubs (must be registered before the route module is imported)
const billingCalls: { fn: string; args: unknown[] }[] = [];
const record = <T>(fn: string, result: T) => async (...args: unknown[]) => { billingCalls.push({ fn, args }); return result; };
mock.module("../../payment/toolBilling.service.js", {
  namedExports: {
    getExecutionId: () => "test-execution-id",
    reserveToolExecution: record("reserve", { skip: true, alreadySettled: false, execution: null }),
    settleToolExecution: record("settle", undefined),
    releaseToolExecution: record("release", undefined),
    getActiveToolPrice: record("price", null),
  },
});
const forbidden = new Proxy(function () {}, {
  get: (_t, prop) => { if (prop === "then" || prop === Symbol.toPrimitive) return undefined; throw new Error(`DATABASE ACCESS in a test that must not use one: prisma.${String(prop)}`); },
  apply: () => { throw new Error("DATABASE ACCESS in a test that must not use one: prisma()"); },
});
mock.module("@root/prisma.js", { defaultExport: forbidden, namedExports: { prisma: forbidden } });

const { default: gemstoneRoutes } = await import("../gemstone.route.js");
const { setAccountStatusChecker } = await import("../../../middleware/authMiddleware.js");

setAccountStatusChecker(async (id: string) => id !== "gone-user");
const userToken = jwt.sign({ id: "test-user", role: "USER" }, process.env.JWT_SECRET!);
const goneToken = jwt.sign({ id: "gone-user", role: "USER" }, process.env.JWT_SECRET!);

let server: Server;
let base = "";
before(async () => {
  const app = express();
  app.use(express.json());
  app.use("/api/gemstone-calculator", gemstoneRoutes);
  app.use((err: any, _req: any, res: any, _next: any) => {
    res.status(err.statusCode || err.status || 500).json({ success: false, error: err.message });
  });
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

const body = {
  fullName: "Asha Verma",
  gender: "Female",
  dateOfBirth: "1990-05-05",
  timeOfBirth: "10:00",
  timeUnknown: false,
  place: { name: "New Delhi", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" },
};
const post = (path: string, token?: string, payload: object = body) =>
  fetch(`${base}/api/gemstone-calculator${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(payload),
  });

test("the stubs are in force: billing is stubbed and any Prisma use throws", () => {
  assert.throws(() => (forbidden as any).wallet, /DATABASE ACCESS/);
  assert.equal(process.env.DATABASE_URL, "postgresql://forbidden:forbidden@127.0.0.1:1/forbidden");
  assert.equal(process.env.GROQ_API_KEY, "");
});

for (const path of ["/calculate", "/kundali"]) {
  test(`${path}: 401 without a token, no result leaked`, async () => {
    const res = await post(path);
    assert.equal(res.status, 401);
    const text = await res.text();
    assert.doesNotMatch(text, /Pushya|ascendant|primary|rashi/i);
  });

  test(`${path}: a forged or garbage token is rejected`, async () => {
    assert.equal((await post(path, "not-a-jwt")).status, 401);
    const forged = jwt.sign({ id: "test-user", role: "USER" }, "some-other-secret");
    assert.equal((await post(path, forged)).status, 401);
  });

  test(`${path}: a deactivated account is refused`, async () => {
    assert.ok([401, 403].includes((await post(path, goneToken)).status));
  });

  test(`${path}: a signed-in user gets the result`, async () => {
    const res = await post(path, userToken);
    assert.equal(res.status, 200);
    const json = (await res.json()) as { status: boolean; data: unknown };
    assert.equal(json.status, true);
    assert.ok(json.data);
  });
}

test("/calculate bills through the stubbed wallet service exactly once, for the signed-in user, and never settles a non-AI result", async () => {
  billingCalls.length = 0;
  const res = await post("/calculate", userToken);
  assert.equal(res.status, 200);
  const reserve = billingCalls.filter((c) => c.fn === "reserve");
  assert.equal(reserve.length, 1);
  assert.equal(reserve[0].args[0], "test-user");
  assert.equal(billingCalls.filter((c) => c.fn === "settle").length, 0, "the rule-based explanation (no AI key) is never billed");
});

test("/kundali accepts and validates the ayanamsa option; both accepted values are the same Lahiri calculation", async () => {
  const calculate = async (payload: object) => {
    const res = await post("/kundali", userToken, payload);
    assert.equal(res.status, 200);
    return ((await res.json()) as { data: KundaliResult }).data;
  };
  const defaults = await calculate(body);
  const explicit = await calculate({ ...body, ayanamsa: "icrc" });
  const alternative = await calculate({ ...body, ayanamsa: "sweph" });
  assert.deepEqual(defaults.method, explicit.method);
  assert.equal(defaults.method.ayanamsaMode, "icrc");
  assert.equal(alternative.method.ayanamsaMode, "sweph"); // echoed
  assert.equal(alternative.method.ayanamsa, defaults.method.ayanamsa); // one calculation, one label
  assert.equal(alternative.method.ayanamsaDegrees, defaults.method.ayanamsaDegrees);
  assert.deepEqual(alternative.dasha, defaults.dasha);
  assert.deepEqual(alternative.moon, defaults.moon);
  assert.equal((await post("/kundali", userToken, { ...body, ayanamsa: "other" })).status, 400);
});

test("the birthplace search stays public (not a generated result)", async () => {
  const res = await fetch(`${base}/api/gemstone-calculator/locations?q=a`);
  assert.equal(res.status, 200);
});
