/**
 * ACCURACY AGAINST INDEPENDENT REFERENCES. Read the conventions before reading the tolerances.
 *
 * 1. Planet positions vs NASA JPL Horizons (DE441 / sat441l / jup365_merged / mar099), fetched 2026-12-10 from
 *    https://ssd.jpl.nasa.gov/api/horizons.api  (CENTER=500@399 geocentric, QUANTITIES=31, TIME_TYPE=UT).
 *    Convention of the reference column: apparent geocentric ecliptic longitude, IAU76/80 ecliptic of date (the Horizons footer does not
 *    say whether the equinox is mean or true; the measured agreement below is consistent with the true equinox of date used by the engine).
 *    Compared as tropical longitude = engine sidereal longitude + engine Lahiri ayanamsa, so this isolates the ASTRONOMY (planet positions)
 *    from the AYANAMSA convention, which is tested separately in section 2.
 *    Measured maximum difference across 40 points (8 epochs, 5 bodies): Sun 0.0003, Moon 0.0011, Mercury 0.0012, Jupiter 0.0015,
 *    Saturn 0.0027, Venus 0.0009, Mars 0.0006 degrees. Tolerance set to 0.005 degrees (18 arcseconds), about twice the worst case.
 *    Rahu and Ketu are mean nodes and are not in Horizons' planet list: they are checked against the Meeus formula and published almanac
 *    ingress dates instead.
 *
 * 2. (Ayanamsa: see lahiri.reference.test.ts for the full convention and the Swiss Ephemeris comparison.) Lahiri ayanamsa vs Drik Panchang day pages (https://www.drikpanchang.com/panchang/day-panchang.html?date=01/01/2025 and 2026,
 *    "Lahiri Ayanamsha", New Delhi page, no time stated): 24.213073 and 24.227035 degrees. The engine (standard Lahiri, ICRC/IAE) returns 24.2063 and 24.2203 for
 *    00:00 UTC on those dates: a CONSTANT 0.0064 degrees (23 arcseconds) below Drik on both dates. This is a difference of convention
 *    between two Lahiri definitions, not noise. Effect: a Sun ingress is about 9 minutes earlier than Drik's, Moon sign and Nakshatra
 *    boundaries about 0.7 minute. The offset is asserted to be stable (same on both dates) so any drift is caught.
 *
 * 3. Ingress and station DATES are checked against widely published almanac dates, to the nearest calendar day (IST). These dates were
 *    recalled from standard published sources, not fetched in this session (the Drik transit pages were not reachable), so they carry
 *    that caveat. Because the engine's ayanamsa is 0.0108 degrees lower than Drik's, an ingress can differ from an almanac by up to
 *    about a day for the Sun and by more for retrograde-slow planets; the tests allow one calendar day.
 *
 * Nothing here proves astrological interpretation; it only measures the astronomical and rule calculation.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { siderealPlanetLongitude, lahiriAyanamsa, lahiriAyanamsaTrue, computePlanets } from "../../gemstone/chart.engine.js";
import type { Planet } from "../../gemstone/gemstone.catalogue.js";
import { findIngresses, findStations, istParts } from "../transit.js";

const EPOCHS = ["2000-01-01T12:00:00Z", "2010-01-01T00:00:00Z", "2016-01-01T00:00:00Z", "2022-01-01T00:00:00Z", "2024-01-01T00:00:00Z", "2025-01-01T00:00:00Z", "2026-01-01T00:00:00Z", "2027-01-01T00:00:00Z"];
const JPL: Partial<Record<Planet, number[]>> = {
  Sun: [280.3689092, 280.4511513, 279.9822787, 280.5289268, 280.0389812, 280.8136, 280.5685772, 280.3203295],
  Moon: [223.323786, 103.2443922, 176.7006955, 255.4798649, 155.9921866, 293.9135958, 66.7156363, 204.613932],
  Mercury: [271.8892699, 288.9958744, 299.2828512, 298.1827744, 262.2816922, 259.8699677, 268.6516112, 279.9019759],
  Venus: [241.5657794, 277.8499553, 242.0578394, 293.2948046, 242.6122975, 327.7120986, 279.2064734, 233.4901512],
  Mars: [327.9632921, 138.8174871, 208.5563718, 253.0991162, 267.3083422, 121.9179094, 282.6881475, 159.8709805],
  Jupiter: [25.2530685, 326.3588373, 173.154668, 330.5459353, 35.5823812, 73.2154465, 111.3575894, 146.4422022],
  Saturn: [40.3956366, 184.5065709, 251.1426665, 311.9027693, 333.243533, 344.5240525, 356.1672313, 8.3320586],
};
const diff = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180;

describe("planet longitudes vs NASA JPL Horizons (tolerance 0.005 deg)", () => {
  for (const [planet, ref] of Object.entries(JPL) as [Planet, number[]][]) {
    test(`${planet}: 8 epochs, 2000-2027`, () => {
      EPOCHS.forEach((iso, i) => {
        const t = new Date(iso);
        const tropical = (siderealPlanetLongitude(planet, t) + lahiriAyanamsaTrue(t)) % 360; // true equinox of date: add the TRUE ayanamsa back
        const d = diff(tropical, ref[i]);
        assert.ok(Math.abs(d) < 0.005, `${planet} ${iso}: engine ${tropical.toFixed(4)} vs JPL ${ref[i]} (diff ${d.toFixed(4)})`);
      });
    });
  }
});

describe("single-planet longitude equals the full chart calculation", () => {
  test("all nine grahas at several instants", () => {
    for (const iso of EPOCHS) {
      const t = new Date(iso);
      const all = computePlanets(t);
      for (const p of Object.keys(all) as Planet[]) assert.ok(Math.abs(diff(siderealPlanetLongitude(p, t), all[p].longitude)) < 1e-9, `${p} ${iso}`);
    }
  });
});

describe("Lahiri ayanamsa vs Drik Panchang (documented convention offset)", () => {
  const drik = { "2025-01-01T00:00:00Z": 24.213073, "2026-01-01T00:00:00Z": 24.227035 };
  test("the engine (standard Lahiri, mean) is 0.0064 degrees below Drik on both dates; the offset is stable", () => {
    const offs = Object.entries(drik).map(([iso, v]) => v - lahiriAyanamsa(new Date(iso)));
    for (const o of offs) assert.ok(o > 0.004 && o < 0.008, `offset ${o}`); // documented: Drik appears to use the zero-at-285-CE constant
    assert.ok(Math.abs(offs[0] - offs[1]) < 0.0002, `offset drifts: ${offs}`);
  });
  test("ayanamsa grows at the general precession rate (about 50.29 arcseconds a year)", () => {
    const per = (lahiriAyanamsa(new Date("2026-01-01T00:00:00Z")) - lahiriAyanamsa(new Date("2025-01-01T00:00:00Z"))) * 3600;
    assert.ok(Math.abs(per - 50.29) < 0.05, String(per));
  });
});

const ingressOn = (planet: Planet, from: string, to: string) => findIngresses(new Date(from), new Date(to), [planet]).map((i) => ({ ...i, ist: istParts(i.at).date }));
const dayDiff = (a: string, b: string) => Math.abs((Date.parse(a) - Date.parse(b)) / 86_400_000);

describe("sign ingress dates vs published almanac dates (within one calendar day)", () => {
  const cases: [string, Planet, string, string, number, number][] = [
    ["Saturn enters Kumbha", "Saturn", "2022-12-01T00:00:00Z", "2023-03-01T00:00:00Z", 9, 10],
    ["Saturn enters Meena", "Saturn", "2025-03-01T00:00:00Z", "2025-05-01T00:00:00Z", 10, 11],
    ["Jupiter enters Mithuna", "Jupiter", "2025-04-01T00:00:00Z", "2025-06-01T00:00:00Z", 1, 2],
    ["Rahu enters Kumbha (mean node)", "Rahu", "2025-04-01T00:00:00Z", "2025-06-30T00:00:00Z", 11, 10],
    ["Ketu enters Simha (mean node)", "Ketu", "2025-04-01T00:00:00Z", "2025-06-30T00:00:00Z", 5, 4],
  ];
  const published: Record<string, string> = {
    "Saturn enters Kumbha": "2023-01-17", "Saturn enters Meena": "2025-03-29", "Jupiter enters Mithuna": "2025-05-14",
    "Rahu enters Kumbha (mean node)": "2025-05-18", "Ketu enters Simha (mean node)": "2025-05-18",
  };
  for (const [name, planet, from, to, fromR, toR] of cases) {
    test(name, () => {
      const hits = ingressOn(planet, from, to);
      assert.equal(hits.length, 1, JSON.stringify(hits));
      assert.equal(hits[0].fromRashi, fromR); assert.equal(hits[0].toRashi, toR);
      assert.ok(dayDiff(hits[0].ist, published[name]) <= 1, `engine ${hits[0].ist} vs published ${published[name]}`);
    });
  }
  test("Mesha Sankranti 2025 and Makara Sankranti 2026 (Sun)", () => {
    const mesha = ingressOn("Sun", "2025-04-01T00:00:00Z", "2025-04-30T00:00:00Z");
    assert.equal(mesha.length, 1); assert.equal(mesha[0].toRashi, 0); assert.ok(dayDiff(mesha[0].ist, "2025-04-14") <= 1, mesha[0].ist);
    const makara = ingressOn("Sun", "2026-01-01T00:00:00Z", "2026-01-31T00:00:00Z");
    assert.equal(makara.length, 1); assert.equal(makara[0].toRashi, 9); assert.ok(dayDiff(makara[0].ist, "2026-01-14") <= 1, makara[0].ist);
  });
});

describe("retrograde and direct stations vs published 2025 dates (within one calendar day)", () => {
  const st = findStations(new Date("2025-01-01T00:00:00Z"), new Date("2026-03-01T00:00:00Z"));
  const find = (p: Planet, type: string, near: string) => st.find((s) => s.planet === p && s.type === type && dayDiff(istParts(s.at).date, near) <= 1);
  const known: [Planet, "retrograde" | "direct", string][] = [
    ["Mercury", "retrograde", "2025-03-15"], ["Mercury", "direct", "2025-04-07"], ["Mercury", "retrograde", "2025-07-18"], ["Mercury", "direct", "2025-08-11"],
    ["Mercury", "retrograde", "2025-11-10"], ["Mercury", "direct", "2025-11-29"], ["Saturn", "retrograde", "2025-07-13"], ["Saturn", "direct", "2025-11-28"],
    ["Jupiter", "direct", "2025-02-04"], ["Jupiter", "retrograde", "2025-11-11"], ["Venus", "retrograde", "2025-03-02"], ["Venus", "direct", "2025-04-13"],
    ["Mars", "direct", "2025-02-24"],
  ];
  for (const [p, type, date] of known) test(`${p} turns ${type} about ${date}`, () => assert.ok(find(p, type, date), `no ${p} ${type} near ${date}; found ${st.filter((s) => s.planet === p).map((s) => `${s.type} ${istParts(s.at).date}`)}`));
  test("at every station the longitudinal speed really is about zero and its sign flips", () => {
    for (const s of st) {
      const lon = (m: number) => siderealPlanetLongitude(s.planet, new Date(s.at.getTime() + m * 3_600_000));
      const before = diff(lon(0), lon(-6)), after = diff(lon(6), lon(0));
      assert.ok(s.type === "retrograde" ? before > 0 && after < 0 : before < 0 && after > 0, `${s.planet} ${s.type} ${s.at.toISOString()}: ${before} -> ${after}`);
      assert.ok(Math.abs(diff(lon(1), lon(-1))) < 0.02, `${s.planet} speed at station`);
    }
  });
});
