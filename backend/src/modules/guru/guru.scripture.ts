import { SHLOKAS } from "./shlokaCatalog.js";
import { calendarFacts, type TodayCalendar } from "./guru.calendar.js";

/**
 * What Divya Margdarshak is allowed to quote.
 *
 * Verses come ONLY from the project's curated catalog (`shlokaCatalog.ts`), where the text, translation and
 * reference of each verse are stored together, so a verse is never recalled from a model's memory.
 * Stories come from a short fixed list of well-known Bhagavata Purana stories, retold in a few plain
 * sentences with no verse or canto numbers. The model may use only what is handed to it here, and a reply
 * that cites a chapter or verse that was not handed over is refused (see `findUnverifiedReferences`).
 */

export interface VerifiedVerse {
  id: string;
  /** The reference exactly as stored, e.g. "Chapter 2, Verse 47". */
  reference: string;
  /** "chapter.verse", used to check what a reply cites. */
  key: string;
  meaning: string;
  context: string;
  themes: string[];
}

const toKey = (reference: string): string => {
  const m = /chapter\s*(\d+)\D+verse\s*(\d+)/i.exec(reference);
  return m ? `${m[1]}.${m[2]}` : "";
};

/** The Bhagavad Gita verses from the curated catalog. */
export const GITA_VERSES: VerifiedVerse[] = SHLOKAS.filter((s) => s.source === "Bhagavad Gita").map((s) => ({
  id: s.id, reference: s.reference, key: toKey(s.reference), meaning: s.meaning, context: s.context, themes: s.themes,
}));

export interface BhagavataStory {
  id: string;
  title: string;
  /** A short retelling in plain words. It carries no verse, canto or chapter numbers on purpose. */
  summary: string;
  lesson: string;
  /** Words in the user's message that make this story relevant. */
  cues: string[];
}

export const BHAGAVATA_STORIES: BhagavataStory[] = [
  {
    id: "prahlada", title: "Prahlada",
    summary: "Prahlada was a young boy who loved Lord Vishnu. His father, the king, did not like this and tried to stop him many times. Prahlada stayed calm, kept his faith, and was not afraid.",
    lesson: "Faith and calmness can give us courage, even when people around us do not agree.",
    cues: ["fear", "afraid", "scared", "faith", "trust", "bully", "pressure", "opposes", "against me", "courage", "brave"],
  },
  {
    id: "dhruva", title: "Dhruva",
    summary: "Dhruva was a small prince who felt ignored and wished to be close to his father. His mother told him to turn to God. He went to the forest and prayed with a firm mind, and he became known for his steady determination.",
    lesson: "A steady mind and patient effort can take a person very far, even from a hard start.",
    cues: ["determination", "goal", "dream", "giving up", "give up", "focus", "ignored", "neglected", "unloved", "patience", "ambition"],
  },
  {
    id: "sudama", title: "Sudama and Krishna",
    summary: "Sudama was a poor friend of Krishna from childhood. He visited Krishna with only a small gift of flattened rice. Krishna welcomed him with great love and happily accepted it. Sudama did not ask for anything.",
    lesson: "Love and a sincere heart matter more than how big a gift is.",
    cues: ["poor", "money", "friend", "friendship", "humble", "gift", "gratitude", "grateful", "simple", "sincere"],
  },
  {
    id: "gajendra", title: "Gajendra the elephant",
    summary: "Gajendra, a strong elephant, was caught by a crocodile and could not free himself. When his own strength was not enough, he prayed with a full heart, and Lord Vishnu came to help him.",
    lesson: "It is fine to ask for help when we cannot manage alone, and prayer can give us hope.",
    cues: ["helpless", "stuck", "trapped", "surrender", "pray", "prayer", "overwhelmed", "hopeless", "cannot cope", "can't cope", "addiction"],
  },
];

/** Lower-case words with a plural "s" removed, so "exams" and "exam", "results" and "result" match. */
const norm = (s: string): string => s.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)).join(" ");
const words = (s: string): string => ` ${norm(s)} `;
const hit = (text: string, cue: string): boolean => text.includes(` ${norm(cue)} `);

/** The best matching verified verses for what the user wrote (none when nothing fits: nothing is forced). */
export function matchVerses(question: string, limit = 1): VerifiedVerse[] {
  const q = words(question);
  return GITA_VERSES.map((v) => ({ v, score: v.themes.filter((t) => hit(q, t)).length }))
    .filter((x) => x.score > 0 && x.v.key)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.v);
}

/** At most one matching story, and only when at least two of its cue words appear: one common word alone is not enough. */
export function matchStory(question: string): BhagavataStory | null {
  const q = words(question);
  const scored = BHAGAVATA_STORIES.map((s) => ({ s, score: s.cues.filter((c) => hit(q, c)).length })).filter((x) => x.score >= 2);
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.s ?? null;
}

/** True when the question is about the Hindu calendar, so the verified calendar is fetched. Not forced on other questions. */
export function wantsCalendar(question: string): boolean {
  return /\b(tithi|nakshatra|panchang|panchangam|paksha|yoga today|karana|ekadashi|amavasya|purnima|pournami|poornima|festival|muhurat|muhurta|auspicious|shubh|subh|aaj ka din|today'?s (date|day|calendar)|hindu calendar|hindu date|which day is today|what day is today)\b/i.test(question);
}

export interface Teaching {
  key?: string;
  book: string;
  meaning: string;
}

export interface Grounding {
  verses: VerifiedVerse[];
  /** Passages from other published books. They are named by book only, never by number. */
  teachings?: Teaching[];
  story: BhagavataStory | null;
  /** The relevance check found no passage that speaks directly to the question. */
  loose?: boolean;
  /** Only set when the user asked about the calendar. */
  calendar: TodayCalendar | null;
  calendarAsked: boolean;
}

/** The most verses handed to the guide for one question; weaker matches add length without helping. */
export const MAX_VERSES = 3;

export function buildGrounding(question: string, calendar: TodayCalendar | null, calendarAsked = wantsCalendar(question)): Grounding {
  return { verses: matchVerses(question, MAX_VERSES), story: matchStory(question), calendar: calendarAsked ? calendar : null, calendarAsked };
}

/** The references (as "chapter.verse") a reply may cite. */
export const allowedReferences = (g: Grounding): string[] => g.verses.map((v) => v.key);

/** The instruction block sent with the question: only verified material, and the rules for using it. */
export function groundingPrompt(g: Grounding): string {
  const parts: string[] = [];
  if (g.verses.length) {
    parts.push(
      `Verified Bhagavad Gita verse${g.verses.length > 1 ? "s" : ""} you may use (references and meanings are checked; do not change them):\n` +
        g.verses.map((v) => `- Bhagavad Gita, ${v.reference}: ${v.meaning} (${v.context})`).join("\n") +
        `\nThe first one is the closest to their question: use it as the main one, and another only as support. Use only those that really fit; one is often enough. For each you use, write its full reference in the reply language (Bhagavad Gita, then the words for chapter and verse, each with its number in digits), never the short form such as 6.5 and never a number spelled out in words, and explain it in simple words.`,
    );
  }
  if (g.loose) {
    parts.push(
      `No passage in our books speaks directly to this question. Do not assign it a verse, and do not say any book or "the Gita" answers it. Answer in your own words; if they ask what scripture says, tell them honestly that you do not have a passage directly about it.` +
        (g.teachings?.length ? ` These are only loosely related; mention an idea only as a related thought, or ignore them:\n${g.teachings.map((t) => `- ${t.meaning}`).join("\n")}` : ""),
    );
  } else if (g.teachings?.length) {
    parts.push(
      `Teachings from other books you may use (checked). You may name the book, but never give a chapter, verse or sutra number for these:\n` +
        g.teachings.map((t) => `- ${t.book}: ${t.meaning}`).join("\n"),
    );
  }
  if (g.story) {
    parts.push(
      `A well-known Bhagavata story you may retell in 2 or 3 simple sentences, only if it truly fits their situation; otherwise leave it out (do not add details, and do not give any verse or canto number):\n- ${g.story.title}: ${g.story.summary} Lesson: ${g.story.lesson}`,
    );
  }
  if (g.calendarAsked) {
    parts.push(
      g.calendar
        ? `The user asked about the Hindu calendar. Today's calendar was calculated by our calendar service for ${g.calendar.place}. Use only these facts and add no other calendar fact:\n${calendarFacts(g.calendar).map((f) => `- ${f.label}: ${f.value}`).join("\n")}\nFestivals and auspicious timings are NOT available: if asked, say you do not have them.`
        : `The user asked about the Hindu calendar, but the calendar service is not available right now. Say so honestly. Do not state any tithi, nakshatra, yoga, karana, festival or auspicious time.`,
    );
  }
  // The base prompt already forbids invented verses and calendar facts; this block only says what was supplied.
  if (!parts.length) return "";
  if (!g.loose && (g.verses.length || g.teachings?.length)) {
    parts.push(
      `When a teaching above fits their latest message, build your advice on it: say its idea in your own simple words, applied to their situation. Naming the book or verse is not needed every time. If none fits, ignore them all and never stretch one to fit. Say a verse or book says only what its text above says; keep your own advice clearly yours.`,
    );
  }
  if (g.story || g.calendarAsked) parts.push(`The story and calendar facts are optional: use them only if they directly answer their latest message.`);
  return parts.join("\n\n");
}

/**
 * Words that introduce a scripture reference, in all ten languages (and the Latin spellings people use): Gita, Bhagavata, Kural, Veda,
 * Upanishad, Purana, shloka/verse, chapter. A number pair after one of these is judged as a chapter and verse.
 */
const SCRIPTURE_WORDS =
  "gita|bhagavad|bhagwad|bhagavata|bhagwat|kural|thirukkural|veda|upanishad|purana|sutra|verse|shloka|sloka|chapter|adhyay|canto|skandha" +
  "|गीता|भगवद|भागवत|कुरल|वेद|उपनिषद|पुराण|सूत्र|श्लोक|अध्याय|स्कंध" + // Hindi, Marathi
  "|கீதை|பகவத்|குறள்|திருக்குறள்|வேதம்|உபநிடதம்|புராணம்|சூத்திரம்|ஸ்லோகம்|சுலோகம்|அத்தியாயம்" + // Tamil
  "|గీత|భగవద్|కురళ్|వేదం|ఉపనిషత్|పురాణం|సూత్రం|శ్లోకం|అధ్యాయం" + // Telugu
  "|ગીતા|ભગવદ્|ભાગવત|કુરલ|વેદ|ઉપનિષદ|પુરાણ|સૂત્ર|શ્લોક|અધ્યાય" + // Gujarati
  "|গীতা|ভগবদ্|ভাগবত|কুরল|বেদ|উপনিষদ|পুরাণ|সূত্র|শ্লোক|অধ্যায়" + // Bengali
  "|ಗೀತೆ|ಗೀತಾ|ಭಗವದ್|ಕುರಲ್|ವೇದ|ಉಪನಿಷತ್|ಪುರಾಣ|ಸೂತ್ರ|ಶ್ಲೋಕ|ಅಧ್ಯಾಯ" + // Kannada
  "|ഗീത|ഭഗവദ്|കുറൾ|വേദം|ഉപനിഷത്|പുരാണം|സൂത്രം|ശ്ലോകം|അധ്യായം" + // Malayalam
  "|ਗੀਤਾ|ਭਗਵਦ|ਕੁਰਲ|ਵੇਦ|ਉਪਨਿਸ਼ਦ|ਪੁਰਾਣ|ਸੂਤਰ|ਸ਼ਲੋਕ|ਅਧਿਆਇ";
const CONTEXT = new RegExp(`(${SCRIPTURE_WORDS})`, "iu");
const CHAPTER_WORDS = "chapter|adhyay|adhyaya|अध्याय|அத்தியாயம்|అధ్యాయం|અધ્યાય|অধ্যায়|ಅಧ್ಯಾಯ|അധ്യായം|ਅਧਿਆਇ";
const VERSE_WORDS = "verse|verses|shloka|sloka|श्लोक|ஸ்லோகம்|சுலோகம்|శ్లోకం|શ્લોક|শ্লোক|ಶ್ಲೋಕ|ശ്ലോകം|ਸ਼ਲੋਕ";

/** Devanagari, Bengali, Gurmukhi, Gujarati, Tamil, Telugu, Kannada and Malayalam digits as 0-9, so "६.१७" is checked like "6.17". */
const INDIC_ZERO = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];
const toAsciiDigits = (s: string): string =>
  s.replace(/[\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F]/g, (d) => {
    const code = d.charCodeAt(0);
    const zero = INDIC_ZERO.find((z) => code >= z && code <= z + 9)!;
    return String(code - zero);
  });

/**
 * Chapter/verse numbers that a reply cites but that were not handed to it. A reply with any of these is refused,
 * so an invented or misremembered reference never reaches the user.
 */
export function findUnverifiedReferences(input: string, allowed: string[]): string[] {
  const text = toAsciiDigits(input);
  const ok = new Set(allowed);
  const okChapters = new Set(allowed.map((k) => k.split(".")[0]));
  const okVerses = new Set(allowed.map((k) => k.split(".")[1]));
  const bad: string[] = [];
  const judged: [number, number][] = []; // spans already judged as a full "Chapter M, Verse N"
  const inJudged = (i: number) => judged.some(([a, b]) => i >= a && i < b);

  for (const m of text.matchAll(new RegExp(`(?:${CHAPTER_WORDS})\\s*(\\d{1,2})\\s*[,;:\\-–]?\\s*(?:and\\s*)?(?:${VERSE_WORDS})\\s*(\\d{1,3})`, "giu"))) {
    judged.push([m.index ?? 0, (m.index ?? 0) + m[0].length]);
    if (!ok.has(`${m[1]}.${m[2]}`)) bad.push(`Chapter ${m[1]}, Verse ${m[2]}`);
  }
  for (const m of text.matchAll(/(\d{1,2})\s*[.:]\s*(\d{1,3})\b/g)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 40), m.index ?? 0);
    if (!inJudged(m.index ?? 0) && CONTEXT.test(before) && !ok.has(`${m[1]}.${m[2]}`)) bad.push(`${m[1]}.${m[2]}`);
  }
  // (\b does not work next to Indic letters, so these use the word lists with a plain "not followed by another digit".)
  for (const m of text.matchAll(new RegExp(`(?:${CHAPTER_WORDS})\\s*(\\d{1,2})(?!\\d)(?!\\s*[,;:\\-–]?\\s*(?:and\\s*)?(?:${VERSE_WORDS}))`, "giu"))) {
    if (!inJudged(m.index ?? 0) && !okChapters.has(m[1])) bad.push(`Chapter ${m[1]}`);
  }
  for (const m of text.matchAll(new RegExp(`(?:${VERSE_WORDS})\\s*(\\d{1,3})(?!\\d)`, "giu"))) {
    if (!inJudged(m.index ?? 0) && !okVerses.has(m[1])) bad.push(`Verse ${m[1]}`);
  }
  for (const m of text.matchAll(/\b(?:canto|skandha)\s*(\d{1,2})\b/gi)) bad.push(`Canto ${m[1]}`);
  return [...new Set(bad)];
}

/** "Bhagavad Gita, Chapter N, Verse M" in each reply language. */
const FULL_REFERENCE: Record<string, (c: string, v: string) => string> = {
  en: (c, v) => `Bhagavad Gita, Chapter ${c}, Verse ${v}`,
  hi: (c, v) => `भगवद् गीता, अध्याय ${c}, श्लोक ${v}`,
  mr: (c, v) => `भगवद्गीता, अध्याय ${c}, श्लोक ${v}`,
  bn: (c, v) => `ভগবদ্গীতা, অধ্যায় ${c}, শ্লোক ${v}`,
  gu: (c, v) => `ભગવદ્ ગીતા, અધ્યાય ${c}, શ્લોક ${v}`,
  kn: (c, v) => `ಭಗವದ್ಗೀತೆ, ಅಧ್ಯಾಯ ${c}, ಶ್ಲೋಕ ${v}`,
  ml: (c, v) => `ഭഗവദ്ഗീത, അധ്യായം ${c}, ശ്ലോകം ${v}`,
  pa: (c, v) => `ਭਗਵਦ ਗੀਤਾ, ਅਧਿਆਇ ${c}, ਸ਼ਲੋਕ ${v}`,
  ta: (c, v) => `பகவத் கீதை, அத்தியாயம் ${c}, ஸ்லோகம் ${v}`,
  te: (c, v) => `భగవద్గీత, అధ్యాయం ${c}, శ్లోకం ${v}`,
};

/**
 * Writes out short verse references ("(6.5)", "Gita 6.5") in full. Only for verses the reply was given, and only in
 * brackets or after "Gita", so a number such as "6.5 hours" is never touched.
 */
export function expandShortReferences(text: string, allowed: string[], language: string): string {
  const full = FULL_REFERENCE[language] ?? FULL_REFERENCE.en;
  const ok = new Set(allowed);
  return text
    .replace(/\(\s*(?:(?:Bhagavad\s+Gita|Gita|BG)[\s,]*)?(\d{1,2})\s*[.:]\s*(\d{1,3})\s*\)/gi, (m, c, v) => (ok.has(`${c}.${v}`) ? `(${full(c, v)})` : m))
    .replace(/\b(?:Bhagavad\s+Gita|Gita|BG)[\s,]+(\d{1,2})\s*[.:]\s*(\d{1,3})\b/gi, (m, c, v) => (ok.has(`${c}.${v}`) ? full(c, v) : m));
}

/** Verses the person asks for by number, as "chapter.verse", in any reply language. The last one mentioned comes first. */
export function askedReferences(input: string): string[] {
  const text = toAsciiDigits(input);
  const chapter = `(?:${CHAPTER_WORDS}|ch\\.)`;
  const verse = `(?:${VERSE_WORDS}|shlok|slok)`;
  // "अध्याय 6 का श्लोक 5", "chapter 2, verse 47", "verse 47 of chapter 2", "2nd chapter 47th verse".
  const gap = "[\\s,;:.\\-–]*(?:(?:का|के|की|ka|ke|ki|of|and|in|में|चा|ના|ની|নং)\\s+)?";
  const nth = "(?:st|nd|rd|th)?";
  const found: [number, string][] = [];
  const add = (pattern: string, c: number, v: number) => {
    for (const m of text.matchAll(new RegExp(pattern, "giu"))) found.push([m.index ?? 0, `${Number(m[c])}.${Number(m[v])}`]);
  };
  add(`${chapter}\\s*(\\d{1,2})${gap}${verse}\\s*(\\d{1,3})`, 1, 2);
  add(`${verse}\\s*(\\d{1,3})${gap}${chapter}\\s*(\\d{1,2})`, 2, 1);
  add(`(\\d{1,2})${nth}\\s+${chapter}${gap}(\\d{1,3})${nth}\\s+${verse}`, 1, 2);
  // A bare "2.47" counts only just after the word Gita, so "6.5 hours" is never read as a verse.
  for (const m of text.matchAll(/(\d{1,2})\s*[.:]\s*(\d{1,3})(?!\d)/g)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0);
    if (/gita|geeta|\bbg\b|गीता|கீதை|గీత|ગીતા|গীতা|ಗೀತೆ|ഗീത|ਗੀਤਾ/i.test(before)) found.push([m.index ?? 0, `${Number(m[1])}.${Number(m[2])}`]);
  }
  return [...new Set(found.sort((a, b) => b[0] - a[0]).map((x) => x[1]))].slice(0, 3);
}
