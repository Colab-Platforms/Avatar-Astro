// Covers every key added or reworded in the Vedic conversion, in ALL ten locales (the broader dictionary test stops at its first
// assertion because of unrelated, older gaps, so it cannot vouch for these). For each key: present, translated (not left as the
// English text), the same {{placeholders}} and <tags> as English, no non-Latin digits, and no Western-system wording.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const dir = join(__dirname, "..", "locales");
const LANGS = ["en", "hi", "mr", "ta", "te", "gu", "bn", "kn", "ml", "pa"] as const;
const load = (l: string) => JSON.parse(readFileSync(join(dir, `${l}.json`), "utf8"));
const flat = (o: any, p = "", out: Record<string, string> = {}) => { for (const [k, v] of Object.entries(o)) typeof v === "object" && v ? flat(v, p + k + ".", out) : (out[p + k] = String(v)); return out; };
const en = flat(load("en"));

const PREFIXES = [
  "horoscope.page.subtitle", "horoscope.page.choose", "horoscope.page.loading", "horoscope.page.prompt", "horoscope.weekly.prompt", "features.zodiac.subtitle",
  "zodiac.education.b",
  "compat.vedicTitle", "compat.form.intro", "compat.form.whyAsk", "compat.form.compare", "compat.form.forGuna", "compat.errors.needTimePlace",
  "compat.loading.", "compat.results.howMade", "compat.results.disclaimer", "compat.edu.", "gunaMilan.intro", "gunaText.faq.compatibility.",
  "kundali.panels.rashi.surya", "kundali.panels.rashi.chandra", "kundali.panels.rashi.siderealNote", "birthChart.hero.surya", "birthChart.hero.chandra",
  "birthChart.hero.desc", "birthChart.card.chandraLabel", "birthChart.card.moonUncertain", "kundali.growth.notice.noMoon", "birthChart.form.intro",
  "birthChart.education.b0.paragraphs.1", "birthChart.education.b2.list.0", "birthChart.education.b4.list.1", "gunaText.faq.zodiac.0.answer",
  "gunaText.faq.birthChart.0.answer", "kundali.insight.moon.title", "birthChart.loading.step1", "birthChart.loading.description", "birthChart.results.disclaimer",
  "zodiac.detail.profileEyebrow", "zodiac.detail.datesNote", "zodiac.detail.compatibleSigns", "zodiac.detail.compatNote", "zodiac.detail.beyondSunSign",
  "compatReading.",
  "zodiac.detail.exploreBody", "seva.horoscopes.description", "zodiac.detail.disclaimer", "zodiac.page.datesNote", "horoscope.daily.systemNote", "horoscope.weekly.basis", "horoscope.basis.",
];
const keys = Object.keys(en).filter((k) => PREFIXES.some((p) => k === p || k.startsWith(p)));
const placeholders = (s: string) => [...s.matchAll(/\{\{\s*[\w.]+\s*\}\}/g)].map((m) => m[0].replace(/\s/g, "")).sort();
const tags = (s: string) => [...s.matchAll(/<\/?[a-z]+>/gi)].map((m) => m[0]).sort();
// Strings that legitimately stay close to English (only a name or a placeholder) are listed here; nothing else may.
const SAME_OK = new Set<string>(["compatReading.ui.sentence"]); // "{{text}}." is only a placeholder and the full stop

describe("the Vedic conversion's strings exist and are translated in every locale", () => {
  it("covers a meaningful set of keys", () => { expect(keys.length).toBeGreaterThan(110); });

  for (const lang of LANGS) {
    const t = flat(load(lang));
    it(`${lang}: every key is present, with the same placeholders and tags as English`, () => {
      const missing = keys.filter((k) => !(k in t));
      expect(missing).toEqual([]);
      const badPh = keys.filter((k) => JSON.stringify(placeholders(t[k])) !== JSON.stringify(placeholders(en[k])));
      expect(badPh).toEqual([]);
      const badTags = keys.filter((k) => JSON.stringify(tags(t[k])) !== JSON.stringify(tags(en[k])));
      expect(badTags).toEqual([]);
    });
    it(`${lang}: Latin digits only, and no Western-system wording`, () => {
      const nonLatin = keys.filter((k) => /[०-९૦-૯০-৯௦-௯౦-౯೦-೯൦-൯੦-੯]/.test(t[k]));
      expect(nonLatin).toEqual([]);
      const western = keys.filter((k) => /\b(western|tropical|newspaper)\b/i.test(t[k]));
      expect(western).toEqual([]);
    });
    if (lang !== "en") {
      it(`${lang}: no key is left as the English text`, () => {
        const untranslated = keys.filter((k) => t[k] === en[k] && !SAME_OK.has(k));
        expect(untranslated).toEqual([]);
      });
    }
  }
});
