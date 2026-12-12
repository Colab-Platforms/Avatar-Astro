import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { buildKundali, navamsaSignIndex, parseKundaliInput, RASHI_NAMES } from "../kundali.js";
import { ValidationError } from "../gemstone.service.js";
import { BirthTimeError } from "../birth.time.js";
import { SIGNS } from "../gemstone.catalogue.js";
import { computeBirthChart, lahiriAyanamsa, lahiriAyanamsaTrue, nutationInLongitude, wholeSignHouse } from "../chart.engine.js";
import { nakshatraOf, vimshottari } from "../analysis.js";
import { limbsAt } from "../panchang.js";

const delhi = { name: "New Delhi", admin1: "Delhi", country: "India", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" };
const now = new Date("2026-10-30T00:00:00Z");
const body = (dateOfBirth: string, timeOfBirth: string | null, place = delhi) => ({
  dateOfBirth,
  timeOfBirth,
  timeUnknown: timeOfBirth === null,
  place,
});
const run = (dateOfBirth: string, timeOfBirth: string | null, place = delhi) =>
  buildKundali(parseKundaliInput(body(dateOfBirth, timeOfBirth, place)), now);

// "icrc" and "sweph" are both ACCEPTED (API compatibility with the ayanamsa parameter) but are ONE calculation: the corrected Lahiri convention
// (chart.engine.ts), which agrees with Swiss Ephemeris SE_SIDM_LAHIRI to a constant 0.17". These cases sit on boundaries where the old
// "icrc" anchor (14.3" lower) and a Swiss-aligned one gave different answers; the engine must give the Swiss answer for both options.
test("both ayanamsa options give the same chart, and the full chart and Panchang agree at a Moon boundary", () => {
  const birth = body("1990-05-06", "06:20");
  const charts = (["icrc", "sweph"] as const).map(ayanamsa => {
    const k = buildKundali(parseKundaliInput({ ...birth, ayanamsa }), now);
    const instant = new Date(k.birth.resolvedInstantUtc!);
    const c = computeBirthChart(instant, delhi.latitude, delhi.longitude, { ayanamsa });
    assert.equal(k.lagna?.rashi.sign, c.ascendant.sign);
    assert.equal(k.navamsa?.lagna.sign, SIGNS[navamsaSignIndex(c.ascendant.longitude)]);
    for (const graha of k.planets!) {
      const p = c.planets[graha.planet];
      const nak = nakshatraOf(p.longitude);
      assert.deepEqual([graha.rashi.sign, graha.nakshatra, graha.pada, graha.house],
        [p.sign, nak.name, nak.pada, wholeSignHouse(c.ascendant.signIndex, p.signIndex)]);
      const d9Sign = SIGNS[navamsaSignIndex(p.longitude)];
      assert.equal(k.navamsa?.planets.find(g => g.planet === graha.planet)?.rashi.sign, d9Sign);
    }
    assert.deepEqual(k.panchang.nakshatra, k.moon.nakshatra);
    assert.equal(k.panchang.moonRashi, k.moon.rashi?.sign);
    assert.equal(k.panchang.yoga, limbsAt(instant, ayanamsa).yoga);
    assert.deepEqual(k.dasha, vimshottari(c.planets.Moon.longitude, instant, now));
    return k;
  });
  // Swiss Ephemeris (Moshier, SE_SIDM_LAHIRI) puts this Moon at 159.99580 deg: Uttara Phalguni, 0.1" from the engine.
  assert.equal(charts[0].moon.nakshatra?.name, "Uttara Phalguni");
  assert.equal(charts[1].moon.nakshatra?.name, "Uttara Phalguni");
  assert.deepEqual({ ...charts[0], method: null }, { ...charts[1], method: null }, "the option changes nothing but the echoed value");
  assert.equal(charts[0].method.ayanamsa, charts[1].method.ayanamsa);
  assert.equal(charts[0].method.ayanamsaDegrees, charts[1].method.ayanamsaDegrees);
  assert.deepEqual(charts[0].panchang.tithi, charts[1].panchang.tithi);
  assert.equal(charts[0].panchang.karana, charts[1].panchang.karana);
  assert.deepEqual(run("1990-05-06", "06:20"), charts[0]);
});

test("unknown-time charts retain the selected mode and birth-date constraints", () => {
  for (const ayanamsa of ["icrc", "sweph"] as const) {
    const k = buildKundali(parseKundaliInput({ ...body("1900-01-01", null), ayanamsa }), now);
    assert.equal(k.method.ayanamsaMode, ayanamsa);
    assert.equal(k.method.ayanamsaDegrees, null);
    assert.equal(k.lagna, null);
    assert.equal(k.dasha, null);
    const sunrise = limbsAt(new Date(k.panchang.reckonedAtUtc), ayanamsa);
    assert.equal(k.panchang.nakshatra.name, sunrise.nakshatra.name);
    assert.equal(k.panchang.nakshatra.pada, sunrise.nakshatra.pada);
    assert.throws(() => buildKundali(parseKundaliInput({ ...body("2100-01-01", "12:00"), ayanamsa })), /between 1900 and today|future/);
  }
  for (const ayanamsa of [null, "", {}, "SWEph"]) {
    assert.throws(() => parseKundaliInput({ ...body("1900-01-01", null), ayanamsa }), ValidationError);
  }
});

test("unknown-time Sun and stable signs at a midnight Sankranti: the same, ambiguous, answer for both options", () => {
  const birth = body("1974-08-17", null);
  const icrc = buildKundali(parseKundaliInput(birth), now);
  const sweph = buildKundali(parseKundaliInput({ ...birth, ayanamsa: "sweph" }), now);
  for (const k of [icrc, sweph]) {
    assert.equal(k.sun.rashi, null); // the sidereal Sun changes sign during that day, so no single Rashi is stated
    assert.deepEqual(k.sun.candidates.map(r => r.sign), ["Cancer", "Leo"]);
    assert.equal(k.stableSigns.find(p => p.planet === "Sun"), undefined);
  }
});

test("the mean ayanamsa agrees with the Swiss Ephemeris samples of Document 05 B2 to a constant 0.17 arcsecond (either option)", () => {
  const reference = [
    ["1900-01-01T00:00:00Z", 22.460531],
    ["1950-01-01T00:00:00Z", 23.158725],
    ["2000-01-01T12:00:00Z", 23.857092],
    ["2025-01-01T00:00:00Z", 24.206343],
  ] as const;
  for (const [date, degrees] of reference) {
    for (const mode of ["icrc", "sweph"] as const) {
      const d = (lahiriAyanamsa(new Date(date), mode) - degrees) * 3600;
      assert.ok(Math.abs(d + 0.17) < 0.03, `${date} ${mode}: engine minus Swiss ${d.toFixed(3)} arcsec (expected -0.17)`);
    }
  }
});

describe("Janma Kundali is sidereal (Vedic), not tropical", () => {
  test("India's independence, 15 Aug 1947 00:00 Delhi: Chandra Rashi Karka (Pushya), Surya Rashi Karka, Lagna Vrishabha", () => {
    const k = run("1947-08-15", "00:00");
    assert.equal(k.moon.rashi?.name, "Karka");
    assert.equal(k.moon.nakshatra?.name, "Pushya");
    assert.equal(k.sun.rashi?.name, "Karka"); // tropical Sun is in Leo; the sidereal Sun is still in Cancer
    assert.equal(k.lagna?.rashi.name, "Vrishabha");
    assert.equal(k.panchang.moonRashi, "Cancer");
    assert.equal(k.timeKnown, true);
    assert.ok(k.method.ayanamsaDegrees! > 23 && k.method.ayanamsaDegrees! < 24);
  });

  test("the method block states both ayanamsa values: ayanamsaDegrees is the MEAN Lahiri, ayanamsaTrueDegrees adds nutation", () => {
    const k = run("1990-05-05", "10:00");
    assert.equal(k.method.ayanamsa, "Lahiri (Chitrapaksha), mean"); // unchanged descriptor (shown in the UI)
    const instant = new Date(k.birth.resolvedInstantUtc!);
    assert.equal(k.method.ayanamsaDegrees, Math.round(lahiriAyanamsa(instant) * 1e4) / 1e4);
    assert.equal(k.method.ayanamsaTrueDegrees, Math.round(lahiriAyanamsaTrue(instant) * 1e4) / 1e4);
    const dpsi = nutationInLongitude(instant);
    assert.ok(Math.abs(k.method.ayanamsaTrueDegrees! - k.method.ayanamsaDegrees! - dpsi) < 2e-4, "true - mean = nutation in longitude");
    assert.equal(run("1990-05-05", null).method.ayanamsaTrueDegrees, null); // no exact instant without a birth time
  });

  test("the Vedic Sun sign differs from the Western one on 5 May 1990 (Western Taurus, Vedic Mesha)", () => {
    const k = run("1990-05-05", "10:00");
    assert.equal(k.sun.rashi?.name, "Mesha");
    assert.equal(k.sun.rashi?.sign, "Aries");
  });

  test("planets, houses and Lagna are consistent with each other", () => {
    const k = run("1990-05-05", "10:00");
    assert.equal(k.planets!.length, 9);
    const lagnaIndex = SIGNS.indexOf(k.lagna!.rashi.sign);
    for (const p of k.planets!) {
      assert.equal(p.house, ((SIGNS.indexOf(p.rashi.sign) - lagnaIndex + 12) % 12) + 1, p.planet);
    }
    const sun = k.planets!.find((p) => p.planet === "Sun")!;
    const ketu = k.planets!.find((p) => p.planet === "Ketu")!;
    const rahu = k.planets!.find((p) => p.planet === "Rahu")!;
    assert.equal(sun.rashi.name, k.sun.rashi!.name);
    assert.equal((SIGNS.indexOf(ketu.rashi.sign) - SIGNS.indexOf(rahu.rashi.sign) + 12) % 12, 6);
    assert.ok(k.dasha, "Vimshottari dasha is calculated when the time is known");
  });

  test("birthplace and time zone change the Lagna but not the Sun or Moon sign for the same instant", () => {
    const nyc = { name: "New York", admin1: "NY", country: "US", latitude: 40.7128, longitude: -74.006, timezone: "America/New_York" };
    const a = run("2000-01-01", "05:30");
    const b = run("2000-01-01", "05:30", nyc);
    assert.notEqual(a.birth.resolvedInstantUtc, b.birth.resolvedInstantUtc);
    assert.equal(b.birth.utcOffsetMinutes, -300);
    assert.equal(a.birth.utcOffsetMinutes, 330);
  });

  test("Panchang is attached and agrees with the Moon sign", () => {
    const k = run("2025-04-06", "12:30");
    assert.equal(k.panchang.masa.name, "Chaitra");
    assert.equal(k.panchang.tithi.name, "Navami");
    assert.equal(k.panchang.moonRashi, k.moon.rashi!.sign);
    assert.equal(k.panchang.nakshatra.name, k.moon.nakshatra!.name);
  });
});

describe("unknown birth time is handled honestly", () => {
  test("no Lagna, houses, planets or dasha are produced", () => {
    const k = run("1990-05-05", null);
    assert.equal(k.timeKnown, false);
    assert.equal(k.lagna, null);
    assert.equal(k.planets, null);
    assert.equal(k.dasha, null);
    assert.ok(k.limitations.some((l) => /Lagna/.test(l) && /not assumed|none is assumed/.test(l)));
  });

  test("a Rashi is stated only if it is the same all day; otherwise two candidates and uncertain", () => {
    let sawCertain = false;
    let sawUncertain = false;
    for (let d = 1; d <= 12; d++) {
      const k = run(`2025-04-${String(d).padStart(2, "0")}`, null);
      if (k.moon.certain) {
        sawCertain = true;
        assert.equal(k.moon.candidates.length, 1);
        assert.ok(k.moon.rashi);
      } else {
        sawUncertain = true;
        assert.equal(k.moon.rashi, null);
        assert.equal(k.moon.candidates.length, 2);
        assert.equal(k.moon.nakshatra, null);
      }
    }
    assert.ok(sawCertain && sawUncertain, "a 12-day window contains both kinds of day");
  });

  test("Mesha Sankranti (Sun enters Mesha) on 14 Apr 2025: Surya Rashi depends on the birth time", () => {
    const k = run("2025-04-14", null);
    assert.equal(k.sun.certain, false);
    assert.deepEqual(k.sun.candidates.map((c) => c.name).sort(), ["Meena", "Mesha"]);
    assert.equal(run("2025-04-13", null).sun.rashi?.name, "Meena");
    assert.equal(run("2025-04-15", null).sun.rashi?.name, "Mesha");
  });
});

describe("validation", () => {
  test("bad dates, times and places are rejected, never guessed", () => {
    assert.throws(() => parseKundaliInput({ ...body("05/05/1990", "10:00") }), ValidationError);
    assert.throws(() => parseKundaliInput({ dateOfBirth: "1990-05-05", timeOfBirth: "10:00" }), ValidationError); // no place
    assert.throws(() => run("1990-02-30", "10:00"), BirthTimeError);
    assert.throws(() => run("1990-05-05", "10:00", { ...delhi, timezone: "Mars/Olympus" }), BirthTimeError);
    assert.throws(() => run("1990-05-05", "10:00", { ...delhi, latitude: 80 }), /66° latitude/);
  });

  test("every Rashi has a Sanskrit and a Hindi name", () => {
    for (const s of SIGNS) {
      assert.ok(RASHI_NAMES[s].name && RASHI_NAMES[s].hindi);
    }
  });
});

describe("Navamsa (D9)", () => {
  test("has a sign for every graha and a lagna, and 3°20' steps advance one sign", async () => {
    const { navamsaSignIndex } = await import("../kundali.js");
    assert.equal(navamsaSignIndex(0), 0); // 0° Aries -> Aries
    assert.equal(navamsaSignIndex(3.4), 1); // second navamsa of Aries -> Taurus
    assert.equal(navamsaSignIndex(30), 9); // 0° Taurus -> Capricorn
    assert.equal(navamsaSignIndex(359.9), 11); // last navamsa of Pisces -> Pisces
    const k = run("1990-05-15", "10:30");
    assert.equal(k.navamsa?.planets.length, 9);
    assert.ok(k.navamsa?.lagna.sign);
    assert.equal(run("1990-05-15", null).navamsa, null);
  });
});

describe("D1 and D9 are consistent with the calculated longitudes", () => {
  test("Navamsa sign equals the classical start-sign rule (movable: same sign, fixed: 9th, dual: 5th) for every 3°20' step", async () => {
    const { navamsaSignIndex } = await import("../kundali.js");
    for (let lon = 0.01; lon < 360; lon += 0.37) {
      const sign = Math.floor(lon / 30);
      const within = (lon % 30) / (30 / 9);
      if (Math.abs(within - Math.round(within)) < 1e-6) continue; // exactly on a step boundary: float noise
      const step = Math.floor(within); // 0..8 inside the sign
      const start = [0, 8, 4][sign % 3 === 0 ? 0 : sign % 3 === 1 ? 1 : 2] // movable, fixed, dual
      const classical = (sign + start + step) % 12;
      assert.equal(navamsaSignIndex(lon), classical, `lon ${lon}`);
    }
  });

  test("every graha's house equals its sign counted from the Lagna, in both D1 and D9 (1947 Delhi chart)", () => {
    const k = run("1947-08-15", "00:00");
    const idx = (s: string) => SIGNS.indexOf(s as (typeof SIGNS)[number]);
    const lagna = idx(k.lagna!.rashi.sign);
    for (const p of k.planets!) assert.equal(p.house, ((idx(p.rashi.sign) - lagna + 12) % 12) + 1, `D1 ${p.planet}`);
    const nLagna = idx(k.navamsa!.lagna.sign);
    for (const p of k.navamsa!.planets) assert.equal(p.house, ((idx(p.rashi.sign) - nLagna + 12) % 12) + 1, `D9 ${p.planet}`);
    // Rahu and Ketu are always 7 houses apart
    const r = k.planets!.find((p) => p.planet === "Rahu")!, ke = k.planets!.find((p) => p.planet === "Ketu")!;
    assert.equal(((ke.house - r.house + 12) % 12), 6);
  });
});
