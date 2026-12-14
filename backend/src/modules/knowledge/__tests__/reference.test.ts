import { test } from "node:test";
import assert from "node:assert/strict";
import { askedReferences } from "../../guru/guru.scripture.js";
import { referencedEntries } from "../reference.js";

test("a verse asked for by number is read in different wordings and languages", () => {
  const cases: [string, string[]][] = [
    ["what does Gita chapter 2 verse 47 say", ["2.47"]],
    ["explain BG 18.66", ["18.66"]],
    ["गीता के अध्याय ६ का श्लोक ५ बताओ", ["6.5"]],
    ["gita adhyay 4 shlok 7 ka matlab", ["4.7"]],
    ["verse 47 of chapter 2", ["2.47"]],
    ["2nd chapter 47th verse", ["2.47"]],
    ["அத்தியாயம் 2, ஸ்லோகம் 47", ["2.47"]],
    ["Gita 2.47 and then chapter 3 verse 5", ["3.5", "2.47"]],
    ["I slept 6.5 hours and scored 8.2 in chapter 3", []],
  ];
  for (const [question, want] of cases) assert.deepEqual(askedReferences(question), want, question);
});

test("only the asked Gita verse is picked, from the imported book first", () => {
  const e = (citation: string, translation: string | null = null) => ({ type: "PASSAGE", citation, translation });
  const book = e("Bhagvad Gita Book, Chapter 2, Verse 4", "t");
  const entries = [e("Bhagavad Gita, Chapter 2, Verse 4"), e("Bhagvad Gita Book, Chapter 2, Verse 47", "t"), book, e("Yoga Sutras, Chapter 2, Verse 4", "t")];
  assert.deepEqual(referencedEntries(entries, ["2.4"]), [book]);
  assert.deepEqual(referencedEntries(entries, ["9.9"]), []);
});
