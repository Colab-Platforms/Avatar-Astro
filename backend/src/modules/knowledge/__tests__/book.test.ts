import { test } from "node:test";
import assert from "node:assert/strict";
import { chapterNumber, splitBook } from "../book.split.js";
import { parseLabels } from "../book.enrich.js";
import { holdReason } from "../knowledge.bulk.js";
import { entryText } from "../embeddings.js";
import { verseGaps } from "../book.admin.route.js";

test("chapter headings are read as numbers, ordinals or roman numerals", () => {
  assert.equal(chapterNumber("BOOK IV"), 4);
  assert.equal(chapterNumber("SECOND DISCOURSE."), 2);
  assert.equal(chapterNumber("Chapter 12"), 12);
  assert.equal(chapterNumber("The book of the soul"), null);
});

test("numbered paragraphs are verses and what follows is commentary", () => {
  const { layout, verses, chapters } = splitBook(
    "BOOK I\n\n1. Here follows instruction\nin union.\n\nSome commentary.\n\n2. Union is gained through control.\n\n4. The fourth.\n\nBOOK II\n\n1. A practice.\n",
  );
  assert.equal(layout, "leading");
  assert.equal(verses[0].translation, "Here follows instruction in union.");
  assert.equal(verses[0].commentary, "Some commentary.");
  assert.deepEqual(chapters, [{ chapter: 1, verses: 3, missing: [3] }, { chapter: 2, verses: 1, missing: [] }]);
});

test("closing numbers end a verse and Sanskrit before it is kept", () => {
  const { layout, verses } = splitBook("<div><p>SECOND DISCOURSE.</p><p>सञ्जय उवाच ।<br>तं तथा ॥ १ ॥<br>Sanjaya said:<br>To him thus, he spake: (1)</p><p>Endure them bravely. (2)</p></div>");
  assert.equal(layout, "trailing");
  assert.deepEqual(verses.map((v) => [v.chapter, v.verse, v.translation]), [[2, 1, "To him thus, he spake:"], [2, 2, "Endure them bravely."]]);
  assert.match(verses[0].originalText!, /तं तथा/);
  assert.equal(verses[1].originalText, null);
});

test("only complete labels with known themes are accepted", () => {
  const asked = ["a", "b"].map((key) => ({ key, citation: null, translation: "t", commentary: null }));
  const raw = JSON.stringify({ items: [
    { key: "a", meaning: "Do your work.", themes: ["work", "nonsense"], situations: ["exam result"] },
    { key: "b", meaning: "", themes: ["work"], situations: ["x"] },
    { key: "z", meaning: "m", themes: ["work"], situations: ["x"] },
  ] });
  assert.deepEqual(parseLabels(raw, asked), [{ key: "a", meaning: "Do your work.", themes: ["work"], situations: ["exam result"] }]);
  assert.deepEqual(parseLabels("not json", asked), []);
});

test("themes are optional for a passage but its text and checksum are not", () => {
  const entry = { type: "PASSAGE", themes: [], originalText: "श्लोक", translation: "t", checksum: "x" };
  assert.equal(holdReason(entry, "x"), null);
  assert.match(holdReason(entry, "y")!, /checksum/);
  assert.equal(holdReason({ ...entry, originalText: null, translation: null, checksum: null }, null), "No original text.");
  assert.match(holdReason({ ...entry, type: "STORY" }, "x")!, /No themes/);
});

test("an unlabelled passage is searched by its own words, and labels do not replace them", () => {
  const bare = { title: "t", citation: "c", translation: "Do your duty.", meanings: { en: "Do your duty." }, note: null, themes: [], situations: [] };
  assert.equal(entryText(bare), "t\nc\nDo your duty.");
  assert.match(entryText({ ...bare, meanings: { en: "Work without worry." }, themes: ["work"] }), /Do your duty\.\nWork without worry\.\nwork/);
});

test("skipped verses and chapters are reported", () => {
  const cite = (c: number, v: number) => `Bhagavad Gita, Chapter ${c}, Verse ${v}`;
  assert.deepEqual(verseGaps([cite(1, 1), cite(1, 3), cite(3, 1), null]), ["1.2", "chapter 2"]);
  assert.deepEqual(verseGaps([]), []);
});

test("a book verse with a translation but no original text can be published", () => {
  const entry = { type: "PASSAGE", themes: ["work"], originalText: null, translation: "t", checksum: null };
  assert.equal(holdReason(entry, null), null);
  assert.equal(holdReason({ ...entry, translation: null }, null), "No original text.");
});
