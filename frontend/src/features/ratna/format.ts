const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "1990-05-05" -> "5 May 1990". Pure string work, so no time zone can shift the day. */
export const formatBirthDate = (iso: string): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
};

/** The birth date as a reader of `lang` writes it, always in Latin digits. */
export const formatLongDate = (iso: string, lang: string, weekday = false): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (lang === "en") {
    const day = weekday ? `${date.toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" })}, ` : "";
    return `${day}${formatBirthDate(iso)}`;
  }
  return new Intl.DateTimeFormat(`${lang}-IN-u-nu-latn`, {
    weekday: weekday ? "long" : undefined, day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(date);
};

/** A calculated instant in the birthplace's time zone. English keeps the backend's own wording. */
export const formatLocalInstant = (iso: string, timeZone: string, english: string, lang: string): string => {
  const date = new Date(iso);
  if (lang === "en" || Number.isNaN(date.getTime())) return english;
  return new Intl.DateTimeFormat(`${lang}-IN-u-nu-latn`, {
    weekday: "long", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone,
  }).format(date);
};

export const ordinal = (n: number) =>
  n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;

export const utcLabel = (offsetMinutes: number | null): string => {
  if (offsetMinutes == null) return "";
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  return `UTC${sign}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}`;
};

/** The notice shown with every result. */
export const SCIENCE_NOTICE =
  "Ratna associations and wearing practices are traditional astrological interpretations. There is no established scientific evidence that a gemstone changes life outcomes, and no outcome is guaranteed. Buying or wearing any Ratna is optional.";
