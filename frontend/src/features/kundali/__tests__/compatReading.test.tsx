import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import GunaMilanPanel from "../GunaMilanPanel";
import CompatibilityReading, { fallbackName } from "../CompatibilityReading";
import { AREAS, AREA_ORDER, areaShare, buildPartialReading, buildReading, elementMatch, summaryText } from "../compatReading";
import PartialReading from "../PartialReading";
import { gunaPercent } from "../ReadingLayout";
import { kundaliApi } from "../api";
import { setLanguage } from "@/i18n";
import { RASHI_NAMES } from "@/lib/rashiNames";
import type { MatchResult } from "../types";

const NAMES = ["Varna", "Vashya", "Tara", "Yoni", "Graha Maitri", "Gana", "Bhakoot", "Nadi"];
const MAX = [1, 2, 3, 4, 5, 6, 7, 8];
const koots = (scores: number[]) => NAMES.map((koota, i) => ({ koota, max: MAX[i], score: scores[i], a: "x", b: "y", note: "n" }));
const rashi = (sign: string) => ({ sign, name: sign, hindi: sign });
const chart = (venus: string | null) => ({ lagna: null, navamsa: null, planets: venus ? [{ planet: "Venus", rashi: rashi(venus), degreeInSign: 3, house: 5, nakshatra: "Bharani", pada: 1 }] : null }) as never;
const make = (scores: number[], moons = ["Leo", "Scorpio"], venus: [string | null, string | null] = ["Taurus", "Pisces"], over: Partial<MatchResult["ashtakoota"]> = {}, mangal = [false, false]): MatchResult => ({
  a: chart(venus[0]), b: chart(venus[1]),
  ashtakoota: {
    total: scores.reduce((s, n) => s + n, 0), max: 36, kootas: koots(scores), doshas: [], band: "Good (25 to 31)", method: ["m"],
    moons: { a: { sign: moons[0], nakshatra: "Magha", pada: 1 }, b: { sign: moons[1], nakshatra: "Anuradha", pada: 2 } }, ...over,
  },
  mangal: { a: { present: mangal[0], marsHouse: 3, note: "a" }, b: { present: mangal[1], marsHouse: 5, note: "b" }, verdict: "v" },
} as never);
const FULL = [1, 2, 3, 4, 5, 6, 7, 8];
const ZERO = [0, 0, 0, 0, 0, 0, 0, 0];

describe("compatReading rules (only existing Koota scores are used)", () => {
  it("maps each area to a fixed set of Kootas and yields a 0..1 share, never a new score", () => {
    for (const id of AREA_ORDER) for (const k of AREAS[id]) expect(NAMES).toContain(k);
    expect(areaShare(koots(FULL), "emotional")).toBe(1);
    expect(areaShare(koots(ZERO), "harmony")).toBe(0);
    // Graha Maitri 5/5 + Vashya 0/2 for communication = 5/7
    expect(areaShare(koots([0, 0, 0, 0, 5, 0, 0, 0]), "communication")).toBeCloseTo(5 / 7, 5);
  });

  it("levels follow the 0.75 / 0.4 cut-offs and the total is carried through unchanged", () => {
    const strong = buildReading(make(FULL), "A", "B");
    expect(strong.total).toBe(36);
    expect(strong.strengths.every((s) => s.level === "strong")).toBe(true);
    const weak = buildReading(make(ZERO), "A", "B");
    expect(weak.total).toBe(0);
    expect(weak.strengths.every((s) => s.level === "growing")).toBe(true);
    expect(weak.guidance.length).toBeGreaterThanOrEqual(3);
  });

  it("is deterministic and never produces percentages, guarantees or outcome predictions", () => {
    const r1 = JSON.stringify(buildReading(make([1, 0, 3, 2, 5, 3, 0, 8]), "A", "B"));
    const r2 = JSON.stringify(buildReading(make([1, 0, 3, 2, 5, 3, 0, 8]), "A", "B"));
    expect(r1).toBe(r2);
    for (const scores of [FULL, ZERO, [1, 0, 3, 2, 5, 3, 0, 8]]) {
      const text = JSON.stringify(buildReading(make(scores), "A", "B")) + summaryText(buildReading(make(scores), "A", "B"), "A", "B");
      expect(text).not.toMatch(/%|percent|guarantee|will (marry|divorce|last|fail)|doomed|unknown/i);
    }
  });

  it("raises doshas and a one-sided Mangal gently, and only when the engine reports them", () => {
    const base = buildReading(make(FULL), "A", "B");
    expect(base.challenges.join(" ")).not.toMatch(/Nadi|Mangal|energy and wellbeing/i);
    const dosha = buildReading(make(FULL, undefined, undefined, { doshas: [{ name: "Nadi Dosha", present: true, cancelled: false, note: "" }] }), "A", "B");
    expect(dosha.challenges.join(" ")).toMatch(/not a verdict/);
    const cancelled = buildReading(make(FULL, undefined, undefined, { doshas: [{ name: "Nadi Dosha", present: true, cancelled: true, note: "" }] }), "A", "B");
    expect(cancelled.challenges.join(" ")).not.toMatch(/energy and wellbeing/);
    expect(buildReading(make(FULL, undefined, undefined, {}, [true, false]), "A", "B").challenges.join(" ")).toMatch(/Mangal/);
    expect(buildReading(make(FULL, undefined, undefined, {}, [true, true]), "A", "B").challenges.join(" ")).not.toMatch(/Mangal/);
  });

  it("classifies Moon-sign elements", () => {
    expect(elementMatch("Aries", "Leo")).toBe("same");
    expect(elementMatch("Aries", "Gemini")).toBe("supportive");
    expect(elementMatch("Taurus", "Cancer")).toBe("supportive");
    expect(elementMatch("Aries", "Cancer")).toBe("different");
    expect(elementMatch("Nonsense", "Cancer")).toBe("unknown");
  });
});

describe("CompatibilityReading", () => {
  it("shows the overview, two affection cards, five strengths and guidance, with the unchanged total", () => {
    render(<CompatibilityReading res={make([1, 0, 3, 2, 5, 3, 0, 8])} names={["Asha", "Ravi"]} swapped={false} />);
    expect(screen.getByTestId("cr-overview")).toHaveTextContent("Asha");
    expect(screen.getByTestId("cr-overview")).toHaveTextContent("Ravi");
    expect(screen.getByTestId("cr-bond")).toHaveAttribute("aria-label", expect.stringContaining("22 out of 36"));
    expect(screen.getByTestId("cr-score-meaning")).toHaveTextContent(/not a measure of love/);
    expect(screen.getByTestId("cr-profile-1")).toHaveTextContent("Asha");
    expect(screen.getByTestId("cr-profile-2")).toHaveTextContent("Ravi");
    expect(screen.getByTestId("cr-affection")).toHaveTextContent(/cannot say who loves more/);
    for (const id of AREA_ORDER) expect(screen.getByTestId(`cr-area-${id}`)).toBeInTheDocument();
    expect(screen.getByTestId("cr-guidance")).toBeInTheDocument();
    // The only percentage is the Guna share (22 of 36); no person gets one and nothing claims who loves more.
    expect(document.body.textContent!.match(/\d+%/g)).toEqual(["61%"]);
    expect(screen.getByTestId("cr-percent")).toHaveTextContent("61%");
    expect(screen.getByTestId("cr-percent-meaning")).toHaveTextContent(/not the chance of a successful relationship/);
    expect(screen.getByTestId("cr-affection")).not.toHaveTextContent(/%|shows more love|loves more than/i);
  });

  it("sections appear in the required order", () => {
    render(<CompatibilityReading res={make(FULL)} names={["Asha", "Ravi"]} swapped={false} />);
    const ids = Array.from(document.querySelectorAll("[data-testid^='cr-']")).map((e) => e.getAttribute("data-testid")).filter((x) => ["cr-overview", "cr-affection", "cr-strengths", "cr-guidance"].includes(x!));
    expect(ids).toEqual(["cr-overview", "cr-affection", "cr-strengths", "cr-guidance"]);
  });

  it("keeps the user's Person 1 first when the engine swapped the pair (male first)", () => {
    // engine order: Ravi (a), Asha (b); swapped=true means the user's Person 1 (Asha) is b
    render(<CompatibilityReading res={make(FULL)} names={["Ravi", "Asha"]} swapped={true} />);
    expect(screen.getByTestId("cr-profile-1")).toHaveTextContent("Asha");
    expect(screen.getByTestId("cr-profile-1")).toHaveTextContent(/Scorpio|Vrischika|Moon in/); // b's Moon, not a's
    expect(screen.getByTestId("cr-profile-2")).toHaveTextContent("Ravi");
  });

  it("falls back to Partner 1 / Partner 2 instead of showing 'unknown' for a missing name", () => {
    expect(fallbackName("", 2)).toBe("Partner 2");
    expect(fallbackName("  ", 1)).toBe("Partner 1");
    expect(fallbackName(undefined, 1)).toBe("Partner 1");
    expect(fallbackName(" Asha ", 1)).toBe("Asha");
    render(<CompatibilityReading res={make(FULL)} names={["", ""]} swapped={false} />);
    expect(screen.getByTestId("cr-overview")).toHaveTextContent("Partner 1");
    expect(screen.getByTestId("cr-overview")).toHaveTextContent("Partner 2");
    expect(document.body.textContent).not.toMatch(/unknown|undefined|null/i);
  });

  it("without Venus data it still shows a Moon-based profile and no Venus line", () => {
    render(<CompatibilityReading res={make(FULL, undefined, [null, null])} names={["Asha", "Ravi"]} swapped={false} />);
    expect(screen.getByTestId("cr-profile-1")).not.toHaveTextContent(/Venus in/);
    expect(screen.getByTestId("cr-profile-1")).toHaveTextContent(/Moon in/);
  });
});

describe("GunaMilanPanel keeps every traditional calculation, now inside an optional section", () => {
  const place = { id: "1", name: "Delhi", admin1: null, country: "India", latitude: 28.6, longitude: 77.2, timezone: "Asia/Kolkata", label: "Delhi" };
  const people = [
    { name: "Asha", gender: "Female", day: "15", month: "8", year: "1992", time: "18:15", place },
    { name: "Ravi", gender: "Male", day: "22", month: "11", year: "1991", time: "10:30", place },
  ] as never;
  beforeEach(() => vi.restoreAllMocks());

  it("shows the reading first and the Vedic detail (8 Kootas, doshas, Mangal, charts, method) under 'Explore your Vedic compatibility'", async () => {
    vi.spyOn(kundaliApi, "match").mockResolvedValue(make([1, 0, 3, 2, 5, 3, 0, 8]));
    render(<GunaMilanPanel people={people} onAddDetails={() => {}} />);
    await waitFor(() => expect(screen.getByTestId("guna-result")).toBeInTheDocument());
    const result = screen.getByTestId("guna-result");
    const reading = within(result).getByTestId("compat-reading");
    const details = within(result).getByTestId("vedic-details") as HTMLDetailsElement;
    expect(details.open).toBe(false); // optional, collapsed by default
    expect(details).toHaveTextContent("Explore your Vedic compatibility");
    // reading precedes the details in the page
    expect(reading.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // none of the technical content is in the main reading
    expect(reading.textContent).not.toMatch(/Ashtakoota|Koota|Nadi|Bhakoot|Mangal|Graha Drishti|Dosha/);
    // all of it is preserved in the details
    expect(within(details).getByTestId("guna-table").querySelectorAll("tbody tr")).toHaveLength(8);
    expect(details).toHaveTextContent(/Mangal Dosha/);
    expect(details).toHaveTextContent(/22 \/ 36 Guna/);
    expect(within(details).getByTestId("guna-method")).toBeInTheDocument();
  });


});

describe("buildPartialReading: missing birth time or place", () => {
  const person = (moonSigns: string[], extra = {}) => ({ timeGiven: false, placeGiven: false, moonSigns, nakshatras: ["Magha"], venusSign: null, chart: null, mangal: null, ...extra });
  const names = ["Varna", "Vashya", "Tara", "Yoni", "Graha Maitri", "Gana", "Bhakoot", "Nadi"] as const;
  const maxes = [1, 2, 3, 4, 5, 6, 7, 8];
  const res = (min: number, max: number, share: (i: number) => [number, number]) => ({
    mode: "partial" as const,
    a: person(["Leo", "Virgo"]), b: person(["Scorpio"]),
    total: { min, max, of: 36 as const },
    kootas: names.map((koota, i) => ({ koota, max: maxes[i], low: share(i)[0], high: share(i)[1] })),
    doshas: [{ name: "Nadi Dosha" as const, status: "uncertain" as const }, { name: "Bhakoot Dosha" as const, status: "uncertain" as const }],
    mangalVerdict: null, limitations: [],
  });

  it("states no area, dosha or midpoint when the possible answers disagree", () => {
    const r = buildPartialReading(res(8, 28, (i) => [0, maxes[i]]), "Asha", "Ravi");
    expect(r.summary).toMatch(/between 8 and 28 out of 36/);
    expect(r.strengths.every((a) => a.level === null)).toBe(true);
    const text = JSON.stringify(r);
    expect(text).not.toMatch(/\b18\b|%|undefined|NaN/);
    expect(text).not.toMatch(/Nadi|Bhakoot|Mangal/);
    expect(text).not.toMatch(/easy match|strong match|Nothing stands out/);
  });

  it("states an area only when every possible birth moment gives the same level", () => {
    const r = buildPartialReading(res(36, 36, (i) => [maxes[i], maxes[i]]), "Asha", "Ravi");
    expect(r.strengths.every((a) => a.level !== null)).toBe(true);
  });
});

describe("the Guna percentage is only the share of 36 points", () => {
  const person = (timeGiven: boolean, placeGiven: boolean) => ({ timeGiven, placeGiven, moonSigns: ["Leo"], nakshatras: ["Magha"], venusSign: null, chart: null, mangal: null });

  it("rounds an exact score and keeps a range as a range", () => {
    expect([gunaPercent(18), gunaPercent(24), gunaPercent(30), gunaPercent(0), gunaPercent(36)]).toEqual(["50%", "67%", "83%", "0%", "100%"]);
    expect(gunaPercent(17.5, 19)).toBe("49–53%");
  });

  for (const [label, time, place] of [["no birth time", false, true], ["no birthplace", true, false], ["neither", false, false]] as const) {
    it(`${label}: shows the score and percentage as ranges, with no midpoint`, () => {
      const res = {
        mode: "partial" as const, a: person(time, place), b: person(true, true), total: { min: 17.5, max: 19, of: 36 as const },
        kootas: NAMES.map((koota, i) => ({ koota, max: MAX[i], low: 0, high: MAX[i] })), doshas: [], mangalVerdict: null, limitations: [],
      };
      render(<PartialReading res={res} names={["Asha", "Ravi"]} swapped={false} onAddDetails={() => {}} />);
      expect(screen.getByTestId("cr-percent")).toHaveTextContent("49–53%");
      expect(screen.getByTestId("cr-bond")).toHaveTextContent("17.5–19 out of 36");
      expect(document.body.textContent).not.toMatch(/(?<!–)\b51%|18\.25/);
      expect(screen.getByTestId("cr-profile-1")).toHaveTextContent(/Depends on the missing birth details/); // no Venus sign: said, not guessed
    });
  }
});

describe("the results reading is fully translated in every locale", () => {
  const person = (moonSigns: string[], venusSign: string, timeGiven: boolean) => ({ timeGiven, placeGiven: false, moonSigns, nakshatras: ["Magha"], venusSign, chart: null, mangal: null });
  const partial = {
    mode: "partial" as const,
    a: person(["Leo", "Virgo"], "Taurus", false), b: person(["Scorpio"], "Pisces", true),
    total: { min: 8, max: 28, of: 36 as const },
    kootas: NAMES.map((koota, i) => ({ koota, max: MAX[i], low: i < 4 ? MAX[i] : 0, high: MAX[i] })),
    doshas: [{ name: "Nadi Dosha" as const, status: "uncertain" as const }, { name: "Bhakoot Dosha" as const, status: "present" as const }],
    mangalVerdict: null, limitations: [],
  };
  /** Visible text plus accessibility labels, without the Vedic rashi names that every language shows in Latin script on purpose. */
  const spoken = () => {
    const labels = Array.from(document.querySelectorAll("[aria-label]")).map((e) => e.getAttribute("aria-label"));
    return RASHI_NAMES.reduce((s, r) => s.split(r.vedic).join(""), [document.body.textContent, ...labels].join(" "));
  };
  afterEach(async () => { cleanup(); await setLanguage("en"); });

  it("English wording of the missing-detail notes matches what the engine reports", () => {
    render(<PartialReading res={partial} names={["Asha", "Ravi"]} swapped={false} onAddDetails={() => {}} />);
    const items = Array.from(screen.getByTestId("partial-limitations").querySelectorAll("li")).map((li) => li.textContent);
    expect(items.slice(0, 2)).toEqual(["Asha: birth time and birthplace were not given.", "Ravi: birthplace was not given."]);
    expect(items).toHaveLength(4);
  });

  for (const lang of ["hi", "mr", "ta", "te", "gu", "bn", "kn", "ml", "pa"] as const) {
    it(`${lang}: complete and partial results show no English text`, async () => {
      await setLanguage(lang);
      for (const scores of [FULL, ZERO, [1, 0, 3, 2, 5, 3, 0, 8]]) {
        const view = render(<CompatibilityReading res={make(scores, ["Aries", "Cancer"], undefined, {}, [true, false])} names={["अ", ""]} swapped={false} />);
        expect(spoken()).not.toMatch(/[A-Za-z]{2,}|\{\{/);
        view.unmount();
      }
      render(<PartialReading res={partial} names={["अ", ""]} swapped={true} onAddDetails={() => {}} />);
      expect(spoken()).not.toMatch(/[A-Za-z]{2,}|\{\{/);
    });
  }
});
