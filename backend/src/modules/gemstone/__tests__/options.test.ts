import { test } from "node:test";
import assert from "node:assert/strict";
import { ayanamsaFor, computeBirthChart, computePlanets, lahiriAyanamsa } from "../chart.engine.js";
import { computePanchang, limbsAt } from "../panchang.js";
import { resolveBirthInstant, resolveLocalInstant } from "../birth.time.js";

const separation = (a: number, b: number) => { const x = Math.abs(a - b) % 360; return x > 180 ? 360 - x : x; };

test("the true node stays close to the mean node, and the mean node remains the default", () => {
  let largest = 0;
  for (let i = 0; i < 400; i++) {
    const at = new Date(Date.UTC(2000, 0, 1) + i * 23 * 86_400_000);
    const mean = computePlanets(at).Rahu.longitude;
    assert.equal(mean, computePlanets(at, { node: "mean" }).Rahu.longitude);
    const t = computePlanets(at, { node: "true" });
    assert.ok(Math.abs(separation(t.Ketu.longitude, t.Rahu.longitude) - 180) < 1e-9);
    largest = Math.max(largest, separation(mean, t.Rahu.longitude));
  }
  assert.ok(largest > 0.5 && largest < 2, `largest difference ${largest}`);
});

// The `ayanamsa` option ("icrc" | "sweph") is accepted for API compatibility, but there is ONE Lahiri calculation: the corrected convention
// in chart.engine.ts. Doc 05 (B2) measured the Swiss Ephemeris SE_SIDM_LAHIRI anchor at 23.857092 deg at J2000. This engine gives
// 23.857045 deg (a constant 0.17" below Swiss at every epoch); the older anchor 23.85306 deg (14.3" lower) is no longer used.
// So the two accepted values must give IDENTICAL results, and neither may quietly revert to the old value.
test("both accepted ayanamsa options are the same calculation (identical values, planets and ascendant)", () => {
  for (let i = 0; i < 50; i++) {
    const at = new Date(Date.UTC(1950, 0, 1) + i * 500 * 86_400_000);
    assert.equal(lahiriAyanamsa(at), lahiriAyanamsa(at, "icrc"));
    assert.equal(lahiriAyanamsa(at, "sweph"), lahiriAyanamsa(at, "icrc"));
    assert.deepEqual(computePlanets(at, { ayanamsa: "sweph" }), computePlanets(at));
    assert.deepEqual(computeBirthChart(at, 28.6139, 77.209, { ayanamsa: "sweph" }), computeBirthChart(at, 28.6139, 77.209));
  }
});

test("the mean ayanamsa at J2000 is the Swiss-aligned value (23.857092 within 0.001 deg), not the old 23.85306", () => {
  const a = lahiriAyanamsa(new Date("2000-01-01T12:00:00Z"));
  assert.ok(Math.abs(a - 23.857092) < 0.001, String(a));
  assert.ok(Math.abs(a - 23.85306) > 0.003, "must not have reverted to the old ICRC anchor");
});

test("the true node is measured against the TRUE ayanamsa: it stays within 1.75 deg of the mean node, and no other planet moves", () => {
  for (const iso of ["1950-03-01T00:00:00Z", "1990-08-15T07:00:00Z", "2026-12-12T00:00:00Z"]) {
    const at = new Date(iso); const m = computePlanets(at); const t = computePlanets(at, { node: "true" });
    assert.ok(separation(m.Rahu.longitude, t.Rahu.longitude) < 1.76, iso);
    for (const p of ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"] as const) assert.equal(m[p].longitude, t[p].longitude, p);
  }
});

const place = { latitude: 19.36, longitude: 72.8, timezone: "Asia/Kolkata" };

test("the month system only changes which month is reported", () => {
  const args = { localDate: "2025-03-20", time: { hour: 12, minute: 0 }, place };
  const amanta = computePanchang(args);
  const purnimanta = computePanchang({ ...args, monthSystem: "purnimanta" });
  assert.equal(amanta.paksha, "krishna");
  assert.deepEqual(purnimanta.masa, amanta.purnimantaMasa);
  assert.notEqual(purnimanta.masa.name, amanta.masa.name);
  assert.equal(purnimanta.tithi.number, amanta.tithi.number);
});

test("a birth time right next to a tithi change is pointed out", () => {
  // Find the first minute of 20 March 2025 (IST) at which the tithi differs from the minute before.
  const start = Date.UTC(2025, 2, 19, 18, 30);
  let minute = 1;
  while (limbsAt(new Date(start + minute * 60_000)).tithiNumber === limbsAt(new Date(start + (minute - 1) * 60_000)).tithiNumber) minute++;
  const near = computePanchang({ localDate: "2025-03-20", time: { hour: Math.floor(minute / 60), minute: minute % 60 }, place });
  assert.ok(near.notes.some((n) => n.startsWith("Near a boundary") && n.includes("tithi")), near.notes.join(" "));
});

test("Indian wartime clocks (UTC+6:30) are applied to old birth times", () => {
  const at = (year: number) => resolveLocalInstant({ year, month: 6, day: 1, hour: 12, minute: 0 }, "Asia/Kolkata").offsetMinutes;
  assert.deepEqual([at(1941), at(1943), at(1946)], [330, 390, 330]);
});

test("birth dates start at 1900", () => {
  assert.throws(() => resolveBirthInstant({ year: 1899, month: 6, day: 1, hour: 12, minute: 0 }, "Asia/Kolkata"), /between 1900/);
});

test("Raman and KP ayanamsas sit a fixed distance from Lahiri, and Lahiri stays the default", () => {
  for (const at of [new Date(Date.UTC(1950, 0, 1)), new Date(Date.UTC(2000, 0, 1, 12)), new Date(Date.UTC(2030, 5, 1))]) {
    assert.equal(ayanamsaFor(at), lahiriAyanamsa(at));
    // Raman is about 1°26' less than Lahiri; Krishnamurti about 6' less.
    assert.ok(Math.abs(ayanamsaFor(at, "raman") - lahiriAyanamsa(at) + 1.44) < 0.02);
    assert.ok(Math.abs(ayanamsaFor(at, "kp") - lahiriAyanamsa(at) + 0.092) < 0.02);
    const lahiri = computePlanets(at).Sun.longitude;
    const raman = computePlanets(at, { system: "raman" }).Sun.longitude;
    assert.ok(Math.abs(separation(lahiri, raman) - (lahiriAyanamsa(at) - ayanamsaFor(at, "raman"))) < 1e-6);
  }
});

test("the Moon seen from the birthplace differs from the geocentric Moon by at most about one degree", () => {
  let largest = 0;
  for (let i = 0; i < 200; i++) {
    const at = new Date(Date.UTC(2001, 0, 1) + i * 37 * 3_600_000);
    const geo = computePlanets(at).Moon.longitude;
    const topo = computePlanets(at, { moonFrom: { latitude: 28.61, longitude: 77.21 } }).Moon.longitude;
    largest = Math.max(largest, separation(geo, topo));
    assert.equal(computePlanets(at, { moonFrom: { latitude: 28.61, longitude: 77.21 } }).Sun.longitude, computePlanets(at).Sun.longitude);
  }
  assert.ok(largest > 0.3 && largest < 1.1, `largest parallax ${largest}`);
  const at = new Date(Date.UTC(1998, 2, 20, 3, 45));
  assert.deepEqual(computeBirthChart(at, 28.61, 77.21), computeBirthChart(at, 28.61, 77.21, {}));
  assert.notEqual(computeBirthChart(at, 28.61, 77.21, { topocentricMoon: true }).planets.Moon.longitude, computeBirthChart(at, 28.61, 77.21).planets.Moon.longitude);
});
