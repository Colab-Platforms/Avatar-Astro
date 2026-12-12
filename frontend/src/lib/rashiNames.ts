import i18n from "@/i18n";
import { glossName } from "@/i18n/glossary";

/**
 * Display names of the twelve Vedic Rashis. THIS IS ONLY ABOUT NAMES: every position, date and reading in the app stays sidereal
 * (Lahiri ayanamsa); nothing here converts anything to the tropical zodiac.
 *
 *   primary   - what a user reads first. English: the familiar English name ("Gemini"). Other languages: the language's own Rashi
 *               name from the glossary (मिथुन, மிதுனம்), which is already the familiar name there.
 *   secondary - the Vedic (Sanskrit) name shown beside it. English: "Mithuna Rashi · मिथुन". Other languages: "Mithuna · मिथुन",
 *               or just "Mithuna" where the language's own name already is the Devanagari name (Hindi, Marathi).
 *   withVedic - both in one label for running text: "Gemini (Mithuna Rashi)"; "மிதுனம் (Mithuna)".
 * English names appear only in English: in the other nine languages the familiar name is already the language's own Rashi name,
 * and an English word there would be an untranslated string. The patterns live in the dictionaries (zodiac.names.*), with the
 * same placeholders in every language.
 *
 * `sign` is the internal id used throughout the app and the engine ("Gemini"); it never changes.
 */
export interface RashiName { sign: string; key: string; vedic: string; devanagari: string }

export const RASHI_NAMES: readonly RashiName[] = [
  { sign: "Aries", key: "mesha", vedic: "Mesha", devanagari: "मेष" },
  { sign: "Taurus", key: "vrishabha", vedic: "Vrishabha", devanagari: "वृषभ" },
  { sign: "Gemini", key: "mithuna", vedic: "Mithuna", devanagari: "मिथुन" },
  { sign: "Cancer", key: "karka", vedic: "Karka", devanagari: "कर्क" },
  { sign: "Leo", key: "simha", vedic: "Simha", devanagari: "सिंह" },
  { sign: "Virgo", key: "kanya", vedic: "Kanya", devanagari: "कन्या" },
  { sign: "Libra", key: "tula", vedic: "Tula", devanagari: "तुला" },
  { sign: "Scorpio", key: "vrishchika", vedic: "Vrishchika", devanagari: "वृश्चिक" },
  { sign: "Sagittarius", key: "dhanu", vedic: "Dhanu", devanagari: "धनु" },
  { sign: "Capricorn", key: "makara", vedic: "Makara", devanagari: "मकर" },
  { sign: "Aquarius", key: "kumbha", vedic: "Kumbha", devanagari: "कुम्भ" },
  { sign: "Pisces", key: "meena", vedic: "Meena", devanagari: "मीन" },
];

/** The Sanskrit names of the classical grahas, shown beside the English planet name in English ("Mercury (Budha)"). */
export const GRAHA_SANSKRIT: Record<string, string> = {
  Sun: "Surya", Moon: "Chandra", Mars: "Mangal", Mercury: "Budha", Jupiter: "Guru", Venus: "Shukra", Saturn: "Shani", Rahu: "Rahu", Ketu: "Ketu",
};

const lc = (s: string) => s.trim().toLowerCase();
/** By internal id ("Gemini"). */
export const rashiBySign = (sign: string): RashiName | undefined => RASHI_NAMES.find((r) => lc(r.sign) === lc(sign));
/** By the Sanskrit name the server writes ("Mithuna") or its key ("mithuna"; "vrischika" accepted). */
export const rashiByVedic = (name: string): RashiName | undefined => {
  const s = lc(name) === "vrischika" ? "vrishchika" : lc(name);
  return RASHI_NAMES.find((r) => r.key === s);
};
/** Either form. */
export const findRashiName = (name: string): RashiName | undefined => (name ? rashiBySign(name) ?? rashiByVedic(name) : undefined);

/** Primary display name ("Gemini" in English). Accepts the internal id or the Sanskrit name; anything else is returned as is. */
export const rashiPrimary = (name: string): string => {
  const r = findRashiName(name);
  return r ? glossName("rashi", r.sign) : name;
};

const isEnglish = (): boolean => (i18n.language ?? "en").toLowerCase().startsWith("en");
const vars = (r: RashiName) => ({ name: glossName("rashi", r.sign), vedic: r.vedic, devanagari: r.devanagari });

/** Secondary Vedic line ("Mithuna Rashi · मिथुन" in English). Empty for an unknown name. */
export const rashiSecondary = (name: string): string => {
  const r = findRashiName(name);
  if (!r) return "";
  // Hindi and Marathi already show the Devanagari name as the primary name: do not repeat it.
  if (!isEnglish() && glossName("rashi", r.sign).replace(/ं/g, "म्") === r.devanagari.replace(/ं/g, "म्")) return r.vedic;
  return i18n.t("zodiac.names.secondary", vars(r)) as string;
};

/** Primary name with the Vedic name in brackets ("Gemini (Mithuna Rashi)" in English). */
export const rashiWithVedic = (name: string): string => {
  const r = findRashiName(name);
  return r ? (i18n.t("zodiac.names.withVedic", vars(r)) as string) : name;
};

/** A graha with its Sanskrit name in English ("Mercury (Budha)"). Other languages already name the graha in their own words (बुध). */
export const grahaWithSanskrit = (planet: string): string => {
  const shown = glossName("planet", planet);
  const graha = GRAHA_SANSKRIT[planet];
  return graha && isEnglish() && graha !== shown ? (i18n.t("zodiac.names.graha", { planet: shown, graha }) as string) : shown;
};
