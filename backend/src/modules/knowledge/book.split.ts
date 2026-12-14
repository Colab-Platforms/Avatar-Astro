/**
 * Splits an uploaded book (plain text or HTML) into numbered passages. It only cuts the text: nothing is written or
 * reworded, and no model is involved. Two common layouts are understood:
 *   leading  "12. The control of these ..."  (the numbered paragraph; what follows it is commentary)
 *   trailing "... endure them bravely. (14)" (the number closes the verse)
 * Devanagari lines just before a translation are kept as its original text.
 */
export interface BookVerse {
  chapter: number;
  verse: number;
  translation: string;
  originalText: string | null;
  commentary: string | null;
}

export interface SplitResult {
  layout: "leading" | "trailing";
  verses: BookVerse[];
  chapters: { chapter: number; verses: number; missing: number[] }[];
}

const DEVANAGARI = /[ऀ-ॿ]/;
const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh",
  "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth"];
const HEADING = "chapter|discourse|book|adhyaya?|part|canto";
const entities: Record<string, string> = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

/** Lines of the book, with blank lines kept as paragraph breaks and any web page markup removed. */
export function bookLines(input: string): string[] {
  let text = input.replace(/\r\n?/g, "\n");
  if (/<(html|body|p|div)\b/i.test(text)) {
    text = text
      .replace(/<(style|script|sup)\b[\s\S]*?<\/\1>/gi, "")
      .replace(/<ol class="references"[\s\S]*?<\/ol>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|tr|li|dd|h[1-6])>/gi, "\n\n")
      .replace(/<[^>]+>/g, "");
  }
  text = text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(\w+);/g, (m, name) => entities[name] ?? m)
    .replace(/[​-‏﻿]/g, "");
  // Project Gutenberg files carry a licence before and after the book itself.
  const start = /\*\*\* ?START OF[^\n]*\n/i.exec(text);
  if (start) text = text.slice(start.index + start[0].length);
  const end = text.search(/\*\*\* ?END OF/i);
  if (end >= 0) text = text.slice(0, end);
  return text.split("\n").map((l) => l.replace(/[ \t ]+/g, " ").trim());
}

const roman = (s: string): number => {
  const value: Record<string, number> = { i: 1, v: 5, x: 10, l: 50, c: 100 };
  const digits = [...s.toLowerCase()].map((c) => value[c]);
  return digits.reduce((sum, d, i) => sum + (d < (digits[i + 1] ?? 0) ? -d : d), 0);
};

/** The chapter number when a line is a chapter heading, otherwise null. */
export function chapterNumber(line: string): number | null {
  const numbered = new RegExp(`^(?:${HEADING})\\s+([ivxlc]+|\\d{1,3})\\b[.:]?(?:\\s*$|\\s*[-–—:])`, "i").exec(line);
  if (numbered) return /^\d+$/.test(numbered[1]) ? Number(numbered[1]) : roman(numbered[1]);
  const worded = new RegExp(`^(\\w+)\\s+(?:${HEADING})\\.?$`, "i").exec(line);
  const index = worded ? ORDINALS.indexOf(worded[1].toLowerCase()) : -1;
  return index >= 0 ? index + 1 : null;
}

const LEADING = /^(\d{1,3})\.\s+(\S.*)$/;
const TRAILING = /\((\d{1,3})\)\s*[.\]"'”’]*$/;

function splitTrailing(lines: string[]): BookVerse[] {
  const out: BookVerse[] = [];
  let chapter = 1, english: string[] = [], original: string[] = [];
  for (const line of lines) {
    if (!line) continue;
    const heading = chapterNumber(line);
    if (heading !== null) { chapter = heading; english = []; original = []; continue; }
    if (DEVANAGARI.test(line)) {
      if (english.length) { english = []; original = []; }
      original.push(line);
      continue;
    }
    // "Arjuna said:" introduces a verse; it is not part of its translation.
    if (/\bsaid\s*:$/i.test(line)) { english = []; continue; }
    english.push(line);
    const end = TRAILING.exec(line);
    if (!end) continue;
    out.push({
      chapter, verse: Number(end[1]),
      translation: english.join(" ").replace(/\s*\(\d{1,3}\)(\s*[.\]"'”’]*)$/, "$1").trim(),
      originalText: original.length ? original.join("\n") : null,
      commentary: null,
    });
    english = []; original = [];
  }
  return out;
}

function splitLeading(lines: string[]): BookVerse[] {
  const out: BookVerse[] = [];
  let chapter = 1, last = 0;
  let current: BookVerse | null = null;
  let inTranslation = false;
  let original: string[] = [];
  for (const line of lines) {
    if (!line) { inTranslation = false; continue; }
    const heading = chapterNumber(line);
    if (heading !== null) { chapter = heading; last = 0; current = null; original = []; continue; }
    if (DEVANAGARI.test(line)) { original.push(line); inTranslation = false; continue; }
    const m = LEADING.exec(line);
    // Numbers must follow on (a small gap is allowed), so numbered lists inside commentary are not taken for verses.
    if (m && Number(m[1]) > last && Number(m[1]) <= last + 3) {
      last = Number(m[1]);
      current = { chapter, verse: last, translation: m[2], originalText: original.length ? original.join("\n") : null, commentary: null };
      out.push(current);
      original = [];
      inTranslation = true;
    } else if (current && inTranslation) {
      current.translation += ` ${line}`;
    } else if (current) {
      current.commentary = current.commentary ? `${current.commentary} ${line}` : line;
    }
  }
  return out;
}

export function splitBook(input: string): SplitResult {
  const lines = bookLines(input);
  const trailing = splitTrailing(lines);
  const leading = splitLeading(lines);
  const layout = leading.length > trailing.length ? "leading" : "trailing";
  const seen = new Set<string>();
  // A contents page can repeat numbers; the first passage with a chapter and verse number is kept.
  const verses = (layout === "leading" ? leading : trailing).filter((v) => {
    const id = `${v.chapter}.${v.verse}`;
    if (!v.translation || !v.verse || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const chapters = [...new Set(verses.map((v) => v.chapter))].sort((a, b) => a - b).map((chapter) => {
    const numbers = new Set(verses.filter((v) => v.chapter === chapter).map((v) => v.verse));
    const missing: number[] = [];
    for (let n = 1; n < Math.max(...numbers); n++) if (!numbers.has(n)) missing.push(n);
    return { chapter, verses: numbers.size, missing };
  });
  return { layout, verses, chapters };
}
