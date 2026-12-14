import { test } from "node:test";
import assert from "node:assert/strict";
import { withKnowledge, type KbHit } from "../guru.service.js";
import { judgeMessages, parseJudged } from "../guru.relevance.js";
import { allowedReferences, buildGrounding, groundingPrompt } from "../guru.scripture.js";

const hit = (key: string, chapter: number, verse: number, text: string, title = "Bhagvad Gita Book"): KbHit => ({
  key, type: "PASSAGE", title: key, citation: `${title}, Chapter ${chapter}, Verse ${verse}`, meaning: text, translation: text, note: null,
});
// Search order: the broad one is closer in meaning, the direct one comes later.
const broad = hit("broad", 6, 5, "Let him raise the self by the Self.");
const direct = hit("direct", 16, 17, "Self-glorifying, filled with pride, they sacrifice for show.");
const search = async () => [broad, direct];
const question = "Why do people become arrogant about their spirituality?";
const base = () => buildGrounding(question, null, false);
const reply = (d: string[], r: string[]) => async () => JSON.stringify({ direct: d, related: r });

test("a directly relevant passage leads, even when a broader one is closer in search", async () => {
  const g = await withKnowledge(question, "en", base(), search, reply(["direct"], ["broad"]));
  assert.deepEqual(g.verses.map((v) => v.key), ["16.17", "6.5"]);
  assert.match(groundingPrompt(g), /first one is the closest/);
});

test("when passages are only loosely related, no verse number is offered", async () => {
  const g = await withKnowledge(question, "en", base(), search, reply([], ["broad"]));
  assert.deepEqual(allowedReferences(g), []);
  assert.equal(g.loose, true);
  assert.match(groundingPrompt(g), /No passage in our books speaks directly/);
  assert.doesNotMatch(groundingPrompt(g), /Chapter 6|build your advice/);
});

test("nothing relevant gives no passage, not a fallback from the built-in list", async () => {
  const g = await withKnowledge("work duty result", "en", buildGrounding("work duty result", null, false), search, reply([], []));
  assert.deepEqual([g.verses, g.teachings, g.loose], [[], undefined, true]);
});

test("a failed or unreadable check keeps the search order", async () => {
  for (const judge of [async () => "no idea", async () => { throw new Error("429"); }]) {
    const g = await withKnowledge(question, "en", base(), search, judge);
    assert.deepEqual(g.verses.map((v) => v.key), ["6.5", "16.17"]);
    assert.equal(g.loose, undefined);
  }
});

test("a verse stored twice is offered once, and the check reads many candidates from one book", async () => {
  let asked: { limit: number; perBook?: number } | undefined;
  const g = await withKnowledge(question, "en", base(), async (q) => {
    asked = q;
    return [hit("bg-6-5", 6, 5, "a", "Bhagavad Gita"), broad];
  }, reply(["bg-6-5", "broad"], []));
  assert.deepEqual(g.verses.map((v) => v.id), ["bg-6-5"]);
  assert.deepEqual([asked!.limit, asked!.perBook], [20, 20]);
});

test("a book titled with another spelling is still cited by verse number", async () => {
  const g = await withKnowledge(question, "en", base(), async () => [hit("a", 16, 17, "pride", "Bhagvad Geeta Book")]);
  assert.deepEqual(g.verses.map((v) => v.key), ["16.17"]);
});

test("the judge can only choose among the keys it was shown", () => {
  assert.deepEqual(parseJudged('{"direct":["[a]","invented"],"related":["a","b"]}', ["a", "b"]), { direct: ["a"], related: ["b"] });
  assert.equal(parseJudged('{"direct":"a"}', ["a"]), null);
  assert.match(judgeMessages("q", [{ key: "a", meaning: "label", translation: "own words" }])[1].content, /\[a\] own words/);
});
