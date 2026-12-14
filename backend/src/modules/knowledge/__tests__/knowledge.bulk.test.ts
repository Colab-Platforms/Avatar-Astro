import { test } from "node:test";
import assert from "node:assert/strict";
import { checkImport, holdReason } from "../knowledge.bulk.js";

const verse = (key: string, n: number, extra: object = {}) => ({
  key, type: "PASSAGE", title: key, citation: `Bhagavad Gita, Chapter 3, Verse ${n}`, originalText: "कर्म", meanings: { en: "Do your work without fear." }, ...extra,
});

test("good rows are kept, themed and given the source; bad rows are reported with their number", () => {
  const { valid, problems } = checkImport("gita", [
    verse("a", 1), verse("a", 2), verse("b", 1), verse("c", 3, { originalText: "" }), verse("d", 4, { meanings: {} }), verse("old", 5), verse("e", 9),
  ], new Set(["old"]), ["Bhagavad Gita, Chapter 3, Verse 9"]);
  assert.deepEqual(valid.map((v) => v.key), ["a"]);
  assert.equal(valid[0].sourceSlug, "gita");
  assert.ok(valid[0].themes.includes("work") && valid[0].themes.includes("fear"));
  assert.deepEqual(problems.map((p) => p.row), [2, 3, 4, 5, 6, 7]);
});

test("entries that would be useless or altered are held back from bulk publishing", () => {
  const ok = { type: "PASSAGE", themes: ["work"], originalText: "x", checksum: "c" };
  assert.equal(holdReason(ok, "c"), null);
  assert.equal(holdReason({ ...ok, themes: [] }, "c"), null);
  for (const bad of [{ type: "STORY", themes: [] }, { originalText: null }, { checksum: "other" }]) assert.ok(holdReason({ ...ok, ...bad }, "c"));
});
