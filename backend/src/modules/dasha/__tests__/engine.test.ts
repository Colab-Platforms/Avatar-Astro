import test from "node:test";
import assert from "node:assert/strict";
import type { Planet } from "../../gemstone/gemstone.catalogue.js";
import { DASHA_ORDER, DASHA_YEARS, NAKSHATRAS, vimshottari } from "../../gemstone/analysis.js";
import {
  CYCLE_YEARS,
  DashaInputError,
  NAKSHATRA_SPAN_DEG,
  YEAR_MS,
  birthNakshatra,
  buildDashaTimeline,
  currentDasha,
  localDate,
  type DashaPeriod,
} from "../engine.js";

const BIRTH = new Date("1990-05-15T04:30:00.000Z");
const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} !~ ${b}`);
const ms = (p: DashaPeriod) => Date.parse(p.end) - Date.parse(p.start);

test("27 nakshatras: names, cyclic lords and span", () => {
  assert.equal(NAKSHATRAS.length, 27);
  const expectedLords: Planet[] = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];
  for (let i = 0; i < 27; i++) {
    const n = birthNakshatra(i * NAKSHATRA_SPAN_DEG + 0.001);
    assert.equal(n.index, i);
    assert.equal(n.name, NAKSHATRAS[i]);
    assert.equal(n.lord, expectedLords[i % 9]);
  }
  near(NAKSHATRA_SPAN_DEG, 13 + 20 / 60);
  assert.equal(DASHA_ORDER.reduce((s, p) => s + DASHA_YEARS[p], 0), CYCLE_YEARS);
});

test("nakshatra boundaries: exact start, just before the end, wrap at 0/360", () => {
  const start = birthNakshatra(NAKSHATRA_SPAN_DEG * 3);
  assert.equal(start.name, "Rohini");
  near(start.elapsedFraction, 0, 1e-9);
  const last = birthNakshatra(NAKSHATRA_SPAN_DEG * 3 - 1e-9);
  assert.equal(last.name, "Krittika");
  assert.ok(last.remainingFraction < 1e-6);
  assert.equal(birthNakshatra(360).name, "Ashwini"); // 360 == 0
  assert.equal(birthNakshatra(359.9999).name, "Revati");
  assert.equal(birthNakshatra(-0.0001).name, "Revati");
  assert.equal(birthNakshatra(720.5).name, "Ashwini");
  assert.throws(() => birthNakshatra(NaN), DashaInputError);
});

test("pada: four per nakshatra", () => {
  assert.equal(birthNakshatra(0.1).pada, 1);
  assert.equal(birthNakshatra(NAKSHATRA_SPAN_DEG * 0.26).pada, 2);
  assert.equal(birthNakshatra(NAKSHATRA_SPAN_DEG * 0.51).pada, 3);
  assert.equal(birthNakshatra(NAKSHATRA_SPAN_DEG * 0.99).pada, 4);
});

test("each of the nine possible starting Mahadashas and its balance (hand-calculated)", () => {
  // Moon exactly halfway through the first nakshatra of each lord: balance is half the lord's years.
  const lordsByFirstNak: Planet[] = ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury"];
  lordsByFirstNak.forEach((lord, i) => {
    const tl = buildDashaTimeline({ moonLongitude: (i + 0.5) * NAKSHATRA_SPAN_DEG, birthUtc: BIRTH, timeZone: "Asia/Kolkata" });
    assert.equal(tl.mahadashas[0].lord, lord);
    near(tl.balanceAtBirth.years, DASHA_YEARS[lord] / 2, 1e-9);
    // The first period ends at birth + balance.
    near((Date.parse(tl.mahadashas[0].end) - BIRTH.getTime()) / YEAR_MS, DASHA_YEARS[lord] / 2, 1e-6);
    // ...and began before birth by the elapsed half.
    near((BIRTH.getTime() - Date.parse(tl.mahadashas[0].start)) / YEAR_MS, DASHA_YEARS[lord] / 2, 1e-6);
    assert.equal(tl.mahadashas[0].startsBeforeBirth, true);
    // The sequence continues in the traditional order.
    tl.mahadashas.forEach((m, k) => assert.equal(m.lord, DASHA_ORDER[(DASHA_ORDER.indexOf(lord) + k) % 9]));
  });
});

test("Moon at 0 degrees: full 7-year Ketu balance and no period before birth", () => {
  const tl = buildDashaTimeline({ moonLongitude: 0, birthUtc: BIRTH, timeZone: "Asia/Kolkata" });
  assert.equal(tl.nakshatra.name, "Ashwini");
  near(tl.balanceAtBirth.years, 7, 1e-12);
  assert.deepEqual(tl.balanceAtBirth.ymd, { years: 7, months: 0, days: 0 });
  assert.equal(tl.mahadashas[0].start, BIRTH.toISOString());
  assert.equal(tl.mahadashas[0].startsBeforeBirth, undefined);
});

test("Moon at 20 deg (Bharani, 50% elapsed): Venus balance 10 years", () => {
  const tl = buildDashaTimeline({ moonLongitude: 20, birthUtc: BIRTH, timeZone: "Asia/Kolkata" });
  assert.equal(tl.nakshatra.name, "Bharani");
  near(tl.nakshatra.elapsedFraction, 0.5, 1e-12);
  near(tl.balanceAtBirth.years, 10, 1e-12);
});

test("Mahadashas: full 120-year coverage, contiguous, correct lengths", () => {
  const tl = buildDashaTimeline({ moonLongitude: 123.456, birthUtc: BIRTH, timeZone: "Asia/Kolkata" });
  const mds = tl.mahadashas;
  for (let i = 1; i < mds.length; i++) assert.equal(mds[i].start, mds[i - 1].end, "no gap / overlap");
  for (const m of mds) near(ms(m) / YEAR_MS, DASHA_YEARS[m.lord], 1e-6);
  assert.ok(Date.parse(mds[mds.length - 1].end) >= BIRTH.getTime() + 120 * YEAR_MS);
  assert.ok(Date.parse(mds[mds.length - 1].start) < BIRTH.getTime() + 120 * YEAR_MS);
  // After the first (partial) period the next eight cover one full cycle: total = 120 years exactly.
  const full = mds.slice(1, 10).reduce((s, m) => s + ms(m), 0);
  near(full / YEAR_MS, 120, 1e-6);
});

test("Antardashas: order, length, no gaps, sum to the parent", () => {
  const tl = buildDashaTimeline({ moonLongitude: 200.1234, birthUtc: BIRTH, timeZone: "Asia/Kolkata" });
  for (const md of tl.mahadashas) {
    const ads = md.children!;
    assert.equal(ads.length, 9);
    ads.forEach((a, k) => assert.equal(a.lord, DASHA_ORDER[(DASHA_ORDER.indexOf(md.lord) + k) % 9]));
    assert.equal(ads[0].lord, md.lord, "starts with the Mahadasha lord");
    assert.equal(ads[0].start, md.start);
    assert.equal(ads[8].end, md.end, "ends exactly on the parent end");
    for (let k = 1; k < 9; k++) assert.equal(ads[k].start, ads[k - 1].end);
    for (const a of ads) near(ms(a), (ms(md) * DASHA_YEARS[a.lord]) / 120, 2); // within 2 ms of rounding
    near(ads.reduce((s, a) => s + ms(a), 0), ms(md), 1e-6);
  }
});

test("Pratyantardashas: order, length, no gaps, sum to the parent", () => {
  const tl = buildDashaTimeline({ moonLongitude: 301.7, birthUtc: BIRTH, timeZone: "Asia/Kolkata" });
  for (const md of tl.mahadashas) for (const ad of md.children!) {
    const pds = ad.children!;
    assert.equal(pds.length, 9);
    assert.equal(pds[0].lord, ad.lord);
    pds.forEach((p, k) => assert.equal(p.lord, DASHA_ORDER[(DASHA_ORDER.indexOf(ad.lord) + k) % 9]));
    assert.equal(pds[0].start, ad.start);
    assert.equal(pds[8].end, ad.end);
    for (let k = 1; k < 9; k++) assert.equal(pds[k].start, pds[k - 1].end);
    for (const p of pds) near(ms(p), (ms(ad) * DASHA_YEARS[p.lord]) / 120, 2);
  }
});

test("the full tree is consistent end to end (no drift after 120 years)", () => {
  const tl = buildDashaTimeline({ moonLongitude: 77.7, birthUtc: BIRTH, timeZone: "Asia/Kolkata" });
  let leafs = 0;
  let prevEnd: number | null = null;
  for (const md of tl.mahadashas) for (const ad of md.children!) for (const pd of ad.children!) {
    if (prevEnd !== null) assert.equal(Date.parse(pd.start), prevEnd);
    prevEnd = Date.parse(pd.end);
    leafs++;
  }
  assert.equal(leafs, tl.mahadashas.length * 81);
});

test("leap years and calendar boundaries: local dates follow the real calendar", () => {
  // A birth on 29 Feb 2000 (leap day) at midnight IST is 28 Feb 18:30 UTC.
  const leap = new Date(Date.UTC(2000, 1, 28, 18, 30));
  const tl = buildDashaTimeline({ moonLongitude: 0, birthUtc: leap, timeZone: "Asia/Kolkata" });
  assert.equal(tl.mahadashas[0].startLocal, "2000-02-29");
  // Ketu 7 years x 365.25 d = 2556.75 d after 2000-02-29 00:00 IST = 2007-02-28 18:00 IST (the span holds two leap days).
  assert.equal(tl.mahadashas[0].endLocal, "2007-02-28");
  assert.equal(localDate(Date.UTC(2024, 1, 29, 12), "UTC"), "2024-02-29");
  assert.equal(localDate(Date.UTC(2023, 1, 28, 23, 59, 59), "UTC"), "2023-02-28");
  assert.equal(localDate(Date.UTC(2023, 2, 1, 0, 0, 0), "UTC"), "2023-03-01");
});

test("timezone: the same instant is shown as the birth place's local date", () => {
  const instant = new Date("2001-12-31T20:00:00.000Z");
  assert.equal(localDate(instant.getTime(), "Asia/Kolkata"), "2002-01-01"); // +5:30
  assert.equal(localDate(instant.getTime(), "America/New_York"), "2001-12-31"); // -5
  assert.equal(localDate(instant.getTime(), "Pacific/Auckland"), "2002-01-01"); // +13 (DST)
  // The instants themselves never depend on the zone.
  const a = buildDashaTimeline({ moonLongitude: 50, birthUtc: instant, timeZone: "Asia/Kolkata" });
  const b = buildDashaTimeline({ moonLongitude: 50, birthUtc: instant, timeZone: "America/New_York" });
  assert.equal(a.mahadashas[0].start, b.mahadashas[0].start);
  assert.equal(a.mahadashas[3].children![2].end, b.mahadashas[3].children![2].end);
});

test("invalid inputs are rejected", () => {
  assert.throws(() => buildDashaTimeline({ moonLongitude: 10, birthUtc: new Date("nope"), timeZone: "Asia/Kolkata" }), DashaInputError);
  assert.throws(() => buildDashaTimeline({ moonLongitude: 10, birthUtc: BIRTH, timeZone: "Not/AZone" }), DashaInputError);
  assert.throws(() => buildDashaTimeline({ moonLongitude: Infinity, birthUtc: BIRTH, timeZone: "UTC" }), DashaInputError);
});

test("current periods are found from the supplied time, with remaining time and upcoming changes", () => {
  const tl = buildDashaTimeline({ moonLongitude: 123.456, birthUtc: BIRTH, timeZone: "Asia/Kolkata" });
  const asOf = new Date("2026-03-10T10:00:00.000Z");
  const cur = currentDasha(tl, asOf);
  assert.ok(cur.mahadasha && cur.antardasha && cur.pratyantardasha);
  for (const p of [cur.mahadasha!, cur.antardasha!, cur.pratyantardasha!]) {
    assert.ok(Date.parse(p.start) <= asOf.getTime() && asOf.getTime() < Date.parse(p.end));
    near(p.remainingDays, (Date.parse(p.end) - asOf.getTime()) / 86_400_000, 1e-9);
  }
  assert.ok(Date.parse(cur.upcoming[0].start) > asOf.getTime());
  assert.ok(cur.upcoming.some((u) => u.level === "mahadasha"));
  // Before birth: nothing is running.
  const before = currentDasha(tl, new Date("1980-01-01T00:00:00Z"));
  assert.equal(before.mahadasha, null);
  // Changing the clock changes the answer (nothing hard-coded).
  const later = currentDasha(tl, new Date("2046-03-10T10:00:00.000Z"));
  assert.notEqual(later.mahadasha!.start, cur.mahadasha!.start);
});

test("agrees with the existing Kundali dasha (analysis.ts vimshottari) for 300 charts", () => {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < 300; i++) {
    const lon = rnd() * 360;
    const birth = new Date(Date.UTC(1940 + Math.floor(rnd() * 70), Math.floor(rnd() * 12), 1 + Math.floor(rnd() * 28), Math.floor(rnd() * 24)));
    const asOf = new Date(birth.getTime() + rnd() * 80 * YEAR_MS);
    const ref = vimshottari(lon, birth, asOf)!;
    const tl = buildDashaTimeline({ moonLongitude: lon, birthUtc: birth, timeZone: "UTC" });
    const cur = currentDasha(tl, asOf);
    assert.equal(cur.mahadasha!.lord, ref.mahadasha.lord);
    assert.equal(cur.antardasha!.lord, ref.antardasha.lord);
    assert.equal(cur.pratyantardasha!.lord, ref.pratyantardasha.lord);
    assert.equal(cur.mahadasha!.startLocal, ref.mahadasha.start);
  }
});
