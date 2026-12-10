/**
 * Shared rules for the personal details every feature asks for: a person's name, a date of birth and a time of birth.
 *
 * Names: letters (any script by default, Latin only where a calculation needs A-Z, such as numerology), spaces,
 * dots, hyphens and apostrophes. Digits and other symbols are removed as they are typed, and checked again on submit.
 */

const ANY_NAME_CHARS = /[^\p{L}\p{M} .'’-]/gu;
const LATIN_NAME_CHARS = /[^A-Za-z .'’-]/g;
const ANY_NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u;
const LATIN_NAME_RE = /^[A-Za-z][A-Za-z .'’-]*$/;

export interface NameRuleOptions {
  /** Only A-Z letters (numerology works on the Latin alphabet). Default: letters of any script. */
  latinOnly?: boolean;
}

/** What a name field keeps while typing: digits and symbols are dropped, and it never starts with a space. */
export function cleanNameInput(value: string, { latinOnly = false }: NameRuleOptions = {}): string {
  return value.replace(latinOnly ? LATIN_NAME_CHARS : ANY_NAME_CHARS, "").replace(/^\s+/, "").replace(/\s{2,}/g, " ");
}

/** True when the trimmed name starts with a letter and holds only letters, spaces, dots, hyphens and apostrophes. */
export function isValidName(value: string, { latinOnly = false }: NameRuleOptions = {}): boolean {
  const v = value.trim().replace(/\s+/g, " ");
  const letters = v.replace(/[^\p{L}]/gu, "");
  return letters.length >= 1 && (latinOnly ? LATIN_NAME_RE : ANY_NAME_RE).test(v);
}

export const NAME_FORMAT_MESSAGE = "Please use letters only. Numbers and symbols are not allowed in a name.";
export const NAME_LATIN_MESSAGE = "Please enter the name in English letters (A-Z). Numbers and symbols are not allowed.";

/** Today's date as YYYY-MM-DD in the visitor's own time zone (toISOString would use UTC and can be a day off). */
export function localToday(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/** A real calendar date of birth in YYYY-MM-DD, between `min` and today. */
export function isValidBirthDate(value: string, { min = "1900-01-01", today = localToday() } = {}): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return false;
  return value >= min && value <= today;
}

/** A 24-hour time of day, HH:mm. */
export function isValidTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}
