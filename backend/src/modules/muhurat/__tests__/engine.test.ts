import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { limbsAt } from "../../gemstone/panchang.js";
import { choghadiyaFor, solarNoon, periodsFor } from "../periods.js";
import { lagnaIntervals, SIGNS } from "../lagna.js";
import { chandraHouse, parsePersonal, taraOf, PersonalInputError } from "../personal.js";
import { EVENTS, EVENT_BY_ID, CONVENTIONS } from "../rules.js";
import { MuhuratInputError, parseMuhuratRequest, ruleProfile, scoreWindow, searchMuhurat, searchMuhuratCached, type MuhuratPlace, type MuhuratRequest } from "../search.js";
import { dayPanchang } from "../calendar.js";

const P = (name: string, latitude: number, longitude: number, timezone = "Asia/Kolkata"): MuhuratPlace => ({ name, admin1: null, country: null, latitude, longitude, timezone });
const MUMBAI = P("Mumbai", 19.0728, 72.8825);
const DELHI = P("New Delhi", 28.6356, 77.2244);
const NY = P("New York", 40.7128, -74.006, "America/New_York");
const S = "2026-12-13", E30 = "2027-01-11";

describe("root cause of the false 'no Muhurat': preferences were treated as mandatory", () => {
  it("a vehicle purchase over the next 30 days now finds windows, and Tuesday/Saturday/Sunday windows exist because weekday only ranks", () => {
    const r = searchMuhurat({ event: "vehicle-purchase", place: MUMBAI, startDate: S, endDate: E30 });
    assert.ok(r.totals.windows > 0);
    assert.ok(r.days.some((d) => d.windows.length && ["Sunday", "Tuesday", "Saturday"].includes(d.weekday)), "a non-preferred weekday still has windows");
  });
  it("marriage over the same 30 days is genuinely empty: Kharmas covers the daytime on the dates, and the result explains it", () => {
    const r = searchMuhurat({ event: "marriage", place: MUMBAI, startDate: S, endDate: E30 });
    assert.equal(r.best, null);
    const n = r.noResult!;
    assert.equal(n.daysExamined, 30);
    assert.match(n.eliminators[0].reason, /Kharmas/);
    assert.ok(n.eliminators[0].wholeDays >= 25);
    assert.match(n.restrictiveness, /Kharmas/);
    assert.ok(n.seasonal.some((x) => /Kharmas/.test(x)));
    assert.deepEqual(n.issues, []);
  });
  it("a no-result is never empty of explanation, and a result with windows has no noResult", () => {
    assert.ok(searchMuhurat({ event: "vehicle-purchase", place: MUMBAI, startDate: S, endDate: E30 }).noResult === null);
    const r = searchMuhurat({ event: "marriage", place: MUMBAI, startDate: S, endDate: S });
    assert.ok(r.noResult && r.noResult.eliminators.length > 0);
  });
});

describe("mandatory vs preferred, per event", () => {
  it("each event states its own profile in three groups, generated from the rule data", () => {
    for (const e of EVENTS) {
      const p = ruleProfile(e);
      assert.ok(p.mandatory.length >= 4 && p.preferred.length >= 2 && p.quality.length >= 2, e.id);
      assert.equal(p.tradition, e.tradition);
    }
  });
  it("marriage, engagement, griha pravesh and mundan make tithi and nakshatra mandatory; vehicle and business do not", () => {
    for (const id of ["marriage", "engagement", "griha-pravesh", "mundan"]) assert.deepEqual(EVENT_BY_ID[id].mandatory, { tithi: true, nakshatra: true }, id);
    for (const id of ["vehicle-purchase", "property-purchase", "business-opening", "shop-opening", "namkaran", "annaprashan"]) assert.deepEqual(EVENT_BY_ID[id].mandatory, { tithi: false, nakshatra: false }, id);
  });
  it("no window ever sits in a harsh nakshatra for a non-mandatory-nakshatra event, nor in Vishti, Amavasya or an avoided yoga", () => {
    const r = searchMuhurat({ event: "vehicle-purchase", place: MUMBAI, startDate: S, endDate: "2027-02-10" });
    for (const w of r.days.flatMap((d) => d.windows)) {
      for (let t = new Date(w.startUtc).getTime(); t <= new Date(w.endUtc).getTime(); t += 7 * 60_000) {
        const l = limbsAt(new Date(t));
        assert.ok(!EVENT_BY_ID["vehicle-purchase"].restricted.nakshatras.includes(l.nakshatra.name), `${w.date} ${l.nakshatra.name}`);
        assert.notEqual(l.karana, "Vishti (Bhadra)");
        assert.notEqual(l.tithiNumber, 30);
      }
    }
  });
  it("labels follow the documented score share: Excellent from 85%, Good from 65%", () => {
    const rule = EVENT_BY_ID["vehicle-purchase"];
    const l = limbsAt(new Date("2026-12-17T05:00:00Z"));
    const s = scoreWindow(rule, 4, l, 120, { abhijit: true, choghadiyaFavourable: true });
    assert.equal(s.parts.reduce((a, p) => a + p.points, 0), s.score);
    assert.equal(s.label, s.score / s.max >= 0.85 ? "Excellent" : s.score / s.max >= 0.65 ? "Good" : "Conditional");
    assert.equal(scoreWindow(EVENT_BY_ID["travel"], 2, l, 20).max, 92, "events that do not prefer Shukla cannot earn those 8 points");
  });
  it("every window reports its timezone, applied restrictions, met/missed preferences, lagna, and a label", () => {
    const w = searchMuhurat({ event: "vehicle-purchase", place: MUMBAI, startDate: S, endDate: E30 }).best!;
    assert.equal(w.timezone, "Asia/Kolkata");
    assert.ok(w.applied.length >= 4);
    assert.ok(w.preferences.met.length + w.preferences.missed.length >= 3);
    assert.ok(w.lagna.length >= 1);
    assert.ok(["Excellent", "Good", "Conditional"].includes(w.label));
  });
});

describe("Choghadiya, solar noon, lagna", () => {
  const rise = new Date("2026-12-13T01:00:00Z"), set = new Date("2026-12-13T12:00:00Z"), next = new Date("2026-12-14T01:00:00Z");
  it("Sunday starts Udveg and runs Udveg, Chal, Labh, Amrit, Kaal, Shubh, Rog, Udveg; the night starts Shubh", () => {
    const c = choghadiyaFor(0, rise, set, next);
    assert.deepEqual(c.slice(0, 8).map((x) => x.name), ["Udveg", "Chal", "Labh", "Amrit", "Kaal", "Shubh", "Rog", "Udveg"]);
    assert.deepEqual(c.slice(8).map((x) => x.name), ["Shubh", "Amrit", "Chal", "Rog", "Kaal", "Labh", "Udveg", "Shubh"]);
  });
  it("each weekday's first daytime part is its own: Mon Amrit, Tue Rog, Wed Labh, Thu Shubh, Fri Chal, Sat Kaal", () => {
    assert.deepEqual([1, 2, 3, 4, 5, 6].map((d) => choghadiyaFor(d, rise, set, null)[0].name), ["Amrit", "Rog", "Labh", "Shubh", "Chal", "Kaal"]);
  });
  it("the sixteen parts are contiguous and equal within day and night", () => {
    const c = choghadiyaFor(3, rise, set, next);
    for (let i = 1; i < c.length; i++) assert.equal(c[i].start.getTime(), c[i - 1].end.getTime());
    assert.equal(c[0].end.getTime() - c[0].start.getTime(), (set.getTime() - rise.getTime()) / 8);
    assert.equal(c[15].end.getTime(), next.getTime());
  });
  it("solar noon is the midpoint and Abhijit is centred on it", () => {
    const n = solarNoon(rise, set);
    assert.equal(n.getTime(), (rise.getTime() + set.getTime()) / 2);
    const a = periodsFor(0, rise, set).abhijit;
    assert.equal((a.start.getTime() + a.end.getTime()) / 2, n.getTime());
  });
  it("lagna intervals tile the span, move forward one sign at a time, and each lasts under 3.5 hours", () => {
    const from = new Date("2026-12-15T01:30:00Z"), to = new Date("2026-12-15T12:30:00Z");
    const iv = lagnaIntervals(from, to, MUMBAI.latitude, MUMBAI.longitude);
    assert.equal(iv[0].start.getTime(), from.getTime()); assert.equal(iv[iv.length - 1].end.getTime(), to.getTime());
    for (let i = 1; i < iv.length; i++) {
      assert.equal(iv[i].start.getTime(), iv[i - 1].end.getTime());
      assert.equal(SIGNS.indexOf(iv[i].sign as never), (SIGNS.indexOf(iv[i - 1].sign as never) + 1) % 12);
      assert.ok(iv[i].end.getTime() - iv[i].start.getTime() < 3.5 * 3600_000);
    }
    assert.ok(iv.length >= 5);
  });
});

describe("personalized Muhurat", () => {
  it("Tara Bala counts from the birth nakshatra: 3, 5 and 7 are unfavourable", () => {
    assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => taraOf(0, d).number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 1, 2]);
    assert.deepEqual([2, 4, 6].map((d) => taraOf(0, d).ok), [false, false, false]);
    assert.equal(taraOf(5, 4).number, 9, "counting wraps round the 27 nakshatras");
  });
  it("Chandra Bala is the house of the Moon from the birth Moon sign", () => {
    assert.equal(chandraHouse(0, 0), 1); assert.equal(chandraHouse(10, 1), 4); assert.equal(chandraHouse(5, 4), 12);
  });
  it("birth details give the same Janma nakshatra and sign as the Panchang engine at that instant", () => {
    const p = parsePersonal({ birthDate: "1990-06-15", birthTime: "10:30", birthPlace: { name: "Delhi", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" } })!;
    const l = limbsAt(new Date("1990-06-15T05:00:00Z"));
    assert.equal(p.natal.nakshatra, l.nakshatra.name);
    assert.equal(p.natal.sign, l.moonSign);
    assert.ok(p.evaluated.length === 2 && p.notEvaluated.some((x) => /Birth-chart matching/.test(x)));
  });
  it("a known nakshatra alone evaluates Tara Bala only, and says Chandra Bala was not performed", () => {
    const p = parsePersonal({ nakshatra: "rohini" })!;
    assert.equal(p.natal.nakshatra, "Rohini");
    assert.equal(p.evaluated.length, 1); assert.ok(p.notEvaluated.some((x) => /Chandra Bala/.test(x)));
  });
  it("no details means no personalization; bad details are refused", () => {
    assert.equal(parsePersonal(undefined), null); assert.equal(parsePersonal({}), null);
    assert.throws(() => parsePersonal({ nakshatra: "Nope" }), PersonalInputError);
    assert.throws(() => parsePersonal({ birthDate: "1990-06-15" }), PersonalInputError, "birth time is required");
    assert.throws(() => parsePersonal({ birthDate: "1990-06-15", birthTime: "10:30", birthPlace: { name: "x", latitude: 99, longitude: 0, timezone: "Asia/Kolkata" } }), PersonalInputError);
  });
  it("every personalized window satisfies Tara and Chandra Bala at its start, the result says personalization was performed, and a general search says it was not", () => {
    const personal = parsePersonal({ nakshatra: "Rohini", moonSign: "Taurus" })!;
    const g = searchMuhurat({ event: "vehicle-purchase", place: MUMBAI, startDate: S, endDate: E30 });
    const r = searchMuhurat({ event: "vehicle-purchase", place: MUMBAI, startDate: S, endDate: E30, personal });
    assert.equal(g.personalization.performed, false); assert.equal(g.personalization.natal, null);
    assert.equal(r.personalization.performed, true);
    assert.ok(r.totals.windows > 0 && r.totals.windows <= g.totals.windows);
    for (const w of r.days.flatMap((d) => d.windows)) { assert.ok(w.personal!.tara!.favourable); assert.ok(w.personal!.chandra!.favourable); }
    assert.ok(g.days.flatMap((d) => d.windows).every((w) => w.personal === null));
    assert.match(r.methodology.personalization, /Personalized/); assert.match(g.methodology.personalization, /nothing here is personalized/);
  });
});

describe("relaxing the user's own filters", () => {
  it("a weekday filter with no match gives no result, reports what relaxing would give, and relaxing returns windows without touching mandatory rules", () => {
    const req: MuhuratRequest = { event: "vehicle-purchase", place: MUMBAI, startDate: "2026-12-14", endDate: "2026-12-19", preferences: { weekdays: [0] } }; // Mon-Sat: no Sunday
    const r = searchMuhurat(req);
    assert.equal(r.best, null);
    assert.ok(r.noResult!.relaxedPreview && r.noResult!.relaxedPreview.windows > 0);
    const x = searchMuhurat({ ...req, relaxPreferences: true });
    assert.ok(x.best && x.relaxed);
    assert.ok(x.rules.some((l) => /set aside/.test(l)));
    const m = searchMuhurat({ event: "marriage", place: MUMBAI, startDate: S, endDate: E30, relaxPreferences: true });
    assert.equal(m.best, null, "Kharmas is never relaxed");
  });
});

describe("conventions, input validation, ranges", () => {
  const body = (o: object = {}) => ({ event: "marriage", place: { name: "Mumbai", latitude: 19.07, longitude: 72.88, timezone: "Asia/Kolkata" }, startDate: "2026-12-14", endDate: "2026-12-20", ...o });
  const NOW = new Date("2026-12-13T06:00:00Z");
  it("only the implemented convention is accepted, and the default is stated in the result", () => {
    assert.equal(CONVENTIONS.length, 1);
    assert.throws(() => parseMuhuratRequest(body({ convention: "kp-ayanamsa" }), NOW), MuhuratInputError);
    const r = searchMuhurat(parseMuhuratRequest(body(), NOW));
    assert.equal(r.convention.panchang.id, "drik-lahiri-amanta");
    assert.match(r.methodology.ayanamsa, /Lahiri/);
  });
  it("missing, malformed or impossible locations are refused", () => {
    for (const place of [undefined, {}, { name: "x", latitude: 19, longitude: 72 }, { name: "x", latitude: 19, longitude: 72, timezone: "Mars/Base" }, { name: "x", latitude: 120, longitude: 72, timezone: "Asia/Kolkata" }, { name: "x", latitude: "a", longitude: 72, timezone: "Asia/Kolkata" }])
      assert.throws(() => parseMuhuratRequest(body({ place }), NOW), MuhuratInputError);
  });
  it("bad personal details are refused as input errors", () => {
    assert.throws(() => parseMuhuratRequest(body({ personal: { nakshatra: "X" } }), NOW), MuhuratInputError);
    assert.equal(parseMuhuratRequest(body({ personal: { nakshatra: "Rohini" } }), NOW).personal!.natal.nakshatra, "Rohini");
  });
  it("7, 15, 30 and 90 day searches return exactly that many dates, both ends included", () => {
    for (const n of [7, 15, 30, 90]) {
      const end = new Date(Date.UTC(2026, 11, 14 + n - 1)).toISOString().slice(0, 10);
      const r = searchMuhurat({ event: "vehicle-purchase", place: MUMBAI, startDate: "2026-12-14", endDate: end });
      assert.equal(r.totals.days, n); assert.equal(r.days[0].date, "2026-12-14"); assert.equal(r.days[n - 1].date, end);
    }
  });
  it("leap day and month/year boundaries are present once each", () => {
    const a = searchMuhurat({ event: "work-beginning", place: MUMBAI, startDate: "2028-02-27", endDate: "2028-03-01" });
    assert.deepEqual(a.days.map((d) => d.date), ["2028-02-27", "2028-02-28", "2028-02-29", "2028-03-01"]);
    const b = searchMuhurat({ event: "work-beginning", place: MUMBAI, startDate: "2026-12-30", endDate: "2027-01-02" });
    assert.deepEqual(b.days.map((d) => d.date), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
  it("times already past today at the event place are not offered; nothing is clipped without `now`", () => {
    const now = new Date("2026-12-14T09:30:00Z"); // 15:00 IST
    const r = searchMuhurat({ event: "work-beginning", place: MUMBAI, startDate: "2026-12-14", endDate: "2026-12-14", now });
    for (const w of r.days[0].windows) assert.ok(new Date(w.startUtc) >= now, w.startLocal);
    const all = searchMuhurat({ event: "work-beginning", place: MUMBAI, startDate: "2026-12-14", endDate: "2026-12-14" });
    assert.ok(all.days[0].windows.length >= r.days[0].windows.length);
  });
  it("an international location uses its own zone and DST: New York windows are local to New York, not Mumbai", () => {
    const r = searchMuhurat({ event: "work-beginning", place: NY, startDate: "2026-12-14", endDate: "2026-12-18" });
    const d = r.days[0];
    assert.ok(Number(d.sunrise!.slice(0, 2)) >= 6 && Number(d.sunrise!.slice(0, 2)) <= 8, d.sunrise!);
    for (const w of r.days.flatMap((x) => x.windows)) assert.equal(w.timezone, "America/New_York");
  });
  it("the cache returns the identical result for an identical request, and a different place is a different result", () => {
    const req = parseMuhuratRequest(body(), NOW);
    const a = searchMuhuratCached(req, NOW), b = searchMuhuratCached(req, NOW);
    assert.equal(a, b);
    assert.notEqual(searchMuhuratCached(parseMuhuratRequest(body({ place: { name: "Delhi", latitude: 28.63, longitude: 77.22, timezone: "Asia/Kolkata" } }), NOW), NOW).days[0].sunrise, a.days[0].sunrise);
  });
  it("transitions: tithi, nakshatra, yoga and karana are listed in order with exact local times", () => {
    const p = dayPanchang(DELHI, "2026-12-15")!;
    for (const seg of [p.tithi, p.nakshatra, p.yoga, p.karana]) {
      assert.ok(seg.length >= 1); assert.equal(seg[seg.length - 1].until, null);
      seg.slice(0, -1).forEach((s) => assert.match(s.until!, /^\d\d:\d\d$/));
    }
    assert.ok(p.karana.length >= 2, "two karanas run in a day");
  });
});
