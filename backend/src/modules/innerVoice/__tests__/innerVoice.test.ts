import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { answerKarma, buildKarmaPrompt, checkKarmaAnswer, parseKarmaRequest, type KarmaDeps } from "../karma.service.js";
import { answerShloka, buildShlokaPrompt, parseShlokaReply, parseShlokaRequest, type ShlokaDeps } from "../shloka.service.js";
import { answerVoice, parseVoiceRequest, VOICE_SYSTEM_PROMPT, type VoiceDeps } from "../voice.service.js";
import { SHLOKAS } from "../../guru/shlokaCatalog.js";
import type { TodayCalendar } from "../../guru/guru.calendar.js";

const CALENDAR: TodayCalendar = {
  date: "2026-11-02",
  place: "New Delhi, India",
  timezone: "Asia/Kolkata",
  reckonedAtLocal: "2026-11-02 17:46",
  vara: "Monday",
  paksha: "Krishna",
  masa: "Ashvina",
  tithi: { name: "Navami", numberInPaksha: 9, endsAtLocal: "Tue, 3 Nov 2026, 11:55" },
  nakshatra: { name: "Ashlesha", pada: 3 },
  yoga: "Shukla",
  karana: "Taitila",
  sunrise: "06:33",
  sunset: "17:35",
  festivals: null,
  notes: [],
};

const GOOD_KARMA = {
  thought: "Small habits shape how we feel.",
  action: "Say thank you to one person today.",
  remember: "You can begin again any time.",
};
const HI_KARMA = {
  thought: "छोटी आदतें हमारे मन को शांत करती हैं।",
  action: "आज किसी एक व्यक्ति को धन्यवाद कहें।",
  remember: "आप फिर से शुरू कर सकते हैं।",
};

describe("karma.service", () => {
  it("builds a prompt with verified calendar background and forbids naming calendar terms", () => {
    const p = buildKarmaPrompt(CALENDAR, "en");
    assert.match(p, /- Tithi: Navami/);
    assert.match(p, /- Nakshatra: Ashlesha/);
    assert.match(p, /do NOT name any of it in your reply/);
    assert.match(p, /dark half \(the Moon grows smaller each night\)/);

    const noCal = buildKarmaPrompt(null, "en");
    assert.match(noCal, /not available right now/);
    assert.doesNotMatch(noCal, /- Tithi:/);
  });

  it("refuses calendar terms (English, Hinglish, Hindi) and scripture references", () => {
    for (const thought of ["Today is Ekadashi.", "Navami is good.", "On Monday begin.", "Aaj Somvar hai.", "See 2.47 for help.", "As the Gita says"]) {
      assert.equal(checkKarmaAnswer(JSON.stringify({ ...GOOD_KARMA, thought }), "en").answer, null, thought);
    }
    assert.equal(checkKarmaAnswer(JSON.stringify({ ...HI_KARMA, thought: "आज दशमी है।" }), "hi").answer, null);
    assert.deepEqual(checkKarmaAnswer(JSON.stringify(HI_KARMA), "hi").answer, HI_KARMA);
    assert.equal(checkKarmaAnswer(JSON.stringify(GOOD_KARMA), "hi").reason, "wrongLanguage");
  });

  it("retries once on wrong language, logs rejection after double failure, and keeps last 2 turns", async () => {
    const calls: any[] = [];
    const rejections: string[] = [];
    let n = 0;
    const deps: KarmaDeps = {
      calendar: async () => CALENDAR,
      complete: async (msgs) => {
        calls.push(msgs);
        return JSON.stringify(++n === 1 ? GOOD_KARMA : HI_KARMA);
      },
      reject: (r) => rejections.push(r),
    };
    const req = parseKarmaRequest({
      question: "next",
      previous: [1, 2, 3].map((k) => ({ question: `q${k}`, answer: GOOD_KARMA })),
    }, "hi");
    assert.ok(typeof req !== "string");
    const out = await answerKarma(req, deps);
    assert.equal(out.ok, true);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[0].map((m: any) => m.content).filter((c: string) => /^q\d$/.test(c)), ["q2", "q3"]);
    assert.match(JSON.stringify(calls[1]), /not written in Hindi/);
    assert.equal(rejections.length, 0);

    const failDeps: KarmaDeps = {
      calendar: async () => CALENDAR,
      complete: async () => JSON.stringify(GOOD_KARMA),
      reject: (r) => rejections.push(r),
    };
    const bad = await answerKarma(req, failDeps);
    assert.deepEqual(bad, { ok: false, code: "WRONG_LANGUAGE" });
    assert.deepEqual(rejections, ["wrong-language"]);
  });
});

describe("shloka.service", () => {
  it("restricts prompt list by scripture and ignores model-supplied Sanskrit", () => {
    const p = buildShlokaPrompt("Upanishads", SHLOKAS, "en");
    assert.match(p, /up-asato/);
    assert.doesNotMatch(p, /bg-2-47/);

    const byId = Object.fromEntries(SHLOKAS.map((s) => [s.id, s]));
    const parsed = parseShlokaReply(JSON.stringify({ id: "bg-2-47", application: "Focus on effort.", devanagari: "FAKE", meaning: "FAKE" }), byId)!;
    assert.equal(parsed.chapter, "Chapter 2, Verse 47");
    assert.notEqual(parsed.devanagari, "FAKE");
    assert.equal(parseShlokaReply(JSON.stringify({ id: "bg-99-99", application: "x" }), byId), null);
  });

  it("builds the reflection on published knowledge base verses when there are any, and checks references against that verse", async () => {
    const seen: string[] = [];
    const verse = {
      id: "gita-3-35", source: "Bhagavad Gita (test edition)", reference: "Chapter 3, Verse 35", devanagari: "श्रेयान्स्वधर्मो विगुणः",
      transliteration: "śreyān svadharmo viguṇaḥ", meaning: "Better is one's own duty, even if imperfect.", context: "", themes: [],
    };
    const make = (application: string): ShlokaDeps => ({
      searchVerses: async () => [verse],
      publishedVerses: async () => { throw new Error("built-in overrides must not be read when published verses exist"); },
      complete: async (msgs) => { seen.push(msgs[0].content); return JSON.stringify({ id: "gita-3-35", application }); },
      reject: () => {},
    });
    const req = parseShlokaRequest({ situation: "should I follow my own path", scripture: "" }, "en");
    assert.ok(typeof req !== "string");
    const ok = await answerShloka(req, make("It speaks of your own duty."));
    assert.ok(ok.ok && ok.result.id === "gita-3-35" && ok.result.chapter === "Chapter 3, Verse 35");
    assert.match(seen[0], /gita-3-35/);
    assert.doesNotMatch(seen[0], /bg-2-47/);
    // Only the chosen verse may be named; another chapter and verse is refused.
    const other = await answerShloka(req, make("Compare this with chapter 2, verse 47."));
    assert.equal(other.ok, false);
  });

  it("falls back to the built-in verses when no published verse is found", async () => {
    const deps: ShlokaDeps = {
      searchVerses: async () => [],
      complete: async () => JSON.stringify({ id: "bg-2-47", application: "Focus on effort." }),
      reject: () => {},
    };
    const req = parseShlokaRequest({ situation: "exam stress", scripture: "" }, "en");
    assert.ok(typeof req !== "string");
    const out = await answerShloka(req, deps);
    assert.ok(out.ok && out.result.id === "bg-2-47");
  });

  it("uses published KB overrides when present and retries wrong language once", async () => {
    const calls: any[] = [];
    let n = 0;
    const deps: ShlokaDeps = {
      publishedVerses: async () => new Map([["up-satyam", { meaning: "Verified meaning override." }]]),
      complete: async (msgs) => {
        calls.push(msgs);
        return JSON.stringify({
          id: "up-satyam",
          application: ++n === 1 ? "Be honest with people." : "छोटी बातों में सच बोलिए।",
        });
      },
      reject: () => {},
    };
    const req = parseShlokaRequest({ situation: "a conflict", scripture: "" }, "hi");
    assert.ok(typeof req !== "string");
    const out = await answerShloka(req, deps);
    assert.equal(out.ok, true);
    if (out.ok) {
      assert.equal(out.result.meaning, "Verified meaning override.");
      assert.match(out.result.application, /सच बोलिए/);
    }
    assert.equal(calls.length, 2);
  });
});

describe("voice.service", () => {
  it("honestly states it is an AI guide and keeps Pandit Ji guidance rules", () => {
    assert.match(VOICE_SYSTEM_PROMPT, /AI guide, not a human pandit/);
    assert.match(VOICE_SYSTEM_PROMPT, /cannot see the seeker's birth chart/);
    assert.match(VOICE_SYSTEM_PROMPT, /at most 5 short sentences/);
    assert.doesNotMatch(VOICE_SYSTEM_PROMPT, /always write in Roman letters|respond in Hinglish|Never use Devanagari/);
  });

  it("screens personal contact / off-topic before calling the model, and retries wrong language", async () => {
    let completed = 0;
    const escalatedDeps: VoiceDeps = {
      screen: async () => ({ action: "ESCALATED", reply: "Passed to our team." }),
      complete: async () => { completed++; return "should not run"; },
      reject: () => {},
    };
    const req = parseVoiceRequest({ history: [{ role: "user", content: "give me your phone number" }] }, "ta");
    assert.ok(typeof req !== "string");
    const esc = await answerVoice(req, escalatedDeps);
    assert.deepEqual(esc, { ok: true, action: "ESCALATED", reply: "Passed to our team." });
    assert.equal(completed, 0);

    let n = 0;
    const taDeps: VoiceDeps = {
      screen: async () => ({ action: "ALLOW" }),
      complete: async () => (++n === 1 ? "Hello my friend, take a deep breath." : "வணக்கம், உங்கள் மனதை அமைதியாக வைத்திருங்கள்."),
      reject: () => {},
    };
    const ok = await answerVoice(req, taDeps);
    assert.equal(ok.ok, true);
    if (ok.ok) assert.match(ok.reply, /வணக்கம்/);
    assert.equal(n, 2);
  });
});

