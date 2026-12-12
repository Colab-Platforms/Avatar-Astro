import { test } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import axios from "axios";
import prisma from "../../../../prisma.js";
import { interpretBirthChart } from "../../../controllers/interpretationController.js";
import { SPECS } from "../../library/readingSpecs.js";

const path = "/interpretation/birth-chart";
const clientKey = "chart-test-request";
const birth = {
  dateOfBirth: "1990-05-06", timeOfBirth: "06:20", timeUnknown: false,
  place: { name: "Delhi", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" },
};

async function interpret(ayanamsa: "icrc" | "sweph" | undefined, signedIn = false) {
  let status = 200;
  let payload: unknown;
  const req = {
    body: { birthData: { birth: { ...birth, ayanamsa } } },
    headers: { "idempotency-key": clientKey },
    user: signedIn ? { id: "test-user" } : undefined,
    get: () => clientKey,
  } as unknown as Request;
  const res = {
    status(code: number) { status = code; return res; },
    json(body: unknown) { payload = body; return res; },
  } as unknown as Response;
  await interpretBirthChart(req, res);
  return { status, payload, req };
}

test("the generated interpretation and library capture carry server-owned mode metadata", async t => {
  const oldKey = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "test-only-key";
  t.after(() => {
    if (oldKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = oldKey;
  });
  const provider = t.mock.method(axios, "post", async () => ({
    data: { choices: [{ message: { content: '{"summary":"A reading","ayanamsaMode":"provider supplied"}' } }] },
  }));
  const capture = SPECS.find(spec => spec.path.test(path))!;
  const match = path.match(capture.path)!;
  const alternative = await interpret("sweph");
  const defaults = await interpret(undefined);
  assert.equal(alternative.status, 200);
  assert.equal(defaults.status, 200);
  assert.deepEqual(alternative.payload, { success: true, data: { summary: "A reading", ayanamsaMode: "sweph" } });
  assert.deepEqual(defaults.payload, { success: true, data: { summary: "A reading", ayanamsaMode: "icrc" } });
  assert.equal(provider.mock.callCount(), 2);
  const altReading = capture.build(alternative.req, alternative.payload, match);
  const baselineReading = capture.build(defaults.req, defaults.payload, match);
  assert.ok(altReading?.kind === "reading" && baselineReading?.kind === "reading");
  assert.deepEqual(altReading.inputMeta, { ayanamsaMode: "sweph" });
  assert.deepEqual(baselineReading.inputMeta, { ayanamsaMode: "icrc" });
  assert.match(altReading.clientRequestId!, /^sweph-[a-f0-9]{64}$/);
  assert.deepEqual(capture.build(alternative.req, alternative.payload, match), altReading);
  assert.equal(baselineReading.clientRequestId, undefined);
});

test("settled report replay accepts the same mode and rejects cross-mode reuse", async t => {
  let saved: { summary: string; ayanamsaMode?: string } = { summary: "Legacy reading" };
  const toolPrice = prisma.toolPrice;
  const toolExecution = prisma.toolExecution;
  Object.defineProperty(prisma, "toolPrice", { configurable: true, get: () => ({
    findUnique: async () => ({ isActive: true }),
  }) });
  Object.defineProperty(prisma, "toolExecution", { configurable: true, get: () => ({
    findUnique: async () => ({ userId: "test-user", status: "SETTLED", resultPayload: saved }),
  }) });
  t.after(() => {
    Object.defineProperty(prisma, "toolPrice", { configurable: true, get: () => toolPrice });
    Object.defineProperty(prisma, "toolExecution", { configurable: true, get: () => toolExecution });
  });
  const provider = t.mock.method(axios, "post", async () => { throw new Error("Unexpected provider call"); });
  assert.deepEqual((await interpret("icrc", true)).payload, { success: true, data: saved });
  assert.equal((await interpret("sweph", true)).status, 409);
  saved = { summary: "Alternative reading", ayanamsaMode: "sweph" };
  assert.deepEqual((await interpret("sweph", true)).payload, { success: true, data: saved });
  assert.equal((await interpret(undefined, true)).status, 409);
  assert.equal(provider.mock.callCount(), 0);
});
