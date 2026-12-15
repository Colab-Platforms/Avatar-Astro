import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { classifyThemes } from "../themes.js";
import { rankEntries, rankHybrid } from "../search.js";
import { embedQuery, embedTexts } from "../embeddings.js";
import { KbValidationError, checkStatusChange, checksumOf, parseEntryInput } from "../knowledge.rules.js";

test("the same theme is found in English, Hinglish and Hindi", () => {
  for (const q of ["I am afraid", "mujhe dar lagta hai", "मुझे डर लगता है"]) assert.ok(classifyThemes(q).includes("fear"), q);
  assert.deepEqual(classifyThemes("what a lovely blue sky"), []);
  assert.ok(!classifyThemes("that man is tall").includes("mind"));
});

test("search returns only fitting entries, and astro rules only for their own chart fact", () => {
  const entries = [
    { key: "v-fear", type: "PASSAGE", themes: ["fear"], factKey: null },
    { key: "v-money", type: "PASSAGE", themes: ["money"], factKey: null },
    { key: "r-saturn", type: "ASTRO_RULE", themes: ["fear"], factKey: "planet:saturn:house:7" },
  ];
  assert.deepEqual(rankEntries(entries, "I am scared").map((e) => e.key), ["v-fear"]);
  assert.deepEqual(rankEntries(entries, "I am scared", ["planet:saturn:house:7"]).map((e) => e.key), ["r-saturn", "v-fear"]);
  assert.deepEqual(rankEntries(entries, "blue sky"), []);
});

test("publishing needs a reviewer and a source licence", () => {
  assert.throws(() => checkStatusChange("PUBLISHED", "", "CC0"), KbValidationError);
  assert.throws(() => checkStatusChange("PUBLISHED", "A Reviewer", null), KbValidationError);
  assert.deepEqual(checkStatusChange("PUBLISHED", "A Reviewer", "CC0"), { status: "PUBLISHED", reviewedBy: "A Reviewer" });
  assert.deepEqual(checkStatusChange("DRAFT", "A Reviewer", null), { status: "DRAFT", reviewedBy: null });
});

test("an entry needs a source, an English meaning and known themes", () => {
  const ok = { key: "bg-1-1", type: "PASSAGE", sourceSlug: "gita", title: "t", meanings: { en: "m" }, themes: ["fear"] };
  assert.equal(parseEntryInput(ok).key, "bg-1-1");
  for (const broken of [{ sourceSlug: "" }, { meanings: {} }, { themes: ["nope"] }, { key: "Bad Key" }]) {
    assert.throws(() => parseEntryInput({ ...ok, ...broken }), KbValidationError);
  }
});

test("seed data is complete and checksums are stable", () => {
  const data = JSON.parse(readFileSync(new URL("../../../../prisma/seeds/data/knowledge.json", import.meta.url), "utf8"));
  assert.equal(new Set(data.verses.map((v: { id: string }) => v.id)).size, data.verses.length);
  for (const v of data.verses) assert.ok(v.devanagari && v.transliteration && v.meaning && classifyThemes(v.themes.join(", ")).length, v.id);
  assert.equal(checksumOf("कर्म"), checksumOf("कर्म"));
  assert.equal(checksumOf(null), null);
});

test("search by meaning ranks close entries first, ignores far ones and falls back to themes", () => {
  const e = (key: string, embedding: number[], themes: string[] = [], type = "PASSAGE") => ({ key, type, themes, factKey: null, embedding, embeddingModel: "m" });
  const entries = [e("near", [1, 0.1]), e("far", [0, 1]), e("themed", [0, 1], ["fear"]), e("rule", [1, 0], [], "ASTRO_RULE")];
  assert.deepEqual(rankHybrid(entries, "I am scared", [1, 0], "m", 0.5).map((x) => x.key), ["near"]);
  assert.deepEqual(rankHybrid(entries, "I am scared", null, "m", 0.5).map((x) => x.key), ["themed"]);
  assert.deepEqual(rankHybrid(entries, "blue sky", [1, 0], "other-model", 0.5), []);
});

test("unlabelled passages are found by meaning, and a shared theme only lifts a close one", () => {
  const e = (key: string, embedding: number[], themes: string[] = []) => ({ key, type: "PASSAGE", themes, factKey: null, embedding, embeddingModel: "m" });
  const keys = (entries: ReturnType<typeof e>[]) => rankHybrid(entries, "I am scared", [1, 0], "m", 0.5).map((x) => x.key);
  assert.deepEqual(keys([e("bare", [1, 0.1])]), ["bare"]);
  assert.deepEqual(keys([e("bare", [1, 0.3]), e("themed", [1, 0.35], ["fear"])]), ["themed", "bare"]);
  assert.deepEqual(keys([e("bare", [1, 0.1]), e("themed", [1, 1], ["fear"])]), ["bare", "themed"]);
  assert.deepEqual(keys([e("bare", [1, 0.1]), e("themed", [0, 1], ["fear"])]), ["bare"]);
});

test("no book takes more than three places, and theme ties go to the closer passage", () => {
  const e = (key: string, sourceId: string, embedding: number[], themes: string[] = []) =>
    ({ key, sourceId, type: "PASSAGE", themes, factKey: null, embedding, embeddingModel: "m" });
  const big = [1, 2, 3, 4, 5].map((n) => e(`big-${n}`, "big", [1, n / 100]));
  const other = e("small-1", "small", [1, 0.5]);
  assert.deepEqual(rankHybrid([...big, other], "blue sky", [1, 0], "m", 0.5, [], 5).map((x) => x.key), ["big-1", "big-2", "big-3", "small-1"]);
  // Nothing is close enough: theme matches are used, the closer one first although its key sorts last.
  const themed = [e("a", "x", [0.1, 1], ["fear"]), e("z", "x", [0.4, 1], ["fear"])];
  assert.deepEqual(rankHybrid(themed, "I am scared", [1, 0], "m", 0.9).map((x) => x.key), ["z", "a"]);
});

test("embeddings are off unless switched on, so nothing is sent", async () => {
  delete process.env.KB_EMBEDDINGS;
  assert.equal(await embedTexts(["x"]), null);
  assert.equal(await embedQuery("x"), null);
});

test("a switched-on request is read in order and a bad reply gives null", async () => {
  const real = globalThis.fetch;
  process.env.KB_EMBEDDINGS = "on";
  process.env.OPENROUTER_API_KEY = "test-key";
  try {
    globalThis.fetch = (async () => new Response(JSON.stringify({ data: [{ index: 1, embedding: [2] }, { index: 0, embedding: [1] }] }))) as typeof fetch;
    assert.deepEqual(await embedTexts(["a", "b"]), [[1], [2]]);
    globalThis.fetch = (async () => new Response("{}", { status: 402 })) as typeof fetch;
    assert.equal(await embedTexts(["a"]), null);
  } finally {
    globalThis.fetch = real;
    delete process.env.KB_EMBEDDINGS;
    delete process.env.OPENROUTER_API_KEY;
  }
});
