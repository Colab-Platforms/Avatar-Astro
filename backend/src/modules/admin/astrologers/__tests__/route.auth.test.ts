import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import jwt from "jsonwebtoken";

// These tests only exercise the role check inside auth("ADMIN") itself (a pure JWT-claim
// check, no database call) — never requireMainAdmin's DB re-check, which this process has
// no migrated database to exercise. That composition (auth + requireMainAdmin together) is
// covered by the existing admin test suite (test:admin) against a real throwaway database
// once this domain's migration has been applied — see the implementation report for what's
// blocked and why.
// NO database access at all (this used to rely on a dead address and attempted a real connection): dotenv is pointed at a missing file so the
// developer's .env is never loaded, DATABASE_URL is an unreachable loopback address, and Prisma is replaced by a stub. `requireMainAdmin` asks
// Prisma for the user's role; the stub answers "no such super admin", which must make the route refuse (fail closed). Anything else on the stub
// throws. Needs `--experimental-test-module-mocks` (see the npm scripts).
process.env.DOTENV_CONFIG_PATH = "__admin_route_auth_test_no_such_env_file__";
process.env.DATABASE_URL = "postgresql://forbidden:forbidden@127.0.0.1:1/forbidden";
process.env.JWT_SECRET = "test-only-jwt-secret";
mock.module("@root/prisma.js", {
  defaultExport: new Proxy({}, { get: (_t, prop) => { if (prop === "user") return { findFirst: async () => null, findUnique: async () => null }; if (prop === "then") return undefined; throw new Error(`DATABASE ACCESS in a test that must not use one: prisma.${String(prop)}`); } }),
});

const { auth, setAccountStatusChecker } = await import("../../../../middleware/authMiddleware.js");
setAccountStatusChecker(async () => true); // the account-status lookup is not under test here (and must not touch a database)
const { createAstrologerAdminRouter } = await import("../astrologerAdmin.route.js");
const { requireMainAdmin } = await import("../../../../middleware/mainAdmin.js");

const userToken = jwt.sign({ id: "test-user", role: "USER" }, process.env.JWT_SECRET);
const adminToken = jwt.sign({ id: "test-admin", role: "ADMIN" }, process.env.JWT_SECRET);

let server: Server;
let base = "";
before(() => {
  const app = express();
  app.use(express.json());
  // Mirrors admin.route.ts's router.use(noStore, auth("ADMIN"), requireMainAdmin) composition,
  // minus noStore (irrelevant to authorization), so the astrologer admin router is tested the
  // same way it is actually mounted.
  const router = express.Router();
  router.use(auth("ADMIN"), requireMainAdmin);
  router.use(createAstrologerAdminRouter());
  app.use("/api/admin/astrologers", router);
  app.use((err: any, _req: any, res: any, _next: any) => {
    res.status(err.statusCode || err.status || 500).json({ status: false, error: err.message });
  });
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

const call = (method: string, path: string, token?: string) =>
  fetch(`${base}/api/admin/astrologers${path}`, { method, headers: token ? { Authorization: `Bearer ${token}` } : {} });

test("GET /overview: 401 without a token", async () => {
  assert.equal((await call("GET", "/overview")).status, 401);
});

test("GET /overview: a plain USER is forbidden (never reaches requireMainAdmin's DB check)", async () => {
  assert.equal((await call("GET", "/overview", userToken)).status, 403);
});

test("POST /applications/:id/approve: a plain USER cannot approve", async () => {
  assert.equal((await call("POST", "/applications/any-id/approve", userToken)).status, 403);
});

test("POST /applications/:id/suspend: a plain USER cannot suspend", async () => {
  assert.equal((await call("POST", "/applications/any-id/suspend", userToken)).status, 403);
});

test("PATCH /settings/scanning: a plain USER cannot toggle malware scanning", async () => {
  assert.equal((await call("PATCH", "/settings/scanning", userToken)).status, 403);
});

test("GET /overview: an ADMIN-role token without being the DB-verified SUPERADMIN gets refused once requireMainAdmin runs", async () => {
  // auth("ADMIN") lets this token past the JWT-claim check (ADMIN is allowed, and SUPERADMIN
  // is auto-added to the effective role list) — the real decision is requireMainAdmin's DB
  // re-check, which here is answered by a stubbed Prisma that finds no super admin. It
  // must still refuse, not silently allow through: 503 (DB unreachable, fails closed) or 403
  // (not main admin) are both acceptable refusals; 200 would be the actual bug this guards.
  const res = await call("GET", "/overview", adminToken);
  assert.ok([403, 503].includes(res.status), `expected a refusal, got ${res.status}`);
});

test("GET /payouts: 401 without a token", async () => {
  assert.equal((await call("GET", "/payouts")).status, 401);
});

test("GET /payouts/:id: a plain USER cannot view payout details", async () => {
  assert.equal((await call("GET", "/payouts/some-id", userToken)).status, 403);
});

test("POST /payouts/:id/verify: a plain USER cannot verify", async () => {
  assert.equal((await call("POST", "/payouts/some-id/verify", userToken)).status, 403);
});

test("POST /payouts/:id/reject: a plain USER cannot reject", async () => {
  assert.equal((await call("POST", "/payouts/some-id/reject", userToken)).status, 403);
});
