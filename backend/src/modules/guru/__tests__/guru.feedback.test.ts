import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_BOOST, parseFeedback, passageBoosts } from "../guru.feedback.js";

test("message text is kept only with a thumbs down, and keys are checked", () => {
  assert.equal(typeof parseFeedback({ rating: 5 }), "string");
  const up = parseFeedback({ rating: 1, question: "q", reply: "r", reason: "wrong", keys: ["bg-2-47", "bg-2-47", "<x>"] });
  assert.deepEqual(up, { rating: 1, reason: null, keys: ["bg-2-47"], question: null, reply: null });
  const down = parseFeedback({ rating: -1, question: "q", reason: "wrong" });
  assert.deepEqual(down, { rating: -1, reason: "wrong", keys: [], question: "q", reply: null });
});

test("a passage moves only after five users, each counted once", () => {
  const row = (userId: string, rating: number) => ({ userId, rating, keys: ["bg-2-47"] });
  assert.equal(passageBoosts(Array.from({ length: 9 }, () => row("same", -1))).size, 0);
  const five = ["a", "b", "c", "d", "e"].map((u) => row(u, -1));
  assert.equal(passageBoosts(five).get("bg-2-47"), -MAX_BOOST);
});
