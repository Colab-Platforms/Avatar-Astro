/**
 * Personalized Muhurat: the Moon's transit measured from the person's own Janma Nakshatra and Janma Rashi.
 *
 *   Tara Bala:    count from the birth nakshatra to the day's nakshatra (inclusive), take the remainder over 9. The 3rd (Vipat),
 *                 5th (Pratyari) and 7th (Naidhana) taras are avoided. The 1st (Janma) tara is allowed but not counted as favourable.
 *   Chandra Bala: the house of the transiting Moon from the birth Moon sign. Houses 1, 3, 6, 7, 10 and 11 are favourable; 2, 4, 5, 8, 9
 *                 and 12 are avoided.
 *
 * Only what is actually calculated is reported. If the birth Moon sign is not known, Chandra Bala is not evaluated, and the result says so.
 */
import { computePlanets, assertValidLocation } from "../gemstone/chart.engine.js";
import { nakshatraOf, NAKSHATRAS } from "../gemstone/analysis.js";
import { BirthTimeError, isValidTimeZone, resolveLocalInstant } from "../gemstone/birth.time.js";
import { SIGNS } from "./lagna.js";

export interface PersonalInput {
  birthDate?: string; // YYYY-MM-DD
  birthTime?: string; // HH:mm, local at the birthplace
  birthPlace?: { name: string; latitude: number; longitude: number; timezone: string };
  /** Known Janma Nakshatra / Moon sign, used when birth date and time are not given. */
  nakshatra?: string;
  moonSign?: string;
}

export interface NatalMoon {
  nakshatraIndex: number | null;
  nakshatra: string | null;
  signIndex: number | null;
  sign: string | null;
  /** How the values were obtained, in words. */
  source: string;
}

export interface PersonalProfile {
  natal: NatalMoon;
  /** What is evaluated for every candidate time, and what is not (and why). */
  evaluated: string[];
  notEvaluated: string[];
}

export class PersonalInputError extends Error {}

const TARA_NAMES = ["Janma", "Sampat", "Vipat", "Kshema", "Pratyari", "Sadhana", "Naidhana", "Mitra", "Ati-Mitra"] as const;
export const BAD_TARAS = [3, 5, 7];
export const GOOD_CHANDRA_HOUSES = [1, 3, 6, 7, 10, 11];

export const taraOf = (natalIndex: number, transitIndex: number): { number: number; name: string; ok: boolean } => {
  const count = ((transitIndex - natalIndex + 27) % 27) + 1;
  const number = ((count - 1) % 9) + 1;
  return { number, name: TARA_NAMES[number - 1], ok: !BAD_TARAS.includes(number) };
};

export const chandraHouse = (natalSignIndex: number, transitSignIndex: number): number => ((transitSignIndex - natalSignIndex + 12) % 12) + 1;

export const parsePersonal = (raw: unknown): PersonalProfile | null => {
  if (raw == null) return null;
  const b = raw as Record<string, unknown>;
  if (typeof b !== "object") throw new PersonalInputError("Personal details are not valid.");
  const hasBirth = typeof b.birthDate === "string" && b.birthDate !== "";
  const nak = typeof b.nakshatra === "string" && b.nakshatra ? NAKSHATRAS.find((n) => n.toLowerCase() === (b.nakshatra as string).trim().toLowerCase()) : undefined;
  if (typeof b.nakshatra === "string" && b.nakshatra && !nak) throw new PersonalInputError("The birth nakshatra is not one of the 27 nakshatras.");
  const signName = typeof b.moonSign === "string" && b.moonSign ? SIGNS.find((s) => s.toLowerCase() === (b.moonSign as string).trim().toLowerCase()) : undefined;
  if (typeof b.moonSign === "string" && b.moonSign && !signName) throw new PersonalInputError("The Moon sign is not one of the 12 signs.");

  let natal: NatalMoon;
  if (hasBirth) {
    const date = b.birthDate as string;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    const tm = typeof b.birthTime === "string" ? /^(\d{2}):(\d{2})$/.exec(b.birthTime) : null;
    const bp = (b.birthPlace ?? {}) as Record<string, unknown>;
    if (!m) throw new PersonalInputError("Please enter a valid date of birth.");
    if (!tm) throw new PersonalInputError("Please enter the time of birth (HH:mm) to calculate from birth details.");
    const lat = Number(bp.latitude), lon = Number(bp.longitude);
    if (typeof bp.name !== "string" || !Number.isFinite(lat) || !Number.isFinite(lon) || typeof bp.timezone !== "string" || !isValidTimeZone(bp.timezone)) {
      throw new PersonalInputError("Please select the birth place from the search results.");
    }
    try {
      assertValidLocation(lat, lon);
      const year = Number(m[1]);
      if (year < 1900 || year > new Date().getUTCFullYear()) throw new PersonalInputError("The date of birth must be between 1900 and today.");
      const { utc } = resolveLocalInstant({ year, month: Number(m[2]), day: Number(m[3]), hour: Number(tm[1]), minute: Number(tm[2]) }, bp.timezone);
      const moon = computePlanets(utc).Moon;
      const n = nakshatraOf(moon.longitude);
      natal = { nakshatraIndex: n.index, nakshatra: n.name, signIndex: moon.signIndex, sign: moon.sign, source: `Calculated from the date, time and place of birth (${bp.name}), Lahiri sidereal` };
    } catch (e) {
      if (e instanceof PersonalInputError) throw e;
      if (e instanceof BirthTimeError || e instanceof Error) throw new PersonalInputError(e.message);
      throw e;
    }
  } else if (nak || signName) {
    natal = {
      nakshatraIndex: nak ? NAKSHATRAS.indexOf(nak) : null, nakshatra: nak ?? null,
      signIndex: signName ? SIGNS.indexOf(signName) : null, sign: signName ?? null,
      source: "As entered by you (not verified against a birth chart)",
    };
  } else {
    return null;
  }

  const evaluated: string[] = [], notEvaluated: string[] = [];
  if (natal.nakshatraIndex != null) evaluated.push("Tara Bala (Moon's nakshatra counted from your birth nakshatra)"); else notEvaluated.push("Tara Bala: your birth nakshatra was not given");
  if (natal.signIndex != null) evaluated.push("Chandra Bala (the Moon's house from your birth Moon sign)"); else notEvaluated.push("Chandra Bala: your birth Moon sign was not given");
  notEvaluated.push("Birth-chart matching of the lagna and the other planets: not performed");
  return { natal, evaluated, notEvaluated };
};
