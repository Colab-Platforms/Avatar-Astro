import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import axios from "axios";
import express from "express";
import jwt from "jsonwebtoken";
import { TOOL_KEYS } from "../../modules/payment/toolKeys.js";
import { assertWalletSound, boot, fund, makeUser, shutdown, skip, walletRow, type Ctx } from "./helpers.js";

const price = 150;
const tools = [TOOL_KEYS.GEMSTONE_EXPLAIN, TOOL_KEYS.INTERP_BIRTH_CHART];
const originalPrices = new Map<string, { coinPriceSubunits: number; isActive: boolean } | null>();
const birth = {
  dateOfBirth: "1947-08-15", timeOfBirth: "00:00", timeUnknown: false,
  place: { name: "New Delhi", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" },
};
const gemstone = { ...birth, fullName: "Asha Verma", gender: "Female" };
const interpretation = (ayanamsa: "icrc" | "sweph") => ({ birthData: { birth: { ...birth, ayanamsa } } });
const gemstonePath = "/gemstone-calculator/calculate";
const interpretationPath = "/interpretation/birth-chart";
const explanation = "Your Ascendant is Taurus, so Venus is your Lagna lord, and Venus sits in Cancer in your chart. Traditionally, Diamond or White Sapphire is the gemstone associated with Venus. It is worn as a custom in the belief that it supports harmony, not as a guarantee of any outcome.";
const providerReply = (value: object) => ({ data: { choices: [{ message: { content: JSON.stringify(value) } }] } });
let ctx: Ctx;
let server: Server;
let base: string;

before(async () => {
  if (skip) return;
  process.env.GROQ_API_KEY = "isolated-test-key";
  process.env.OPENROUTER_API_KEY = "isolated-test-key";
  ctx = await boot("astrology-tool");
  for (const toolKey of tools) {
    originalPrices.set(toolKey, await ctx.prisma.toolPrice.findUnique({
      where: { toolKey }, select: { coinPriceSubunits: true, isActive: true },
    }));
    const pricing = { coinPriceSubunits: price, isActive: true };
    await ctx.prisma.toolPrice.upsert({ where: { toolKey }, create: { toolKey, ...pricing }, update: pricing });
  }
  const { default: gemstoneRouter } = await import("../../modules/gemstone/gemstone.route.js");
  const { default: interpretationRouter } = await import("../../routes/interpretationRoutes.js");
  const app = express();
  app.use(express.json());
  app.use("/gemstone-calculator", gemstoneRouter);
  app.use("/interpretation", interpretationRouter);
  await new Promise<void>(resolve => { server = app.listen(0, "127.0.0.1", resolve); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  if (!ctx) return;
  if (server) await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  try {
    for (const [toolKey, original] of originalPrices) {
      if (original) await ctx.prisma.toolPrice.update({ where: { toolKey }, data: original });
      else await ctx.prisma.toolPrice.delete({ where: { toolKey } });
    }
  } finally {
    await shutdown(ctx);
  }
});

async function post(path: string, userId: string, key: string, body: object) {
  const token = jwt.sign({ id: userId, role: "USER" }, process.env.JWT_SECRET!);
  const res = await fetch(base + path, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() as { data: Record<string, unknown> | null; message?: string } };
}

test("paid /calculate initializes the wallet, enforces balance, charges once and releases a provider fallback", { skip }, async t => {
  let fail = false;
  const provider = t.mock.method(axios, "post", async () => {
    if (fail) throw new Error("Synthetic provider outage");
    return providerReply({ explanation });
  });
  const userId = await makeUser(ctx, "gemstone");
  assert.equal(await ctx.prisma.wallet.findUnique({ where: { userId } }), null);
  const insufficient = await post(gemstonePath, userId, "empty-wallet", gemstone);
  assert.equal(insufficient.status, 403);
  assert.match(insufficient.body.message!, /Insufficient coin balance/);
  assert.equal(provider.mock.callCount(), 0);
  const empty = await walletRow(ctx, userId);
  assert.equal(empty.balancePaise, 0);
  assert.equal(empty.reservedBalancePaise, 0);

  await fund(ctx, userId, { purchased: 300, promo: 100 });
  const paid = await post(gemstonePath, userId, "paid-gemstone", gemstone);
  assert.equal(paid.status, 200);
  assert.deepEqual(paid.body.data?.explanation, { text: explanation, source: "ai" });
  assert.deepEqual(await post(gemstonePath, userId, "paid-gemstone", gemstone), paid);
  assert.equal(provider.mock.callCount(), 1);
  const settled = await assertWalletSound(ctx, userId);
  assert.deepEqual([settled.balancePaise, settled.promotionalBalancePaise, settled.purchasedBalancePaise], [250, 0, 250]);
  const debits = await ctx.prisma.walletTransaction.findMany({
    where: { walletId: settled.id, type: "DEBIT", reason: "TOOL_EXECUTION" }, include: { allocations: true },
  });
  assert.equal(debits.length, 1);
  assert.equal(debits[0].amountPaise, price);
  assert.deepEqual(debits[0].allocations.map((a: { bucket: string; amountPaise: number }) =>
    [a.bucket, a.amountPaise]).sort(), [["PROMOTIONAL", 100], ["PURCHASED", 50]]);

  fail = true;
  const fallback = await post(gemstonePath, userId, "failed-gemstone", gemstone);
  assert.equal(fallback.status, 200);
  assert.equal((fallback.body.data?.explanation as { source: string }).source, "rules");
  const unchanged = await assertWalletSound(ctx, userId);
  assert.deepEqual([unchanged.balancePaise, unchanged.reservedBalancePaise], [250, 0]);
  const execution = await ctx.prisma.toolExecution.findUniqueOrThrow({ where: { executionId: `${userId}:failed-gemstone` } });
  assert.equal(execution.status, "RELEASED");
});

test("paid chart interpretations reuse the chosen convention and release a provider 402", { skip }, async t => {
  let fail = false;
  const provider = t.mock.method(axios, "post", async () => {
    if (fail) throw Object.assign(new Error("Synthetic payment-required error"), { response: { status: 402 } });
    return providerReply({ summary: "A test reading from the provider." });
  });
  const userId = await makeUser(ctx, "interpretation");
  await fund(ctx, userId, { purchased: 600 });
  for (const mode of ["icrc", "sweph"] as const) {
    const first = await post(interpretationPath, userId, mode, interpretation(mode));
    assert.equal(first.status, 200);
    assert.equal(first.body.data?.ayanamsaMode, mode);
    assert.deepEqual(await post(interpretationPath, userId, mode, interpretation(mode)), first);
    const other = mode === "icrc" ? "sweph" : "icrc";
    assert.equal((await post(interpretationPath, userId, mode, interpretation(other))).status, 409);
  }
  assert.equal(provider.mock.callCount(), 2);
  fail = true;
  const failed = await post(interpretationPath, userId, "provider-failure", interpretation("sweph"));
  assert.equal(failed.status, 500);
  assert.equal(failed.body.data, undefined);
  const wallet = await assertWalletSound(ctx, userId);
  assert.deepEqual([wallet.balancePaise, wallet.reservedBalancePaise], [300, 0]);
  const execution = await ctx.prisma.toolExecution.findUniqueOrThrow({ where: { executionId: `${userId}:provider-failure` } });
  assert.equal(execution.status, "FAILED");
  assert.equal(execution.resultPayload, null);
});
