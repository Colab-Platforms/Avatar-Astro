import test from "node:test";
import assert from "node:assert/strict";
import { ValidationError } from "../../gemstone/gemstone.service.js";
import { buildReport, profileKeyOf, resolveDasha } from "../dasha.service.js";
import { DASHA_ORDER } from "../../gemstone/analysis.js";

const place = { name: "Mumbai", admin1: "Maharashtra", country: "India", latitude: 19.076, longitude: 72.8777, timezone: "Asia/Kolkata" };
const body = (over: Record<string, unknown> = {}) => ({
  profile: { fullName: "Asha Rao", gender: "female" },
  dateOfBirth: "1990-05-15",
  timeOfBirth: "10:30",
  timeUnknown: false,
  place,
  ...over,
});
const NOW = new Date("2026-12-14T06:00:00.000Z");

test("profile key: stable, depends only on date, exact time, coordinates and zone", () => {
  const a = profileKeyOf("1990-05-15", "10:30", 19.076, 72.8777, "Asia/Kolkata");
  assert.equal(a, profileKeyOf("1990-05-15", "10:30", 19.076, 72.8777, "Asia/Kolkata"));
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.notEqual(a, profileKeyOf("1990-05-16", "10:30", 19.076, 72.8777, "Asia/Kolkata"));
  assert.notEqual(a, profileKeyOf("1990-05-15", "10:31", 19.076, 72.8777, "Asia/Kolkata"));
  assert.notEqual(a, profileKeyOf("1990-05-15", "10:30", 28.6139, 77.209, "Asia/Kolkata"));
  assert.notEqual(a, profileKeyOf("1990-05-15", "10:30", 19.076, 72.8777, "UTC"));
  // Sub-10 m coordinate noise does not change the key; the display name of the place and the person never do.
  assert.equal(a, profileKeyOf("1990-05-15", "10:30", 19.07601, 72.87771, "Asia/Kolkata"));
});

test("a resolved profile gives the same key whatever the person's name or place label", () => {
  const a = resolveDasha(body(), NOW);
  const b = resolveDasha(body({ profile: { fullName: "Someone Else", gender: "male" }, place: { ...place, name: "Bombay" } }), NOW);
  assert.equal(a.profileKey, b.profileKey);
  assert.notEqual(a.profileKey, resolveDasha(body({ timeOfBirth: "10:45" }), NOW).profileKey);
});

test("missing / invalid birth time or place is rejected", () => {
  assert.throws(() => resolveDasha(body({ timeUnknown: true, timeOfBirth: null }), NOW), /exact birth time/);
  assert.throws(() => resolveDasha(body({ timeOfBirth: null }), NOW), ValidationError);
  assert.throws(() => resolveDasha(body({ timeOfBirth: "25:99" }), NOW));
  assert.throws(() => resolveDasha(body({ place: undefined }), NOW));
  assert.throws(() => resolveDasha(body({ place: { ...place, timezone: "Mars/Olympus" } }), NOW));
  assert.throws(() => resolveDasha(body({ place: { ...place, latitude: 95 } }), NOW));
  assert.throws(() => resolveDasha(body({ dateOfBirth: "1990-02-31" }), NOW));
});

test("client-supplied Dasha dates, planets, price or entitlement are ignored", () => {
  const clean = resolveDasha(body(), NOW);
  const tampered = resolveDasha(
    body({ moonLongitude: 1, dasha: { mahadasha: { lord: "Sun" } }, amountPaise: 1, unlocked: true, planets: [{ planet: "Moon", longitude: 5 }] }),
    NOW,
  );
  assert.equal(tampered.moonLongitude, clean.moonLongitude);
  assert.equal(tampered.profileKey, clean.profileKey);
});

test("report: verified timeline, current periods from the supplied clock, interpretation built from them", () => {
  const r = resolveDasha(body(), NOW);
  const rep = buildReport(r, NOW);
  assert.equal(rep.generatedAt, NOW.toISOString());
  assert.equal(rep.timeline.nakshatra.lord, rep.timeline.mahadashas[0].lord);
  assert.ok(rep.current.mahadasha && rep.current.antardasha && rep.current.pratyantardasha);
  const lords = rep.interpretation.periods.map((x) => x.lord);
  assert.deepEqual(lords, [rep.current.mahadasha!.lord, rep.current.antardasha!.lord, rep.current.pratyantardasha!.lord]);
  // The interpretation quotes the engine's dates; it never produces its own.
  assert.equal(rep.interpretation.periods[0].start, rep.current.mahadasha!.start.slice(0, 10));
  assert.equal(rep.interpretation.areas.length, 6);
  assert.equal(rep.interpretation.advanced.title, "Advanced Astrology Details");
  // A different clock gives a different current period (nothing hard-coded).
  const later = buildReport(r, new Date("2055-01-01T00:00:00Z"));
  assert.notEqual(later.current.mahadasha!.start, rep.current.mahadasha!.start);
});

test("interpretation never promises outcomes and states it is not a guarantee", () => {
  const rep = buildReport(resolveDasha(body(), NOW), NOW);
  const text = JSON.stringify(rep.interpretation);
  assert.match(rep.interpretation.disclaimer, /not predictions or guarantees/i);
  for (const bad of [/\bwill (definitely|certainly|surely) /i, /\bguaranteed? (to|that)\b/i, /\b100%/, /\bcures?\b/i, /\byou will (get|marry|become|earn)\b/i]) {
    assert.ok(!bad.test(text), `forbidden phrasing ${bad}`);
  }
});

test("the report agrees with the running period the Kundali page itself shows", () => {
  for (const [dob, time] of [["1990-05-15", "10:30"], ["2000-04-06", "12:30"], ["1975-11-02", "23:45"], ["1964-02-29", "00:10"]]) {
    const r = resolveDasha(body({ dateOfBirth: dob, timeOfBirth: time }), NOW);
    const k = r.kundali.dasha!;
    const cur = buildReport(r, NOW).current;
    assert.equal(cur.mahadasha!.lord, k.mahadasha.lord, dob);
    assert.equal(cur.antardasha!.lord, k.antardasha.lord, dob);
    assert.equal(cur.pratyantardasha!.lord, k.pratyantardasha.lord, dob);
    assert.equal(cur.mahadasha!.startLocal, k.mahadasha.start, dob);
    assert.equal(cur.mahadasha!.endLocal, k.mahadasha.end, dob);
    assert.equal(r.kundali.dasha!.moonNakshatra, buildReport(r, NOW).timeline.nakshatra.name, dob);
  }
});
