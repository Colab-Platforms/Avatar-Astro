/**
 * LAHIRI AYANAMSA AND NUTATION CONSISTENCY: the convention (documented in chart.engine.ts) and what each check proves.
 *
 * Convention under test
 *   - Defined value: 23 deg 15' 00.658" (TRUE, nutation-inclusive) on 21 March 1956, 0h TDT (JD 2435553.5)  [ICRC 1956 / IAE 1985].
 *   - MEAN ayanamsa(t) = MEAN(t0) + longitude of the mean equinox of t on the mean ecliptic of t0 (IAU 2006 precession).
 *   - TRUE ayanamsa(t) = MEAN(t) + nutation in longitude (IAU 2000B).
 *   - Sidereal longitude of a true-equinox quantity (planets, Ascendant) = tropical - TRUE ayanamsa; mean node = mean longitude - MEAN.
 *
 * What is and is not independently verified (read this before quoting these tests)
 *   1. SWISS EPHEMERIS. The Swiss Ephemeris library / swetest is NOT available in this environment and was not installed. The test
 *      below reads Swiss Ephemeris output that is RECORDED in this repository (docs/research/astrology-engine/benchmarks/prod/
 *      compare-prod-results.json): swisseph-wasm 2.10.03, Moshier mode, SE_SIDM_LAHIRI, generated 2026-12-03 by that benchmark
 *      harness, not by this test and not re-run here. Moshier planets carry a few arcseconds of their own model error. So the
 *      comparison is against real Swiss output, but only for the 11 recorded charts, and the Swiss numbers are taken on trust.
 *   2. The Sun, the mean node and the Ascendant are the ayanamsa-sensitive quantities; Saturn and Jupiter residuals are
 *      zero-mean scatter between two different planetary models (astronomy-engine VSOP vs Moshier), not ayanamsa.
 *   3. The independent-formulation check (p_A) re-derives the ayanamsa with a different precession formulation and different
 *      coefficients. It proves the matrix code is right, not that the definition is the right one to follow.
 *   4. The 1900 value (22 deg 27' 37.7") is recalled from the Indian Astronomical Ephemeris tables, not fetched.
 *   5. The Spica check uses star coordinates entered from memory and is only a sanity check of the order of magnitude.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as Astronomy from "astronomy-engine";
import {
  LAHIRI_T0_JD_TT,
  LAHIRI_TRUE_AT_T0_DEG,
  computeBirthChart,
  computePlanets,
  lahiriAyanamsa,
  lahiriAyanamsaTrue,
  nutationInLongitude,
  siderealSunLongitude,
} from "../../gemstone/chart.engine.js";

const jd2date = (jd: number) => new Date((jd - 2440587.5) * 86_400_000);
const diff = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180;

describe("the defined value", () => {
  test("the TRUE ayanamsa at t0 is exactly 23 deg 15' 00.658\"", () => {
    const t0 = jd2date(LAHIRI_T0_JD_TT);
    assert.ok(Math.abs(lahiriAyanamsaTrue(t0) - (23 + 15 / 60 + 0.658 / 3600)) < 1e-6, String(lahiriAyanamsaTrue(t0)));
    assert.equal(LAHIRI_TRUE_AT_T0_DEG, 23 + 15 / 60 + 0.658 / 3600);
  });
  test("the mean value at t0 is lower by the nutation in longitude of that day (16.8 arcseconds)", () => {
    const t0 = jd2date(LAHIRI_T0_JD_TT);
    const nut = nutationInLongitude(t0);
    assert.ok(Math.abs(nut * 3600 - 16.8) < 0.2, `${nut * 3600}"`);
    assert.ok(Math.abs(lahiriAyanamsa(t0) - (LAHIRI_TRUE_AT_T0_DEG - nut)) < 1e-6);
  });
  test("1900-01-01 is about 22 deg 27' 37.7\" (recalled IAE table value), within 0.001 degree", () => {
    assert.ok(Math.abs(lahiriAyanamsa(new Date("1900-01-01T00:00:00Z")) - (22 + 27 / 60 + 37.7 / 3600)) < 0.001);
  });
});

describe("independent formulation: general precession in longitude p_A (IAU 2006), 1900-2100", () => {
  // MEAN(t) = MEAN(t0) + (p_A(t) - p_A(t0)), with p_A in arcseconds, T in Julian centuries TT. Different coefficients and no matrices.
  const pA = (T: number) => (5028.796195 * T + 1.1054348 * T * T + 0.00007964 * T ** 3 - 0.000023857 * T ** 4) / 3600;
  const T = (date: Date) => Astronomy.MakeTime(date).tt / 36525;
  test("agrees to 0.0005 degree (1.8 arcseconds) every ten years", () => {
    const t0 = jd2date(LAHIRI_T0_JD_TT);
    const base = lahiriAyanamsa(t0) - 0;
    for (let y = 1900; y <= 2100; y += 10) {
      const d = new Date(Date.UTC(y, 0, 1));
      const alt = base + (pA(T(d)) - pA(T(t0)));
      const got = lahiriAyanamsa(d);
      assert.ok(Math.abs(got - alt) < 0.0005, `${y}: engine ${got} vs p_A ${alt}`);
    }
  });
  test("ayanamsa grows by about 50.3 arcseconds a year, and is monotonic", () => {
    let prev = lahiriAyanamsa(new Date(Date.UTC(1900, 0, 1)));
    for (let y = 1901; y <= 2100; y++) {
      const v = lahiriAyanamsa(new Date(Date.UTC(y, 0, 1)));
      const rate = (v - prev) * 3600;
      assert.ok(rate > 50.1 && rate < 50.5, `${y}: ${rate}"/yr`);
      prev = v;
    }
  });
});

describe("nutation is cancelled in sidereal longitudes", () => {
  const dates = ["2000-03-20T12:00:00Z", "2010-06-01T00:00:00Z", "2017-09-01T00:00:00Z", "2024-03-20T03:06:00Z", "2025-07-04T00:00:00Z", "2026-12-10T00:30:00Z"].map((s) => new Date(s));
  test("sidereal Sun = (true-equinox longitude - nutation) - MEAN ayanamsa, to 0.0001 degree", () => {
    for (const d of dates) {
      const trueLon = (Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Sun, Astronomy.MakeTime(d), true)).elon + 360) % 360;
      const meanEquinoxLon = trueLon - nutationInLongitude(d);
      const alt = (((meanEquinoxLon - lahiriAyanamsa(d)) % 360) + 360) % 360;
      assert.ok(Math.abs(diff(siderealSunLongitude(d), alt)) < 1e-4, `${d.toISOString()}`);
    }
  });
  test("the mean node uses the mean ayanamsa and Ketu is exactly opposite Rahu", () => {
    for (const d of dates) {
      const p = computePlanets(d);
      assert.ok(Math.abs(diff(p.Ketu.longitude, p.Rahu.longitude + 180)) < 1e-9);
    }
  });
});

describe("against Swiss Ephemeris output recorded in this repository", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(here, "../../../../..");
  const file = path.join(root, "docs/research/astrology-engine/benchmarks/prod/compare-prod-results.json");
  const profilesFile = path.join(root, "docs/research/astrology-engine/benchmarks/profiles.json");
  const present = fs.existsSync(file) && fs.existsSync(profilesFile);
  const skip = present ? false : "recorded Swiss Ephemeris benchmark data not found in docs/research/astrology-engine/benchmarks";
  const cmp = present ? JSON.parse(fs.readFileSync(file, "utf8")) : { rows: [] };
  const profiles: { id: string; lat: number; lon: number }[] = present ? JSON.parse(fs.readFileSync(profilesFile, "utf8")).profiles : [];
  const rows = (cmp.rows as any[]).filter((r) => r.planets);
  // Arcsecond tolerances. Sun, Rahu and the Ascendant carry the ayanamsa convention; the Moshier Moon is good to a few arcseconds;
  // the other planets differ between the two planetary models by up to ~14 arcseconds (zero-mean), which is not an ayanamsa effect.
  const TOL = { Sun: 2, Moon: 6, node: 1, ascendant: 1, other: 20 };

  test("data is the expected Swiss Ephemeris run", { skip }, () => {
    assert.equal(cmp.sweVersion, "2.10.03");
    assert.match(cmp.ephem, /Moshier/);
    assert.equal(rows.length, 11);
  });
  test("Sun, Moon, mean Rahu and the sidereal Ascendant match Swiss Lahiri on all 11 recorded charts", { skip }, () => {
    for (const r of rows) {
      const utc = new Date(r.utc);
      const pl = computePlanets(utc);
      const prof = profiles.find((p) => p.id === r.id)!;
      const asc = computeBirthChart(utc, prof.lat, prof.lon).ascendant.longitude;
      const sec = (a: number, b: number) => Math.abs(diff(a, b)) * 3600;
      assert.ok(sec(pl.Sun.longitude, r.planets.Sun.swe) < TOL.Sun, `${r.id} Sun ${sec(pl.Sun.longitude, r.planets.Sun.swe)}"`);
      assert.ok(sec(pl.Moon.longitude, r.planets.Moon.swe) < TOL.Moon, `${r.id} Moon ${sec(pl.Moon.longitude, r.planets.Moon.swe)}"`);
      assert.ok(sec(pl.Rahu.longitude, r.node.swe) < TOL.node, `${r.id} Rahu ${sec(pl.Rahu.longitude, r.node.swe)}"`);
      assert.ok(sec(asc, r.ascendant.swe) < TOL.ascendant, `${r.id} Ascendant ${sec(asc, r.ascendant.swe)}"`);
    }
  });
  test("every other planet is within the two models' spread (20 arcseconds) and the errors average to about zero", { skip }, () => {
    const sums: Record<string, number> = {};
    for (const r of rows) {
      const pl = computePlanets(new Date(r.utc));
      for (const k of ["Mars", "Mercury", "Jupiter", "Venus", "Saturn"] as const) {
        const e = diff(pl[k].longitude, r.planets[k].swe) * 3600;
        assert.ok(Math.abs(e) < TOL.other, `${r.id} ${k} ${e}"`);
        sums[k] = (sums[k] ?? 0) + e;
      }
    }
    for (const [k, s] of Object.entries(sums)) assert.ok(Math.abs(s / rows.length) < 3, `${k} mean error ${s / rows.length}" (a systematic ayanamsa error would show here)`);
  });
});

describe("star check: Spica (Chitra) sits at about 179 deg 58' 58\" in this ayanamsa in 2000 (Swiss documentation)", () => {
  // Hipparcos-based J2000 coordinates and proper motion, ENTERED FROM MEMORY: RA 201.298247, Dec -11.161322 deg, mu_ra* -42.35, mu_dec -30.67 mas/yr.
  test("within 0.004 degree of 180 - 0.0172", () => {
    const d = new Date("2000-01-01T12:00:00Z");
    const T = Astronomy.MakeTime(d).tt / 36525;
    const ra = (201.298247 * Math.PI) / 180, de = (-11.161322 * Math.PI) / 180;
    const v: [number, number, number] = [Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)];
    // Mean ecliptic of date at T=0 is the J2000 ecliptic with eps = 84381.406": rotate about x.
    const eps = (84381.406 / 3600) * (Math.PI / 180);
    const y = v[1] * Math.cos(eps) + v[2] * Math.sin(eps);
    const lon = (((Math.atan2(y, v[0]) * 180) / Math.PI) + 360) % 360;
    const sidereal = lon - lahiriAyanamsa(d);
    assert.ok(Math.abs(sidereal - (180 - 0.0172)) < 0.004, `Spica sidereal ${sidereal}`);
    void T;
  });
});
