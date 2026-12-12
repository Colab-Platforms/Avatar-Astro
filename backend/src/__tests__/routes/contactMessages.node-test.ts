import assert from "node:assert/strict";
import { test } from "node:test";
import type { AddressInfo } from "node:net";
import express from "express";
import { createListContactMessages } from "../../modules/admin/contactMessages.js";

test("admin contact messages reject invalid pages and return bounded pages", async (t) => {
  const rows = Array.from({ length: 21 }, (_, id) => ({ id: String(id) }));
  const find = t.mock.fn(async (_skip: number) => rows);
  const app = express();
  app.get("/contact-messages", createListContactMessages(find));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const url = "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/contact-messages?page=";
  assert.equal((await fetch(url + "0")).status, 400);
  assert.equal(find.mock.callCount(), 0);
  const response = await fetch(url + "2");
  assert.equal(response.status, 200);
  assert.equal(find.mock.calls[0].arguments[0], 20);
  const body = await response.json();
  assert.deepEqual(body.data, { items: rows.slice(0, 20), hasMore: true });
});
