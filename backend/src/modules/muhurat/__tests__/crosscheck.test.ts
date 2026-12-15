/**
 * Cross-check against Drik Panchang daily pages for the five cities, Tuesday 15 December 2026 (read from
 * https://www.drikpanchang.com/panchang/day-panchang.html with the city's geoname id, date 15/12/2026). Drik prints whole minutes.
 * Differences are measured, not assumed away: DIFF_TOLERANCE_MIN is the largest disagreement this test accepts, and the measured
 * maximum is stated in docs/muhurat-validation.md.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { dayPanchang } from "../calendar.js";
import { searchMuhurat, type MuhuratPlace } from "../search.js";

const city = (name: string, latitude: number, longitude: number): MuhuratPlace => ({ name, admin1: null, country: "India", latitude, longitude, timezone: "Asia/Kolkata" });
const mins = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const DIFF_TOLERANCE_MIN = 3;

// 24-hour local times from Drik. Sunrise/sunset were not returned for Bengaluru, Kolkata (sunset only) and Chennai by the fetch; those are not asserted.
const REF = [
  { p: city("Mumbai", 19.0728, 72.8825), rise: "07:04", set: "18:03", rahu: ["15:18", "16:41"], yama: ["09:49", "11:11"], gulika: ["12:34", "13:56"], abhijit: ["12:12", "12:56"] },
  { p: city("New Delhi", 28.6356, 77.2244), rise: "07:06", set: "17:26", rahu: ["14:51", "16:09"], yama: ["09:41", "10:59"], gulika: ["12:16", "13:34"], abhijit: ["11:56", "12:37"] },
  { p: city("Bengaluru", 12.9719, 77.5937), rise: null, set: null, rahu: ["15:05", "16:31"], yama: ["09:24", "10:49"], gulika: ["12:15", "13:40"], abhijit: ["11:52", "12:37"] },
  { p: city("Kolkata", 22.5697, 88.3697), rise: "06:09", set: "16:55", rahu: ["14:13", "15:34"], yama: ["08:50", "10:11"], gulika: ["11:32", "12:52"], abhijit: ["11:10", "11:53"] },
  { p: city("Chennai", 13.0827, 80.2707), rise: null, set: null, rahu: ["14:54", "16:20"], yama: ["09:14", "10:39"], gulika: ["12:04", "13:29"], abhijit: ["11:41", "12:27"] },
] as const;

const near = (got: string | null | undefined, want: string, what: string) => assert.ok(got && Math.abs(mins(got) - mins(want)) <= DIFF_TOLERANCE_MIN, `${what}: engine ${got} vs Drik ${want}`);

describe("five cities, 15 Dec 2026, against Drik Panchang", () => {
  for (const r of REF) {
    it(`${r.p.name}: periods, Abhijit, sunrise/sunset where read, and the shared Panchang transitions`, () => {
      const day = searchMuhurat({ event: "work-beginning", place: r.p, startDate: "2026-12-15", endDate: "2026-12-15" }).days[0];
      if (r.rise) near(day.sunrise, r.rise, "sunrise");
      if (r.set) near(day.sunset, r.set, "sunset");
      const per = (l: string) => day.avoidedPeriods.find((x) => x.label === l)!;
      near(per("Rahu Kalam").startLocal, r.rahu[0], "rahu start"); near(per("Rahu Kalam").endLocal, r.rahu[1], "rahu end");
      near(per("Yamaganda").startLocal, r.yama[0], "yama start"); near(per("Yamaganda").endLocal, r.yama[1], "yama end");
      near(per("Gulika Kalam").startLocal, r.gulika[0], "gulika start"); near(per("Gulika Kalam").endLocal, r.gulika[1], "gulika end");
      near(day.abhijit!.startLocal, r.abhijit[0], "abhijit start"); near(day.abhijit!.endLocal, r.abhijit[1], "abhijit end");
      const p = dayPanchang(r.p, "2026-12-15")!;
      assert.equal(p.tithi[0].name, "Shukla Shashthi"); near(p.tithi[0].until, "21:19", "tithi end");
      assert.equal(p.nakshatra[0].name, "Dhanishta"); near(p.nakshatra[0].until, "11:52", "nakshatra end");
      assert.equal(p.yoga[0].name, "Harshana"); near(p.yoga[0].until, "13:38", "yoga end");
      assert.deepEqual(p.karana.slice(0, 2).map((k) => k.name), ["Kaulava", "Taitila"]);
      near(p.karana[0].until, "08:21", "karana 1 end"); near(p.karana[1].until, "21:19", "karana 2 end");
    });
  }
  it("the same date gives different sunrise, sunset and avoidance windows in different cities (east rises earlier)", () => {
    const d = REF.map((r) => searchMuhurat({ event: "work-beginning", place: r.p, startDate: "2026-12-15", endDate: "2026-12-15" }).days[0]);
    const byName = Object.fromEntries(REF.map((r, i) => [r.p.name, d[i]]));
    assert.ok(mins(byName["Kolkata"].sunrise!) < mins(byName["Mumbai"].sunrise!), "Kolkata sunrise before Mumbai");
    assert.ok(mins(byName["New Delhi"].sunset!) < mins(byName["Mumbai"].sunset!), "Delhi sunset before Mumbai in December");
    assert.equal(new Set(d.map((x) => x.avoidedPeriods[0].startLocal)).size, 5, "five different Rahu Kalam starts");
  });
});
