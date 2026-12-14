import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveMantra, stripUncalculatedReport } from "../../guru/guru.report.js";
import { checkKarmaAnswer } from "../karma.service.js";
import { citesOtherVerse } from "../shloka.service.js";
import { answerVoice, citesVerse, VOICE_SYSTEM_PROMPT, type VoiceDeps } from "../voice.service.js";
import { citesScripture } from "../../gemstone/panchang.birth.js";

test("the report never keeps model-written mantra text, prices or past-life claims", () => {
  const out = stripUncalculatedReport({
    diagnosis: { rootCause: "Stress at work", karmicPattern: "A past-life debt" },
    mantra: { id: "gayatri", sanskrit: "ॐ invented", transliteration: "om", translation: "x", meaning: "y", purpose: "Peace" },
    puja: { name: "Ganesh puja", estimatedCost: "Rs. 500" },
    remedies: [{ name: "Lamp", cost: "Free" }, { name: "Paid havan", cost: "Rs. 2100" }],
  })!;
  assert.deepEqual(out.diagnosis, { rootCause: "Stress at work" });
  assert.deepEqual(out.mantra, { id: "gayatri", purpose: "Peace" });
  assert.deepEqual(out.puja, { name: "Ganesh puja" });
  assert.deepEqual(out.remedies, [{ name: "Lamp", cost: "Free" }]);
});

test("the mantra comes from the list, with text only from a published upload", () => {
  const records = [
    { title: "Hanuman Chalisa", lyricsText: "chalisa text", meaning: null, deity: null },
    { title: "Gayatri Mantra (108)", lyricsText: "ॐ भूर्भुवः स्वः", meaning: "Stored meaning", deity: "Savitr" },
  ];
  assert.deepEqual(resolveMantra({ mantra: { id: "gayatri", purpose: "Clarity" } }, records).mantra, {
    purpose: "Clarity", name: "Gayatri Mantra", sanskrit: "ॐ भूर्भुवः स्वः", meaning: "Stored meaning", deity: "Savitr",
  });
  // A Chalisa upload is never taken for the Hanuman Mantra; without an upload only the name is shown.
  assert.deepEqual(resolveMantra({ mantra: { id: "hanuman" } }, records).mantra, { name: "Hanuman Mantra" });
  assert.equal(resolveMantra({ mantra: { id: "made-up" } }, records).mantra, undefined);
});

test("clock times and measures are not mistaken for verse numbers, but verse numbers still are", () => {
  for (const ok of ["Wake at 5:30 and sit quietly.", "Spend 2.5 hours less on your phone.", "Walk 1.5 km today."]) assert.equal(citesScripture(ok), false, ok);
  for (const bad of ["As 2.47 teaches, act.", "Read the Gita today.", "Krishna says in 3.35 to follow your path."]) assert.equal(citesScripture(bad), true, bad);
  const j = (thought: string) => JSON.stringify({ thought, action: "Smile at someone today.", remember: "You can begin again." });
  assert.ok(checkKarmaAnswer(j("Wake at 5:30 and sit quietly for 10 minutes."), "en").answer);
  assert.equal(checkKarmaAnswer(j("As 2.47 teaches, act without worry."), "en").answer, null);
});

test("a Shloka reflection may name only its own verse", () => {
  const base = { verified: true as const, id: "bg-2-47", source: "Bhagavad Gita", chapter: "Chapter 2, Verse 47", devanagari: "", transliteration: "", meaning: "", context: "", deeperWisdom: "", action: "", reflectionQuestion: "" };
  assert.equal(citesOtherVerse({ ...base, application: "As Chapter 2, Verse 47 says, focus on effort." }), false);
  assert.equal(citesOtherVerse({ ...base, application: "Chapter 3, Verse 35 also says to follow your own path." }), true);
});

test("the voice guide blames no planet, prescribes no remedy and names no verse", async () => {
  assert.doesNotMatch(VOICE_SYSTEM_PROMPT, /Lal Kitab|Parashara|For career problems/);
  assert.match(VOICE_SYSTEM_PROMPT, /Never:[\s\S]*Blame a planet/);
  assert.equal(citesVerse("As Chapter 2, Verse 47 says, keep going."), true);
  assert.equal(citesVerse("Keep going, beta. Sit quietly for five minutes."), false);

  const allow = async () => ({ action: "ALLOW" as const });
  const replies = ["As Chapter 2, Verse 47 says, act.", "Keep going, beta. Sit quietly for five minutes tonight."];
  const deps: VoiceDeps = { screen: allow, complete: async () => replies.shift()!, reject: () => {} };
  const out = await answerVoice({ history: [{ role: "user", content: "I feel lost at work" }], language: "en" }, deps);
  assert.deepEqual(out, { ok: true, action: "REPLY", reply: "Keep going, beta. Sit quietly for five minutes tonight." });
});

test("voice uses the daily timer: when it has run out, the model is not asked", async () => {
  let asked = 0;
  const deps: VoiceDeps = {
    screen: async () => ({ action: "ALLOW" }),
    admit: async () => ({ ok: false, code: "LIMIT", detail: { allowed: false } }),
    complete: async () => { asked++; return "x"; },
    reject: () => {},
  };
  const out = await answerVoice({ history: [{ role: "user", content: "hello" }], language: "en" }, deps);
  assert.deepEqual(out, { ok: false, code: "LIMIT", detail: { allowed: false } });
  assert.equal(asked, 0);
  // Screened messages (contact requests, off-topic) never use the timer.
  let admitted = 0;
  const screened = await answerVoice({ history: [{ role: "user", content: "give me your number" }], language: "en" }, {
    screen: async () => ({ action: "ESCALATED", reply: "fixed" }), admit: async () => { admitted++; return { ok: true }; }, complete: async () => "x", reject: () => {},
  });
  assert.equal(screened.ok && screened.action, "ESCALATED");
  assert.equal(admitted, 0);
});
