import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { SunIngressError, currentIstYear, shortRange, sunIngressesForYear } from "../sunIngress.js";
import { siderealPlanetLongitude } from "../../gemstone/chart.engine.js";
import { RASHIS } from "../rashi.js";

const MIN = 60_000;
const sunRashi = (t: number) => Math.floor(siderealPlanetLongitude("Sun", new Date(t)) / 30);

/**
 * 2026 Sun ingresses (IST), from the engine. Independently checked in a sandbox against Swiss Ephemeris 2.10.03 (Lahiri, Moshier,
 * sidereal apparent Sun): every instant agrees within 0.8 minutes. They pin the engine's present output; they are not a lookup table.
 */
const EXPECTED_2026: Record<string, [string, string]> = {
  mesha: ["2026-04-14", "09:33"], vrishabha: ["2026-05-15", "06:22"], mithuna: ["2026-06-15", "12:54"], karka: ["2026-07-16", "23:40"],
  simha: ["2026-08-17", "07:59"], kanya: ["2026-09-17", "07:54"], tula: ["2026-10-17", "19:52"], vrishchika: ["2026-11-16", "19:43"],
  dhanu: ["2026-12-16", "10:25"], makara: ["2026-01-14", "15:07"], kumbha: ["2026-02-13", "04:09"], meena: ["2026-03-15", "01:03"],
};

describe("Sun ingress (Surya Sankranti), sidereal Lahiri, IST", () => {
  test("2026: one ingress into each of the twelve Rashis, at the engine's instants", () => {
    const periods = sunIngressesForYear(2026);
    assert.deepEqual(periods.map((p) => p.rashi.key), RASHIS.map((r) => r.key));
    for (const p of periods) assert.deepEqual([p.enters.date, p.enters.time], EXPECTED_2026[p.rashi.key], p.rashi.name);
  });

  test("each instant is a real sign change of the sidereal Sun (checked a minute either side)", () => {
    for (const y of [1900, 1950, 2026, 2100]) {
      for (const p of sunIngressesForYear(y)) {
        const t = p.entersAt.getTime();
        assert.equal(sunRashi(t + MIN), p.rashi.index, `${y} ${p.rashi.name} after`);
        assert.equal(sunRashi(t - MIN), (p.rashi.index + 11) % 12, `${y} ${p.rashi.name} before`);
      }
    }
  });

  test("periods are contiguous: the Sun stays in a Rashi until it enters the next", () => {
    const periods = sunIngressesForYear(2026);
    for (const p of periods) {
      const next = periods.find((q) => q.rashi.index === (p.rashi.index + 1) % 12)!;
      if (p.rashi.key !== "dhanu") assert.equal(p.leavesAt.getTime(), next.entersAt.getTime(), p.rashi.name);
    }
  });

  test("December to January: Dhanu 2026 ends at Makara Sankranti 2027, which is next year's first ingress", () => {
    const dhanu = sunIngressesForYear(2026).find((p) => p.rashi.key === "dhanu")!;
    const makara2027 = sunIngressesForYear(2027).find((p) => p.rashi.key === "makara")!;
    assert.equal(dhanu.leaves.date.slice(0, 4), "2027");
    // Two separate scans locate the same instant; the engine's bisection resolves it to 30 seconds.
    assert.ok(Math.abs(dhanu.leavesAt.getTime() - makara2027.entersAt.getTime()) <= 30_000);
    assert.deepEqual(dhanu.leaves, makara2027.enters);
    assert.equal(shortRange(dhanu), "Dec 16 - Jan 13");
    // Makara 2026 was entered in January 2026 (it is not carried over from 2025's list).
    assert.equal(sunIngressesForYear(2026).find((p) => p.rashi.key === "makara")!.enters.date, "2026-01-14");
  });

  test("the dates move between years, so no fixed table is correct: Makara 2025 ends on 12 Feb, 2026 on 13 Feb", () => {
    const end = (y: number) => sunIngressesForYear(y).find((p) => p.rashi.key === "makara")!.leaves.date;
    assert.equal(end(2025), "2025-02-12");
    assert.equal(end(2026), "2026-02-13");
  });

  test("an ingress just after IST midnight is dated by the IST day, not the UTC day", () => {
    // Vrishabha 2025 begins at 00:13 IST on 15 May, which is still 14 May in UTC.
    const v = sunIngressesForYear(2025).find((p) => p.rashi.key === "vrishabha")!;
    assert.deepEqual([v.enters.date, v.enters.time], ["2025-05-15", "00:13"]);
    assert.equal(v.entersAt.toISOString().slice(0, 10), "2025-05-14");
  });

  test("the Sun's Rashi is sidereal: on 1 April 2026 it is still in Meena (tropically it would already be Aries)", () => {
    assert.equal(sunRashi(Date.parse("2026-04-01T06:30:00Z")), 11);
  });

  test("refuses years outside the checked range instead of guessing", () => {
    assert.throws(() => sunIngressesForYear(1899), SunIngressError);
    assert.throws(() => sunIngressesForYear(2101), SunIngressError);
    assert.throws(() => sunIngressesForYear(2026.5), SunIngressError);
  });

  test("current IST year rolls over at IST midnight, not UTC midnight", () => {
    assert.equal(currentIstYear(new Date("2026-12-31T18:29:00Z")), 2026);
    assert.equal(currentIstYear(new Date("2026-12-31T18:31:00Z")), 2027);
  });
});
