import { test } from "node:test";
import assert from "node:assert/strict";
import { computeBirthChart, computePlanets, lahiriAyanamsa } from "../chart.engine.js";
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

// Doc 05 (B2): the Swiss-Eph/AstroSage/Jagannatha-Hora Lahiri anchor is 23.857092 deg at J2000, exactly
// 14.52" (0.004032 deg) above MyBhagya's ICRC-official 23.85306 deg. Same precession rate, so the two modes
// differ by that constant at every epoch. ICRC-official stays the default; "sweph" is an opt-in alignment.
const SWEPH_MINUS_ICRC = 23.857092 - 23.85306;

test("the Swiss-Eph/AstroSage Lahiri anchor is an option; ICRC-official stays the default", () => {
  for (let i = 0; i < 50; i++) {
    const at = new Date(Date.UTC(1950, 0, 1) + i * 500 * 86_400_000);
    // the default is unchanged and equals the ICRC-official mode
    assert.equal(lahiriAyanamsa(at), lahiriAyanamsa(at, "icrc"));
    // the two modes differ by exactly the constant anchor offset at every epoch
    assert.ok(
      Math.abs((lahiriAyanamsa(at, "sweph") - lahiriAyanamsa(at, "icrc")) - SWEPH_MINUS_ICRC) < 1e-9,
      `ayanamsa delta at ${at.toISOString()}`,
    );
    // a larger ayanamsa makes every sidereal longitude smaller by the same constant; nothing else moves
    const icrc = computePlanets(at); // default
    const sweph = computePlanets(at, { ayanamsa: "sweph" });
    for (const p of ["Sun", "Moon", "Saturn", "Rahu"] as const) {
      const d = ((icrc[p].longitude - sweph[p].longitude + 540) % 360) - 180;
      assert.ok(Math.abs(d - SWEPH_MINUS_ICRC) < 1e-9, `${p} delta ${d}`);
    }
  }
});

test("the sweph Lahiri mode matches the Swiss-Eph J2000 value of 23.857092 deg", () => {
  const a = lahiriAyanamsa(new Date("2000-01-01T12:00:00Z"), "sweph");
  assert.ok(Math.abs(a - 23.857092) < 0.001, String(a));
});

test("computeBirthChart applies the chosen ayanamsa to both the chart value and the ascendant", () => {
  const at = new Date("1990-08-15T07:00:00Z");
  const lat = 28.6139, lon = 77.209;
  const icrc = computeBirthChart(at, lat, lon); // default
  const sweph = computeBirthChart(at, lat, lon, { ayanamsa: "sweph" });
  // the reported ayanamsa follows the mode
  assert.ok(Math.abs((sweph.ayanamsa - icrc.ayanamsa) - SWEPH_MINUS_ICRC) < 1e-9);
  // the ascendant is shifted by the same constant as the planets (chart stays internally consistent)
  const ascDelta = ((icrc.ascendant.longitude - sweph.ascendant.longitude + 540) % 360) - 180;
  assert.ok(Math.abs(ascDelta - SWEPH_MINUS_ICRC) < 1e-9, `ascendant delta ${ascDelta}`);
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
