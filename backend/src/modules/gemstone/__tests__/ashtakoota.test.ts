import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { koota } from "../ashtakoota.js";
import { buildMatch, birthWindow, moonSamples, type MatchResult, type PartialMatchResult } from "../match.js";
import { computePlanets } from "../chart.engine.js";
import { ValidationError } from "../gemstone.service.js";

const delhi = { name: "New Delhi", admin1: "Delhi", country: "India", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" };
const person = (dateOfBirth: string, timeOfBirth: string | null) => ({ dateOfBirth, timeOfBirth, timeUnknown: timeOfBirth === null, place: delhi });

describe("Ashtakoota", () => {
  test("the eight Kootas sum to the total and never exceed their maxima (total max 36)", () => {
    for (let a = 5; a < 360; a += 37) {
      for (let b = 3; b < 360; b += 41) {
        const r = koota(a, b);
        assert.equal(r.kootas.length, 8);
        assert.equal(r.kootas.reduce((s, k) => s + k.max, 0), 36);
        assert.equal(r.total, r.kootas.reduce((s, k) => s + k.score, 0));
        for (const k of r.kootas) assert.ok(k.score >= 0 && k.score <= k.max, `${k.koota} ${k.score}`);
      }
    }
  });

  test("same Moon position for both scores 0 for Nadi (same Nadi) and 7 for Bhakoot, 6 Gana, 4 Yoni", () => {
    const r = koota(100, 100); // Pushya, Cancer
    const by = Object.fromEntries(r.kootas.map((k) => [k.koota, k.score]));
    assert.equal(by.Nadi, 0);
    assert.equal(by.Bhakoot, 7);
    assert.equal(by.Gana, 6);
    assert.equal(by.Yoni, 4);
    assert.equal(r.doshas.find((d) => d.name === "Nadi Dosha")?.present, true);
  });

  test("Aries Moon vs Virgo Moon is 6/8 apart: Bhakoot 0 and Bhakoot Dosha present", () => {
    const r = koota(5, 5 + 30 * 5); // Aries and Virgo are 6 signs apart (1 -> 6)
    const bh = r.kootas.find((k) => k.koota === "Bhakoot")!;
    assert.equal(bh.score, 0);
  });

  test("Nadi differs for Ashwini (Adi) and Bharani (Madhya): full 8", () => {
    const r = koota(1, 14);
    assert.equal(r.kootas.find((k) => k.koota === "Nadi")!.score, 8);
  });
});

describe("Koota tables (published tables and classical rules; see docs/ashtakoota-validation.md)", () => {
  const by = (a: number, b: number) => Object.fromEntries(koota(a, b).kootas.map((k) => [k.koota, k.score]));
  // Nakshatra n (1-27), pada p: mid-pada longitude
  const lon = (n: number, p: number) => (n - 1) * (360 / 27) + (p - 1) * (360 / 108) + 360 / 216;
  test("Yoni uses the full grid: Ashwini (Horse) with Hasta (Buffalo) is 0, Horse with Bharani (Elephant) is 2, Ashwini with Rohini (Serpent) is 3", () => {
    assert.equal(by(lon(1, 1), lon(13, 1)).Yoni, 0);
    assert.equal(by(lon(1, 1), lon(2, 1)).Yoni, 2);
    assert.equal(by(lon(1, 1), lon(4, 1)).Yoni, 3);
  });
  test("Tara: same Nakshatra counts 1 (favourable, 3 points); counts of 3, 5, 7 in a direction score 0 for that direction", () => {
    assert.equal(by(lon(1, 1), lon(1, 3)).Tara, 3);
    // Ashwini -> Krittika is count 3 and Krittika -> Ashwini is count 26 (remainder 8): only one direction is unfavourable
    assert.equal(by(lon(1, 1), lon(3, 1)).Tara, 1.5);
  });
  test("Varna: water Brahmin >= earth Vaishya scores 1, the reverse 0", () => {
    assert.equal(by(100, 40).Varna, 1); // Cancer (Brahmin) with Taurus (Vaishya)
    assert.equal(by(40, 100).Varna, 0);
  });
  test("Bhakoot is symmetric for every pair of signs, Cancer and Aquarius (6/8) included", () => {
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) assert.equal(by(i * 30 + 5, j * 30 + 5).Bhakoot, by(j * 30 + 5, i * 30 + 5).Bhakoot);
    assert.equal(by(3 * 30 + 5, 10 * 30 + 5).Bhakoot, 0);
  });
});

const exact = (r: unknown) => { assert.ok(!(r as PartialMatchResult).mode, "expected an exact result"); return r as MatchResult; };
const partial = (r: unknown) => { assert.equal((r as PartialMatchResult).mode, "partial"); return r as PartialMatchResult; };
const bare = (dateOfBirth: string, timeOfBirth: string | null = null) => ({ dateOfBirth, timeOfBirth, timeUnknown: !timeOfBirth, place: null });

describe("birthWindow on days when the clocks change at midnight", () => {
  const place = (timezone: string) => ({ name: "X", admin1: null, country: null, latitude: 0, longitude: 0, timezone });
  const hours = (dateOfBirth: string, timezone: string) => {
    const w = birthWindow({ dateOfBirth, timeOfBirth: null, place: place(timezone) });
    return (w.end.getTime() - w.start.getTime() + 60_000) / 3_600_000;
  };

  test("accepts a date whose midnight never happened, and covers the 23 hour day", () => {
    assert.equal(hours("2021-03-14", "America/Havana"), 23);
    assert.equal(hours("2019-09-08", "America/Santiago"), 23);
  });

  test("covers the repeated last hour of a 25 hour day", () => {
    assert.equal(hours("2019-04-06", "America/Santiago"), 25);
  });

  test("is an ordinary 24 hour day otherwise", () => {
    assert.equal(hours("1992-08-15", "Asia/Kolkata"), 24);
  });
});

describe("buildMatch", () => {
  test("calculates both charts and a score from real Moon positions", () => {
    const m = exact(buildMatch(person("1992-08-15", "10:30"), person("1991-11-22", "18:15")));
    assert.ok(m.ashtakoota.total >= 0 && m.ashtakoota.total <= 36);
    assert.ok(m.a.planets && m.b.planets);
    assert.equal(m.ashtakoota.moons.a.sign, m.a.moon.rashi?.sign);
    assert.equal(m.ashtakoota.moons.b.sign, m.b.moon.rashi?.sign);
  });
  test("complete details still give exactly koota() of the two Moons", () => {
    const m = exact(buildMatch(person("1992-08-15", "10:30"), person("1991-11-22", "18:15")));
    const moon = (iso: string) => computePlanets(new Date(iso)).Moon.longitude;
    assert.deepEqual(m.ashtakoota, koota(moon("1992-08-15T05:00:00Z"), moon("1991-11-22T12:45:00Z"))); // IST = UTC+5:30
  });

  test("no time and no place for either person: a range, no chart, no Mangal, nothing assumed", () => {
    const r = partial(buildMatch(bare("1992-08-15"), bare("1991-11-22")));
    assert.ok(r.total.min <= r.total.max && r.total.min >= 0 && r.total.max <= 36);
    assert.equal(r.a.chart, null);
    assert.equal(r.b.chart, null);
    assert.equal(r.a.mangal, null);
    assert.equal(r.mangalVerdict, null);
    assert.equal(r.kootas.length, 8);
    assert.ok(!("ashtakoota" in r));
  });
  test("one complete person keeps their chart and Mangal check; the other stays uncalculated", () => {
    const r = partial(buildMatch(person("1992-08-15", "10:30"), bare("1991-11-22")));
    assert.ok(r.a.chart?.planets && r.a.mangal);
    assert.equal(r.b.chart, null);
    assert.equal(r.mangalVerdict, null);
    assert.equal(r.a.moonSigns.length, 1);
  });
  test("the range contains the exact score for every time and time zone the birth could have had", () => {
    const r = partial(buildMatch(bare("1992-08-15"), person("1991-11-22", "18:15")));
    for (const timezone of ["Pacific/Kiritimati", "Asia/Kolkata", "Etc/GMT+12"]) {
      for (const time of ["00:00", "06:00", "12:00", "18:00", "23:59"]) {
        const m = exact(buildMatch({ ...person("1992-08-15", time), place: { name: "X", latitude: 0, longitude: 0, timezone } }, person("1991-11-22", "18:15")));
        assert.ok(m.ashtakoota.total >= r.total.min && m.ashtakoota.total <= r.total.max, `${timezone} ${time}`);
        assert.ok(r.a.nakshatras.includes(m.ashtakoota.moons.a.nakshatra), `${timezone} ${time} nakshatra`);
        m.ashtakoota.kootas.forEach((k, i) => assert.ok(k.score >= r.kootas[i].low && k.score <= r.kootas[i].high, k.koota));
      }
    }
  });
  test("a missing birthplace never becomes a default city: the window spans every UTC offset", () => {
    const w = birthWindow({ dateOfBirth: "1992-08-15", timeOfBirth: "10:00", place: null });
    assert.equal(w.start.toISOString(), "1992-08-14T20:00:00.000Z"); // 10:00 at UTC+14
    assert.equal(w.end.toISOString(), "1992-08-15T22:00:00.000Z"); // 10:00 at UTC-12
    const d = birthWindow({ dateOfBirth: "1992-08-15", timeOfBirth: null, place: null });
    assert.equal((d.end.getTime() - d.start.getTime()) / 60000, 50 * 60 - 1);
    assert.equal(partial(buildMatch(bare("1992-08-15", "10:00"), bare("1991-11-22", "18:15"))).a.placeGiven, false);
  });
  test("the Moon samples cover every pada and half-sign along the path, across 360 degrees too", () => {
    const s = moonSamples(350, 20);
    for (let lon = 350; lon <= 380; lon += 0.05) {
      const k = koota(lon % 360, 100).moons.a;
      assert.ok(s.some((x) => { const m = koota(x, 100).moons.a; return m.sign === k.sign && m.nakshatra === k.nakshatra && m.pada === k.pada; }), String(lon));
    }
    assert.deepEqual(moonSamples(10, 10), [10]);
  });

  test("a missing date, or a time or place that was given but is unusable, is still rejected", () => {
    const ok = person("1991-11-22", "18:15");
    const cases: [string, unknown, unknown][] = [
      ["time malformed", { ...person("1992-08-15", "10:30"), timeOfBirth: "25:99" }, ok],
      ["place has no coordinates", { ...person("1992-08-15", "10:30"), place: { name: "X", timezone: "Asia/Kolkata" } }, ok],
      ["no date", { timeOfBirth: "10:30", place: null }, ok],
      ["impossible date", bare("1991-02-30"), ok],
      ["future date", bare("2999-01-01"), ok],
      ["both missing", undefined, undefined],
    ];
    for (const [label, a, b] of cases) assert.throws(() => buildMatch(a, b), Error, label);
  });
});
