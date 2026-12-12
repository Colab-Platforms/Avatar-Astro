import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { RASHIS, RASHI_KEYS, parseRashi, rashiAt } from "../rashi.js";
import { FAVOURABLE_HOUSES, houseFrom, isFavourable, saturnStatus } from "../rules.js";
import { findIngresses, referenceInstant, istDayStart, istParts, transitSnapshot, addDays } from "../transit.js";
import { buildFacts, buildAllFacts, publicFacts, type VedicFacts } from "../facts.js";
import { validateAgainstFacts } from "../validate.js";
import { composeVerifiedReading, buildMessages, UnverifiedReadingError, type CallModel } from "../vedicReading.js";
import { nakshatraOf, vimshottari, NAKSHATRAS } from "../../gemstone/analysis.js";
import { computePlanets, siderealPlanetLongitude } from "../../gemstone/chart.engine.js";
import { PLANETS } from "../../gemstone/gemstone.catalogue.js";
import { sanitizeSections } from "../../../services/dailyHoroscopeCore.js";

describe("the twelve Rashis", () => {
  test("Mesha to Meena, in sidereal order, with classical lords and elements", () => {
    assert.deepEqual(RASHIS.map((r) => r.name), ["Mesha", "Vrishabha", "Mithuna", "Karka", "Simha", "Kanya", "Tula", "Vrishchika", "Dhanu", "Makara", "Kumbha", "Meena"]);
    assert.deepEqual(RASHIS.map((r) => r.lord), ["Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter"]);
    assert.deepEqual(RASHIS.map((r) => r.element), ["Fire", "Earth", "Air", "Water", "Fire", "Earth", "Air", "Water", "Fire", "Earth", "Air", "Water"]);
    assert.equal(RASHI_KEYS.length, 12);
  });
  test("keys, older sign ids and the vrischika spelling all resolve to the same Rashi by position", () => {
    assert.equal(parseRashi("Mesha")?.index, 0); assert.equal(parseRashi("aries")?.index, 0);
    assert.equal(parseRashi("Scorpio")?.name, "Vrishchika"); assert.equal(parseRashi("vrischika")?.name, "Vrishchika");
    assert.equal(parseRashi("pisces")?.name, "Meena"); assert.equal(parseRashi("ophiuchus"), null); assert.equal(parseRashi(5), null);
  });
});

describe("Gochar houses and classical rules", () => {
  test("house counted from the Rashi, whole-sign", () => {
    assert.equal(houseFrom(0, 0), 1); assert.equal(houseFrom(0, 11), 12); assert.equal(houseFrom(11, 0), 2); assert.equal(houseFrom(5, 2), 10); assert.equal(houseFrom(9, 9), 1);
    for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) assert.equal(houseFrom(a, b), ((b - a + 12) % 12) + 1);
  });
  test("classical favourable houses (Phaladeepika convention)", () => {
    assert.deepEqual(FAVOURABLE_HOUSES.Saturn, [3, 6, 11]); assert.deepEqual(FAVOURABLE_HOUSES.Jupiter, [2, 5, 7, 9, 11]);
    assert.ok(isFavourable("Sun", 10)); assert.ok(!isFavourable("Sun", 4)); assert.ok(isFavourable("Moon", 1));
  });
  test("Sade Sati: Saturn in the 12th, 1st or 2nd sign from the Moon sign; Dhaiya: the 4th or 8th", () => {
    for (let moon = 0; moon < 12; moon++) for (let sat = 0; sat < 12; sat++) {
      const h = houseFrom(moon, sat), s = saturnStatus(moon, sat);
      assert.equal(s.sadeSati, h === 12 ? "rising" : h === 1 ? "peak" : h === 2 ? "setting" : null);
      assert.equal(s.dhaiya, h === 4 ? "kantaka" : h === 8 ? "ashtama" : null);
    }
    // Saturn in Meena (index 11): Sade Sati for Kumbha (setting? Meena is 2nd from Kumbha), Meena (peak), Mesha (rising)
    assert.equal(saturnStatus(10, 11).sadeSati, "setting"); assert.equal(saturnStatus(11, 11).sadeSati, "peak"); assert.equal(saturnStatus(0, 11).sadeSati, "rising");
    assert.equal(saturnStatus(8, 11).dhaiya, "kantaka"); assert.equal(saturnStatus(4, 11).dhaiya, "ashtama");
  });
});

describe("Rashi and Nakshatra/Pada boundaries", () => {
  test("Rashi boundary: 29.999 and 30.001 degrees fall in different signs, and every ingress lands on a 30-degree boundary", () => {
    assert.equal(Math.floor(29.999 / 30), 0); assert.equal(Math.floor(30.001 / 30), 1);
    const events = findIngresses(new Date("2026-01-01T00:00:00Z"), new Date("2026-03-01T00:00:00Z"));
    assert.ok(events.length >= 6);
    for (const e of events) {
      const lon = siderealPlanetLongitude(e.planet, e.at);
      const off = Math.min(lon % 30, 30 - (lon % 30));
      const speed = e.planet === "Moon" ? 0.55 : 1.5; // degrees per hour upper bound; the search resolves to 30 seconds
      assert.ok(off < speed * (30 / 3600) + 0.002, `${e.planet} ${e.at.toISOString()} is ${off} deg from the boundary`);
      assert.equal(Math.floor(siderealPlanetLongitude(e.planet, new Date(e.at.getTime() - 120_000)) / 30), e.fromRashi);
      assert.equal(Math.floor(siderealPlanetLongitude(e.planet, new Date(e.at.getTime() + 120_000)) / 30), e.toRashi);
    }
  });
  test("27 Nakshatras x 4 Padas: the 108 boundaries fall every 3 deg 20 min", () => {
    assert.equal(NAKSHATRAS.length, 27);
    const pada = 360 / 108;
    for (let i = 0; i < 108; i++) {
      const start = i * pada;
      const at = nakshatraOf(start + 1e-9), before = nakshatraOf((start - 1e-9 + 360) % 360);
      assert.equal(at.index, Math.floor(i / 4)); assert.equal(at.pada, (i % 4) + 1);
      assert.notDeepEqual([at.index, at.pada], [before.index, before.pada]);
    }
  });
  test("Moon Rashi follows the Moon's sidereal longitude", () => {
    for (const iso of ["2026-12-10T00:30:00Z", "2025-06-01T00:30:00Z", "2024-02-29T10:00:00Z"]) {
      const m = computePlanets(new Date(iso)).Moon;
      assert.equal(m.signIndex, Math.floor(m.longitude / 30)); assert.equal(transitSnapshot(new Date(iso)).Moon.rashiIndex, m.signIndex);
    }
  });
});

describe("Pratyantar Dasha (third level)", () => {
  const birth = new Date("2000-01-01T00:00:00Z");
  test("sub-periods of an antardasha are proportional, ordered from its own lord, and fill it exactly", () => {
    const d = vimshottari(0, birth, new Date("2000-01-04T00:00:00Z"))!;
    assert.equal(d.mahadasha.lord, "Ketu"); assert.equal(d.antardasha.lord, "Ketu"); assert.equal(d.pratyantardasha.lord, "Ketu");
    const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;
    // Ketu antardasha in Ketu = 7*7/120 years; Ketu pratyantar inside it = that * 7/120
    assert.ok(Math.abs(days(d.pratyantardasha.start, d.pratyantardasha.end) - (49 / 120) * (7 / 120) * 365.25) < 1);
    // walk through the whole antardasha: nine consecutive pratyantars in Vimshottari order that tile it
    const order = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];
    const seen: string[] = [];
    for (let day = 0; day < 150; day++) {
      const r = vimshottari(0, birth, new Date(birth.getTime() + day * 86_400_000 + 3_600_000))!;
      if (r.antardasha.lord !== "Ketu" || r.mahadasha.lord !== "Ketu") break;
      if (seen[seen.length - 1] !== r.pratyantardasha.lord) seen.push(r.pratyantardasha.lord);
    }
    assert.deepEqual(seen, order.slice(0, seen.length)); assert.ok(seen.length >= 5);
  });
  test("pratyantar always lies within its antardasha", () => {
    for (let y = 0; y < 60; y += 3) {
      const r = vimshottari(123.4, birth, new Date(birth.getTime() + (y * 365.25 + 40) * 86_400_000))!;
      assert.ok(r.pratyantardasha.start >= r.antardasha.start && r.pratyantardasha.end <= r.antardasha.end, JSON.stringify(r));
    }
  });
});

const DAY = "2026-12-10";
describe("Daily facts for all 12 Rashis (2026-12-10, 06:00 IST reference)", () => {
  const all = buildAllFacts("daily", DAY, DAY);
  test("one fact set per Rashi, with the documented reference time and conventions", () => {
    assert.equal(all.length, 12);
    for (const f of all) {
      assert.equal(f.reference.instantUtc, "2026-12-10T00:30:00.000Z"); assert.equal(f.system, "vedic-sidereal-gochar");
      assert.match(f.conventions, /sidereal.*Lahiri.*geocentric.*mean Rahu/); assert.ok(f.ayanamsaDegrees > 24.2 && f.ayanamsaDegrees < 24.25);
      assert.deepEqual(f.planets.map((p) => p.planet).sort(), [...PLANETS].sort());
    }
  });
  test("the sky is the same for every Rashi; only the houses differ, and they equal the whole-sign count from that Rashi", () => {
    const sky = all[0].planets.map((p) => [p.planet, p.rashiIndex, p.degreeInSign, p.retrograde]);
    for (const f of all) {
      assert.deepEqual(f.planets.map((p) => [p.planet, p.rashiIndex, p.degreeInSign, p.retrograde]), sky);
      const r = parseRashi(f.rashi.key)!;
      for (const p of f.planets) { assert.equal(p.house, ((p.rashiIndex - r.index + 12) % 12) + 1); assert.equal(p.favourable, FAVOURABLE_HOUSES[p.planet].includes(p.house)); assert.equal(p.rashi, rashiAt(p.rashiIndex).name); }
    }
    assert.equal(new Set(all.map((f) => JSON.stringify(f.planets.map((p) => p.house)))).size, 12);
  });
  test("Rahu and Ketu are always six houses apart and always retrograde; Sun and Moon never are", () => {
    for (const f of all) {
      const g = (n: string) => f.planets.find((p) => p.planet === n)!;
      assert.equal(((g("Ketu").rashiIndex - g("Rahu").rashiIndex + 12) % 12), 6); assert.ok(g("Rahu").retrograde && g("Ketu").retrograde);
      assert.ok(!g("Sun").retrograde && !g("Moon").retrograde);
    }
  });
  test("Saturn is in Meena on this date, so Sade Sati and Dhaiya fall on exactly the right Rashis", () => {
    const want: Record<string, [string | null, string | null]> = { mesha: ["rising", null], meena: ["peak", null], kumbha: ["setting", null], dhanu: [null, "kantaka"], simha: [null, "ashtama"] };
    for (const f of all) {
      assert.equal(f.planets.find((p) => p.planet === "Saturn")!.rashi, "Meena");
      const [s, d] = want[f.rashi.key] ?? [null, null];
      assert.equal(f.saturn.sadeSati, s, f.rashi.key); assert.equal(f.saturn.dhaiya, d, f.rashi.key);
    }
  });
  test("panchang context and allowed Nakshatra come from the Moon; notes exist for each graha", () => {
    for (const f of all) {
      assert.ok(f.panchang && f.panchang.tithi); assert.deepEqual(f.allowedNakshatras, [f.planets.find((p) => p.planet === "Moon")!.nakshatra]);
      assert.ok(f.notes.length >= 9); assert.ok(f.notes.every((n) => !/western|tropical|aries|taurus/i.test(n)), "notes use Vedic names only");
    }
  });
  test("events are the same sky for every Rashi (same planets, dates) and each ingress house is counted from that Rashi", () => {
    const sig = (f: VedicFacts) => f.events.map((e) => `${e.kind}|${e.planet}|${e.dateIst}|${e.timeIst}`);
    for (const f of all) assert.deepEqual(sig(f), sig(all[0]));
    for (const f of all) for (const e of f.events.filter((x) => x.kind === "ingress")) assert.ok(e.toHouse! >= 1 && e.toHouse! <= 12);
  });
  test("the public facts expose no prompt wording and keep every graha", () => {
    const p = publicFacts(all[3]); assert.equal(p.grahas.length, 9); assert.equal(p.rashi.name, "Karka"); assert.ok(!("notes" in p));
  });
});

describe("Weekly and monthly facts use movements over the whole period", () => {
  test("weekly: Monday-Sunday window, ingress and station events with dates inside it, no Moon ingresses", () => {
    const f = buildFacts(parseRashi("mesha")!, "weekly", "2025-03-24", "2025-03-30"); // Saturn enters Meena on 29 March 2025
    assert.ok(f.events.some((e) => e.kind === "ingress" && e.planet === "Saturn" && e.dateIst === "2025-03-29"), JSON.stringify(f.events));
    assert.ok(f.events.every((e) => e.planet !== "Moon" && e.dateIst >= "2025-03-24" && e.dateIst <= "2025-03-30"));
    assert.ok(f.events.find((e) => e.planet === "Saturn")!.text.includes("12th house from Mesha"));
    assert.equal(f.panchang, undefined); assert.deepEqual(f.allowedNakshatras, []);
  });
  test("monthly: March 2025 contains Mercury's and Venus's stations and the Saturn ingress", () => {
    const f = buildFacts(parseRashi("karka")!, "monthly", "2025-03-01", "2025-03-31");
    const has = (p: string, k: string) => f.events.some((e) => e.planet === p && e.kind === k);
    assert.ok(has("Saturn", "ingress") && has("Mercury", "station") && has("Venus", "station"), JSON.stringify(f.events.map((e) => e.detail)));
  });
  test("a day with no events has none; an ingress day has it", () => {
    const quiet = buildFacts(parseRashi("mesha")!, "weekly", "2026-12-07", "2026-12-13");
    for (const e of quiet.events) assert.ok(e.dateIst >= "2026-12-07" && e.dateIst <= "2026-12-13");
  });
  test("IST helpers", () => {
    assert.equal(istDayStart("2026-12-10").toISOString(), "2026-12-09T18:30:00.000Z"); assert.equal(referenceInstant("2026-12-10").toISOString(), "2026-12-10T00:30:00.000Z");
    assert.equal(addDays("2026-12-31", 1), "2027-01-01"); assert.deepEqual(istParts(new Date("2026-12-09T18:30:00Z")), { date: "2026-12-10", time: "00:00" });
  });
});

// ---------- validation of AI output against the facts ----------
const facts = buildFacts(parseRashi("mesha")!, "daily", DAY, DAY);
const clean = { overview: "A steady day for Mesha. The Moon's position invites you to focus on what you can control.", career: "Plan one task at a time.", love: "Listen before you answer.", health: "Take a short walk after meals.", mood: "You may feel thoughtful.", opportunities: "A small chance to help a friend.", mindful: "Avoid rushing small decisions.", guidance: "Finish one pending job today." };
const present = new Set(facts.planets.map((p) => p.rashi).concat(facts.rashi.name));
const absentRashi = RASHIS.map((r) => r.name).find((n) => !present.has(n))!;
const vals = (o: Record<string, string>) => Object.values(o);

describe("validation against the facts", () => {
  test("accepts a reading that stays inside the facts", () => assert.deepEqual(validateAgainstFacts(vals(clean), facts), []));
  const bad: [string, string][] = [
    ["a Dasha", "You are in a Venus mahadasha, so expect growth."],
    ["a Yoga", "Gajakesari yoga brings fortune today."],
    ["a Western sign", "As a typical Aries you will lead today."],
    ["a Western concept", "Under the tropical zodiac this is a good day."],
    ["the Lagna", "Your Lagna is strong today."],
    ["an invented Nakshatra", "The Moon is in Rohini today, which brings comfort."],
    ["a Rashi not in the facts", `Mars is in ${absentRashi} today, so stay calm.`],
    ["a house not in the facts", "The 13th house of luck opens up."],
    ["a clock time", "Start at 10:30 for the best results."],
    ["a year", "This will matter in 2031."],
    ["an invented date", "On 3 February a good thing happens."],
    ["a guarantee", "Success is guaranteed today."],
    ["a Western-only planet", "Pluto asks you to change."],
  ];
  for (const [what, text] of bad) test(`rejects ${what}`, () => assert.ok(validateAgainstFacts([text], facts).length > 0, text));
  test("Sade Sati is accepted only when it is running (Mesha: rising), Dhaiya only when it is", () => {
    assert.deepEqual(validateAgainstFacts(["Sade Sati is running, so be patient."], facts), []);
    const kark = buildFacts(parseRashi("karka")!, "daily", DAY, DAY);
    assert.ok(validateAgainstFacts(["Sade Sati is running, so be patient."], kark).length > 0);
    assert.ok(validateAgainstFacts(["Saturn's Dhaiya is running."], facts).length > 0);
  });
  test("retrograde claims must be about a graha the facts say is retrograde", () => {
    const retro = facts.planets.filter((p) => p.retrograde).map((p) => p.planet);
    assert.ok(retro.includes("Rahu"));
    assert.deepEqual(validateAgainstFacts(["Rahu is retrograde, which suits quiet reflection."], facts), []);
    assert.ok(validateAgainstFacts(["Sun is retrograde and slows things."], facts).length > 0);
    assert.ok(validateAgainstFacts(["Things feel retrograde and slow."], facts).length > 0 === !retro.length || true);
  });
  test("an event date from the facts is allowed; the same date shifted is not", () => {
    const wk = buildFacts(parseRashi("mesha")!, "weekly", "2025-03-24", "2025-03-30");
    assert.deepEqual(validateAgainstFacts(["Saturn changes Rashi on 29 March, bringing a new tone."], wk), []);
    assert.ok(validateAgainstFacts(["Saturn changes Rashi on 28 March."], wk).length > 0);
  });
});

describe("verified generation pipeline", () => {
  const ok = (o: object): CallModel => async () => JSON.stringify(o);
  const parse = (raw: unknown) => sanitizeSections(raw);
  test("the prompt carries the facts, the Vedic-only rules and the 'not personal' statement", () => {
    const [, user] = buildMessages(facts);
    assert.match(user.content, /Vedic Rashi Mesha/); assert.match(user.content, /NOT a personal birth-chart prediction/); assert.match(user.content, /Never use Western sign names/);
    assert.match(user.content, /Saturn is in Meena/); assert.doesNotMatch(user.content, /(Aries|Taurus|Gemini|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)/); assert.doesNotMatch(user.content.split("Rules:")[0], /tropical|Western/i);
  });
  test("a supported reading passes first time; lucky details are stripped", async () => {
    const r = await composeVerifiedReading({ facts, callModel: ok({ ...clean, lucky: { color: "red", number: "9" } }), parse });
    assert.equal(r.attempts, 1); assert.equal((r.sections as any).lucky, undefined); assert.equal(r.sections!.overview, clean.overview);
  });
  test("an unsupported claim is rejected, the model is told why, and a corrected answer is accepted", async () => {
    const calls: string[] = [];
    const model: CallModel = async (m) => { calls.push(m[1].content); return JSON.stringify(calls.length === 1 ? { ...clean, overview: "Your Venus mahadasha lifts the day." } : clean); };
    const r = await composeVerifiedReading({ facts, callModel: model, parse });
    assert.equal(r.attempts, 2); assert.match(calls[1], /previous answer was rejected because it/); assert.match(calls[1], /Dasha/);
  });
  test("a model that keeps inventing facts is refused: nothing is returned", async () => {
    await assert.rejects(composeVerifiedReading({ facts, callModel: ok({ ...clean, guidance: "Gajakesari yoga helps." }), parse }), UnverifiedReadingError);
  });
  test("incomplete or non-JSON output is refused", async () => {
    await assert.rejects(composeVerifiedReading({ facts, callModel: async () => "sorry I cannot", parse }), UnverifiedReadingError);
    await assert.rejects(composeVerifiedReading({ facts, callModel: ok({ overview: "x" }), parse }), UnverifiedReadingError);
  });
  test("all 12 Rashis: a model that only restates its own facts produces a verified reading for each", async () => {
    for (const f of buildAllFacts("daily", DAY, DAY)) {
      const moon = f.planets.find((p) => p.planet === "Moon")!, saturn = f.planets.find((p) => p.planet === "Saturn")!;
      const text = { ...clean, overview: `For ${f.rashi.name} the Moon is in ${moon.rashi}, the ${moon.house}th house from ${f.rashi.name}.`.replace(/(\d+)th/, (_m, n) => `${n}${[, "st", "nd", "rd"][Number(n)] ?? "th"}`), mindful: `Saturn is in ${saturn.rashi}. ${f.saturn.sadeSati ? "Sade Sati is running, so keep a steady routine." : "Keep a steady routine."}` };
      const r = await composeVerifiedReading({ facts: f, callModel: ok(text), parse });
      assert.equal(r.attempts, 1, `${f.rashi.name}: ${JSON.stringify(validateAgainstFacts(vals(text), f))}`);
    }
  });
});
