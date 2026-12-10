import { test } from "node:test";
import assert from "node:assert/strict";
import { parseRejection } from "../knowledge.reports.js";

test("a refused reply is counted by feature and reason code only", () => {
  assert.deepEqual(parseRejection({ feature: "guru", reason: "unverified-reference", reply: "private" }), { feature: "guru", reason: "unverified-reference" });
  assert.equal(parseRejection({ feature: "guru", reason: "I said something private" }), null);
  assert.equal(parseRejection({ feature: "unknown", reason: "x" }), null);
  assert.equal(parseRejection(undefined), null);
});
