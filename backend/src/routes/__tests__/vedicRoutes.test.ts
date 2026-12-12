/**
 * Regression tests for the Vedic clean-up of two older public routes, with EVERY database and provider dependency stubbed
 * (same pattern as modules/gemstone/__tests__/route.auth.test.ts). Requires `--experimental-test-module-mocks` (`npm run test:safe`).
 *
 *  - GET /api/zodiac/signs[/:sign]: same paths and response shape as before, Vedic values (Rashi names, sidereal Sun-transit
 *    dates, classical lords; no Uranus/Neptune/Pluto), legacy sign ids still accepted, unknown sign -> 404.
 *  - POST /api/birthchart/chat and /analyze: the Janma Rashi comes from the server's own chart; a client-supplied zodiac is never
 *    used; auth is still required; invalid birth details are rejected with 400 BEFORE any wallet reservation.
 */
process.env.DOTENV_CONFIG_PATH = "__vedic_routes_test_no_such_env_file__";
process.env.DATABASE_URL = "postgresql://forbidden:forbidden@127.0.0.1:1/forbidden";
for (const k of ["GROQ_API_KEY", "OPENAI_API_KEY", "ELEVENLABS_API_KEY"]) process.env[k] = "";
process.env.OPENROUTER_API_KEY = "test-only-not-a-real-key";
process.env.JWT_SECRET = "test-only-jwt-secret";
// /api/birthchart/chat and /analyze are retired (410) unless LEGACY_AI_ROUTES=true. Their Vedic hardening is still tested with the switch on.
process.env.LEGACY_AI_ROUTES = "true";

import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import jwt from "jsonwebtoken";

const billingCalls: string[] = [];
mock.module("../../modules/payment/toolBilling.service.js", {
  namedExports: {
    getExecutionId: () => "test-execution-id",
    reserveToolExecution: async () => { billingCalls.push("reserve"); return { skip: true, alreadySettled: false, execution: null }; },
    settleToolExecution: async () => { billingCalls.push("settle"); },
    releaseToolExecution: async () => { billingCalls.push("release"); },
    getActiveToolPrice: async () => null,
  },
});
const forbidden = new Proxy(function () {}, {
  get: (_t, prop) => { if (prop === "then" || prop === Symbol.toPrimitive) return undefined; throw new Error(`DATABASE ACCESS in a test that must not use one: prisma.${String(prop)}`); },
  apply: () => { throw new Error("DATABASE ACCESS in a test that must not use one: prisma()"); },
});
mock.module("@root/prisma.js", { defaultExport: forbidden, namedExports: { prisma: forbidden } });

// The AI provider is replaced: every prompt sent to it is captured and a fixed answer comes back. No network is used.
const prompts: string[] = [];
const realFetch = globalThis.fetch;
const fakeProvider = async (input: any, init?: any) => {
  const url = String(input?.url ?? input);
  if (!url.startsWith("https://openrouter.ai/")) return realFetch(input, init);
  const body = JSON.parse(String(init?.body ?? "{}"));
  prompts.push(body.messages.map((m: { content: string }) => m.content).join("\n"));
  return new Response(JSON.stringify({ choices: [{ message: { content: '{"purpose":"ok"}' } }] }), { status: 200, headers: { "Content-Type": "application/json" } });
};

const { default: zodiacRoutes } = await import("../zodiacRoutes.js");
const { currentIstYear, shortRange, sunIngressesForYear } = await import("../../modules/gochar/sunIngress.js");
const { default: birthChartRoutes } = await import("../birthChartRoutes.js");
const { setAccountStatusChecker } = await import("../../middleware/authMiddleware.js");
setAccountStatusChecker(async () => true);
const token = jwt.sign({ id: "test-user", role: "USER" }, process.env.JWT_SECRET!);

let server: Server;
let base = "";
before(async () => {
  globalThis.fetch = fakeProvider as typeof fetch;
  const app = express();
  app.use(express.json());
  app.use(zodiacRoutes);
  app.use("/api/birthchart", birthChartRoutes);
  server = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => server.once("listening", () => resolve()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => { globalThis.fetch = realFetch; server.close(); });

const get = (path: string) => realFetch(`${base}${path}`);
const post = (path: string, body: unknown, auth = true) =>
  realFetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(auth ? { Authorization: `Bearer ${token}`, "Idempotency-Key": "k" } : {}) },
    body: JSON.stringify(body),
  });

const WESTERN = /\b(Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces|Uranus|Neptune|Pluto)\b/;
// 1990-05-05 10:00 IST, New Delhi: sidereal Moon in Simha, Sun in Mesha (tropical Sun would be Taurus).
const birthData = { dateOfBirth: "1990-05-05", timeOfBirth: "10:00", timeUnknown: false, place: { name: "New Delhi", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" } };

test("GET /api/zodiac/signs keeps its shape and now lists the twelve Vedic Rashis in sidereal order", async () => {
  const r = await get("/api/zodiac/signs");
  assert.equal(r.status, 200);
  const { success, data } = await r.json() as { success: boolean; data: any[] };
  assert.equal(success, true);
  assert.equal(data.length, 12);
  assert.deepEqual(data.map((s) => s.name), ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena"]);
  for (const s of data) for (const k of ["name", "symbol", "dates", "element", "ruling_planet"]) assert.ok(k in s, `field ${k} kept`);
  // `dates` is calculated for the current IST year from the engine's Sun ingresses, never a stored table.
  const year = currentIstYear();
  assert.ok(data.every((s) => s.dates_year === year));
  assert.deepEqual(data.map((s) => s.dates), sunIngressesForYear(year).map(shortRange));
  assert.match(data[0].dates, /^Apr 1[3-5] - May 1[3-5]$/); // sidereal Mesha, not the tropical "Mar 21 - Apr 19"
  assert.deepEqual(data.map((s) => s.english), ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]);
  assert.deepEqual(data.map((s) => `${s.element}/${s.ruling_planet}`), [
    "Fire/Mars", "Earth/Venus", "Air/Mercury", "Water/Moon", "Fire/Sun", "Earth/Mercury",
    "Air/Venus", "Water/Mars", "Fire/Jupiter", "Earth/Saturn", "Air/Saturn", "Water/Jupiter",
  ]); // classical lords only: no Uranus, Neptune or Pluto
  assert.doesNotMatch(JSON.stringify(data), /Uranus|Neptune|Pluto/);
});

test("GET /api/zodiac/sun-ingress gives the engine's 2026 Sun ingresses in IST, Dhanu running into January 2027", async () => {
  const r = await get("/api/zodiac/sun-ingress?year=2026");
  assert.equal(r.status, 200);
  const { data } = await r.json() as { data: any };
  assert.equal(data.year, 2026);
  assert.equal(data.timeZone, "Asia/Kolkata");
  assert.equal(data.ayanamsa, "Lahiri (Chitrapaksha)");
  assert.equal(data.ingresses.length, 12);
  const byKey = Object.fromEntries(data.ingresses.map((i: any) => [i.key, i]));
  // Values from the engine, each within 1 minute of Swiss Ephemeris 2.10.03 (sandbox check, see vedic-conversion-notes.md).
  assert.equal(byKey.makara.entersIst, "2026-01-14T15:07+05:30");
  assert.equal(byKey.mesha.entersIst, "2026-04-14T09:33+05:30");
  assert.equal(byKey.dhanu.entersIst, "2026-12-16T10:25+05:30");
  assert.equal(byKey.dhanu.leavesIst, "2027-01-14T21:11+05:30");
  for (const i of data.ingresses) assert.ok(Math.abs(Date.parse(i.entersAt) - Date.parse(i.entersIst)) <= 30_000); // IST time is rounded to the minute
  assert.equal((await get("/api/zodiac/sun-ingress?year=1899")).status, 400);
  assert.equal((await get("/api/zodiac/sun-ingress?year=abc")).status, 400);
});

test("GET /api/zodiac/signs/:sign accepts Rashi keys and the older ids, and an unknown sign is a 404 (no silent fallback)", async () => {
  assert.equal(((await (await get("/api/zodiac/signs/simha")).json()) as any).data.name, "Simha");
  assert.equal(((await (await get("/api/zodiac/signs/Aries")).json()) as any).data.name, "Mesha");
  assert.equal((await get("/api/zodiac/signs/ophiuchus")).status, 404);
});

test("POST /api/birthchart/chat and /analyze are retired (410) unless the legacy switch is on", async () => {
  process.env.LEGACY_AI_ROUTES = "false";
  try {
    assert.equal((await post("/api/birthchart/chat", { question: "Career?", birthData })).status, 410);
    assert.equal((await post("/api/birthchart/analyze", { name: "Asha", birthData })).status, 410);
  } finally { process.env.LEGACY_AI_ROUTES = "true"; }
});

test("POST /api/birthchart/chat still requires sign-in", async () => {
  assert.equal((await post("/api/birthchart/chat", { question: "Career?", birthData }, false)).status, 401);
});

test("POST /api/birthchart/chat rejects missing or invalid birth details with 400 before any wallet reservation", async () => {
  billingCalls.length = 0;
  assert.equal((await post("/api/birthchart/chat", { question: "Career?", chartData: { zodiac: "Leo" } })).status, 400);
  assert.equal((await post("/api/birthchart/chat", { question: "Career?", birthData: { ...birthData, place: null } })).status, 400);
  assert.deepEqual(billingCalls, []);
});

test("POST /api/birthchart/chat uses the server-calculated Janma Rashi and ignores a client-supplied zodiac", async () => {
  prompts.length = 0;
  const r = await post("/api/birthchart/chat", { question: "What about my career?", birthData, chartData: { zodiac: "Taurus" }, zodiac: "Taurus" });
  assert.equal(r.status, 200);
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /Janma Rashi \(Chandra Rashi, the Moon sign\): Simha/);
  assert.match(prompts[0], /Lahiri/);
  assert.doesNotMatch(prompts[0], /Taurus/);
});

test("POST /api/birthchart/analyze also derives the Janma Rashi on the server and labels Life Path as numerology, not Vedic", async () => {
  prompts.length = 0;
  billingCalls.length = 0;
  assert.equal((await post("/api/birthchart/analyze", { name: "Asha", zodiac: "Taurus" })).status, 400);
  assert.deepEqual(billingCalls, []);
  const r = await post("/api/birthchart/analyze", { name: "Asha", zodiac: "Taurus", lifePath: 5, birthData });
  assert.equal(r.status, 200);
  assert.match(prompts[0], /Janma Rashi \(Simha\)/);
  assert.match(prompts[0], /Pythagorean numerology, a separate tradition that is NOT part of Vedic astrology/);
  assert.doesNotMatch(prompts[0], /Taurus/);
});
