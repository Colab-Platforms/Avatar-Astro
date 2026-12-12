// Display names of the twelve Rashis (English first in English, the Vedic name beside it) and the Sun ingress client.
// Names only: nothing here touches a calculation, and the dates come from the server's sidereal (Lahiri) engine.
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setLanguage } from "@/i18n";
import { RASHI_NAMES, grahaWithSanskrit, rashiPrimary, rashiSecondary, rashiWithVedic } from "@/lib/rashiNames";
import { currentIstYear, formatIstDate, istParts } from "@/lib/sunIngress";
import { zodiacSigns } from "@/data/zodiacData";
import { formatRange } from "@/components/zodiac/SunTransit";
import SUN from "@/lib/__fixtures__/sun-ingress.json";

const TABLE: [string, string, string, string][] = [
  ["aries", "Aries", "Mesha", "मेष"], ["taurus", "Taurus", "Vrishabha", "वृषभ"], ["gemini", "Gemini", "Mithuna", "मिथुन"],
  ["cancer", "Cancer", "Karka", "कर्क"], ["leo", "Leo", "Simha", "सिंह"], ["virgo", "Virgo", "Kanya", "कन्या"],
  ["libra", "Libra", "Tula", "तुला"], ["scorpio", "Scorpio", "Vrishchika", "वृश्चिक"], ["sagittarius", "Sagittarius", "Dhanu", "धनु"],
  ["capricorn", "Capricorn", "Makara", "मकर"], ["aquarius", "Aquarius", "Kumbha", "कुम्भ"], ["pisces", "Pisces", "Meena", "मीन"],
];

afterEach(async () => { await setLanguage("en"); });

describe("Rashi display names (English)", () => {
  it.each(TABLE)("%s: primary %s, secondary '%s Rashi · %s'", (id, english, vedic, deva) => {
    const sign = english;
    expect(id).toBe(sign.toLowerCase()); // internal ids are unchanged
    expect(rashiPrimary(sign)).toBe(english);
    expect(rashiSecondary(sign)).toBe(`${vedic} Rashi · ${deva}`);
    expect(rashiWithVedic(sign)).toBe(`${english} (${vedic} Rashi)`);
    // The Sanskrit name the server writes maps to the same display
    expect(rashiPrimary(vedic)).toBe(english);
  });

  it("the twelve are in sidereal order and match the app's sign data (ids, URL keys)", () => {
    expect(RASHI_NAMES.map((r) => r.sign)).toEqual(zodiacSigns.map((z) => z.name));
    expect(RASHI_NAMES.map((r) => r.key)).toEqual(zodiacSigns.map((z) => z.rashi));
  });

  it("lords carry their Sanskrit graha name in English; no outer planets exist in the table", () => {
    expect(grahaWithSanskrit("Mercury")).toBe("Mercury (Budha)");
    expect(grahaWithSanskrit("Mars")).toBe("Mars (Mangal)");
    expect(zodiacSigns.map((z) => grahaWithSanskrit(z.ruling))).toEqual([
      "Mars (Mangal)", "Venus (Shukra)", "Mercury (Budha)", "Moon (Chandra)", "Sun (Surya)", "Mercury (Budha)",
      "Venus (Shukra)", "Mars (Mangal)", "Jupiter (Guru)", "Saturn (Shani)", "Saturn (Shani)", "Jupiter (Guru)",
    ]);
  });

  it("an unknown name is returned unchanged rather than guessed", () => {
    expect(rashiPrimary("Ophiuchus")).toBe("Ophiuchus");
    expect(rashiSecondary("Ophiuchus")).toBe("");
  });
});

describe("Rashi display names (other languages keep their own Rashi names, no English words)", () => {
  it("Tamil: primary is the Tamil name, secondary the Sanskrit name and Devanagari", async () => {
    await setLanguage("ta");
    expect(rashiPrimary("Gemini")).toBe("மிதுனம்");
    expect(rashiSecondary("Gemini")).toBe("Mithuna · मिथुन");
    expect(rashiWithVedic("Gemini")).toBe("மிதுனம் (Mithuna)");
    expect(grahaWithSanskrit("Mercury")).not.toMatch(/Mercury/);
  });
  it("Hindi: the Devanagari name is already primary, so it is not repeated", async () => {
    await setLanguage("hi");
    expect(rashiPrimary("Gemini")).toBe("मिथुन");
    expect(rashiSecondary("Gemini")).toBe("Mithuna");
    expect(rashiSecondary("Aquarius")).toBe("Kumbha"); // कुंभ and कुम्भ are the same name
  });
});

describe("dictionaries: the new name and Sun ingress strings exist in all ten languages with the English placeholders", () => {
  const dir = join(__dirname, "..", "..", "i18n", "locales");
  const load = (l: string) => JSON.parse(readFileSync(join(dir, `${l}.json`), "utf8"));
  const ph = (s: string) => [...s.matchAll(/\{\{\s*[\w.]+\s*\}\}/g)].map((m) => m[0]).sort().join();
  const en = load("en");
  const KEYS = [...Object.keys(en.zodiac.names).map((k) => `names.${k}`), ...Object.keys(en.zodiac.sunIngress).map((k) => `sunIngress.${k}`)];
  it.each(["en", "hi", "mr", "ta", "te", "gu", "bn", "kn", "ml", "pa"])("%s", (lang) => {
    const z = load(lang).zodiac;
    for (const k of KEYS) {
      const [a, b] = k.split(".");
      const v = z[a]?.[b];
      expect(typeof v === "string" && v.trim().length > 0, `${lang} ${k}`).toBe(true);
      expect(ph(v), `${lang} ${k}`).toBe(ph(en.zodiac[a][b]));
      if (lang !== "en" && a === "sunIngress") expect(v, `${lang} ${k} translated`).not.toBe(en.zodiac[a][b]);
      expect(v).not.toMatch(/\b(tropical|western)\b/i);
      expect(v).not.toMatch(/[०-९૦-૯০-৯௦-௯౦-౯೦-೯൦-൯੦-੯]/); // Latin digits only
    }
    // the English glossary shows the English names; the other languages keep their own Rashi names
    const g = load(lang).glossary.rashi;
    if (lang === "en") expect(Object.entries(g).every(([k, v]) => k === v)).toBe(true);
    else expect(Object.entries(g).some(([k, v]) => k === v)).toBe(false);
  });
});

describe("Sun ingress dates (formatting only; the instants are the server's)", () => {
  it("the current IST year rolls over at IST midnight", () => {
    expect(currentIstYear(new Date("2026-12-31T18:29:00Z"))).toBe(2026);
    expect(currentIstYear(new Date("2026-12-31T18:31:00Z"))).toBe(2027);
  });
  it("IST parts and dates are read from the IST string, never shifted by the browser's zone", () => {
    expect(istParts("2026-06-15T12:54+05:30")).toEqual({ y: 2026, m: 6, d: 15, time: "12:54" });
    expect(formatIstDate("2025-05-15T00:13+05:30", "en-GB", true)).toBe("15 May 2025"); // just after IST midnight: still 15 May
  });
  it("a browser with no month names for the language (Chrome and Punjabi: '2026 M06 15') gets the app's translated month names", async () => {
    await setLanguage("pa");
    const Real = Intl.DateTimeFormat;
    const spy = vi.spyOn(Intl, "DateTimeFormat").mockImplementation(((locale: string, o: Intl.DateTimeFormatOptions) =>
      String(locale).startsWith("pa") ? { format: () => "2026 M06 15" } : new Real(locale, o)) as unknown as typeof Intl.DateTimeFormat);
    try {
      expect(formatIstDate("2026-06-15T12:54+05:30", "pa-IN-u-nu-latn", true)).toBe("15 ਜੂਨ 2026");
    } finally { spy.mockRestore(); }
  });
  it("a range across the new year names both years; others name the year once", () => {
    const y = (SUN as any)["2026"].ingresses;
    const dhanu = y.find((i: { key: string }) => i.key === "dhanu");
    const mithuna = y.find((i: { key: string }) => i.key === "mithuna");
    expect(formatRange(dhanu, "en-GB")).toBe("16 Dec 2026 – 14 Jan 2027");
    expect(formatRange(mithuna, "en-GB")).toBe("15 Jun – 16 Jul 2026");
  });
  it("the fixture is the engine's sidereal output: each Rashi entered once, contiguous, Mesha in mid-April (not the tropical 21 March)", () => {
    const y = (SUN as any)["2026"].ingresses as { key: string; entersAt: string; leavesAt: string }[];
    expect(y).toHaveLength(12);
    for (let i = 0; i < 12; i++) if (y[i].key !== "dhanu") expect(y[i].leavesAt).toBe(y[(i + 1) % 12].entersAt);
    expect(y[0].key).toBe("mesha");
    expect(y[0].entersAt.slice(0, 10)).toBe("2026-04-14");
  });
});
