import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import { setAccountStatusChecker } from "../../../middleware/authMiddleware.js";
import { createDashaRouter } from "../dasha.route.js";

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-only-jwt-secret";
setAccountStatusChecker(async () => true);

const body = { dateOfBirth: "1990-05-15", timeOfBirth: "10:30", timeUnknown: false, place: { name: "Mumbai", admin1: null, country: "India", latitude: 19.076, longitude: 72.8777, timezone: "Asia/Kolkata" } };

const withServer = async (fn: (call: (path: string, b: unknown, token?: string) => Promise<{ status: number; json: any }>) => Promise<void>) => {
  const app = express();
  app.use(express.json());
  app.use("/api/dasha", createDashaRouter());
  app.use((err: any, _req: any, res: any, _next: any) => res.status(err?.statusCode || 500).json({ status: false, message: err?.message }));
  const srv = app.listen(0);
  const port = (srv.address() as { port: number }).port;
  try {
    await fn(async (path, b, token) => {
      const r = await fetch(`http://localhost:${port}/api/dasha/${path}`, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(b) });
      return { status: r.status, json: await r.json().catch(() => null) };
    });
  } finally { srv.close(); }
};
const token = () => jwt.sign({ id: "user-1", role: "USER" }, process.env.JWT_SECRET!, { expiresIn: "5m" });

test("the report is free for any signed-in user and needs no payment or entitlement", async () => {
  await withServer(async (call) => {
    const r = await call("report", body, token());
    assert.equal(r.status, 200);
    assert.equal(r.json.status, true);
    assert.ok(r.json.data.timeline.mahadashas.length >= 9);
    assert.ok(r.json.data.current.mahadasha);
    assert.equal(r.json.data.interpretation.advanced.title, "Advanced Astrology Details");
    assert.ok(!JSON.stringify(r.json).match(/razorpay|paise|entitle/i));
  });
});

test("a signed-out request is refused", async () => {
  await withServer(async (call) => { assert.equal((await call("report", body)).status, 401); });
});

test("the payment routes no longer exist", async () => {
  await withServer(async (call) => {
    for (const p of ["access", "preview", "order", "verify"]) assert.equal((await call(p, body, token())).status, 404, p);
  });
});

test("bad or missing birth details give a clear 400, never a 500", async () => {
  await withServer(async (call) => {
    for (const b of [{ ...body, timeOfBirth: null, timeUnknown: true }, { ...body, place: undefined }, { ...body, dateOfBirth: "1990-02-31" }, {}]) {
      const r = await call("report", b, token());
      assert.equal(r.status, 400, JSON.stringify(b).slice(0, 60));
      assert.ok(r.json.message);
    }
  });
});
