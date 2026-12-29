import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "@/utils/ApiError.js";
import { errorHandler } from "@/middleware/errorHandler.js";

async function send(err: unknown) {
  const sent: { status?: number; body?: any } = {};
  const res: any = { status(s: number) { sent.status = s; return res; }, json(b: unknown) { sent.body = b; return res; } };
  const orig = console.error;
  console.error = () => {};
  try { await errorHandler(err, {} as any, res, () => {}); } finally { console.error = orig; }
  return sent;
}

test("an ApiError can carry typed data to the browser", async () => {
  const r = await send(new ApiError("Changed elsewhere", 409, { code: "STALE_REVISION" }));
  assert.deepEqual(r, { status: 409, body: { status: false, data: { code: "STALE_REVISION" }, message: "Changed elsewhere" } });
});

test("errors without data still send null", async () => {
  assert.equal((await send(new ApiError("Nope", 400))).body.data, null);
});

test("data on any other error is never sent", async () => {
  const r = await send(Object.assign(new Error("db"), { data: { password: "secret" } }));
  assert.equal(r.status, 500);
  assert.equal(r.body.data, null);
});
