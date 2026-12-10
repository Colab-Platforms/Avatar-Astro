/** Helpers for adding knowledge base sources and entries by hand: IDs, citations and "what a rule applies to". */

export const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
export const PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"];
/** Spelled exactly as the calculation engine returns them. */
export const NAKSHATRAS = [
  "Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha",
  "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha",
  "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada",
  "Uttara Bhadrapada", "Revati",
];
export const HOUSES = Array.from({ length: 12 }, (_, i) => String(i + 1));

export const APPLIES_TO = [
  { id: "lagna", label: "Ascendant (Lagna) sign", prefix: "lagna:sign", values: SIGNS },
  { id: "moon", label: "Moon sign", prefix: "moon:sign", values: SIGNS },
  { id: "sun", label: "Sun sign", prefix: "sun:sign", values: SIGNS },
  { id: "nakshatra", label: "Birth nakshatra", prefix: "moon:nakshatra", values: NAKSHATRAS },
  { id: "dasha", label: "Current Mahadasha", prefix: "dasha", values: PLANETS },
  { id: "antardasha", label: "Current Antardasha", prefix: "antardasha", values: PLANETS },
  { id: "house", label: "Planet in a house", prefix: "planet", values: PLANETS },
] as const;
export type AppliesTo = (typeof APPLIES_TO)[number]["id"];

const part = (v: string) => v.toLowerCase().replace(/\s+/g, "-");

/** The chart fact a rule is written for, in the format the server uses. Empty until every choice is made. */
export function buildFactKey(kind: AppliesTo | "", value: string, house = ""): string {
  const option = APPLIES_TO.find((a) => a.id === kind);
  if (!option || !value || (kind === "house" && !house)) return "";
  return kind === "house" ? `planet:${part(value)}:house:${house}` : `${option.prefix}:${part(value)}`;
}

/** A chart fact in plain words, e.g. "Moon sign: Sagittarius". Unknown formats are shown as stored. */
export function describeFactKey(factKey: string): string {
  const house = /^planet:([a-z]+):house:(\d+)$/.exec(factKey);
  if (house) {
    const planet = PLANETS.find((p) => part(p) === house[1]);
    return planet ? `${planet} in house ${house[2]}` : factKey;
  }
  for (const option of APPLIES_TO) {
    if (option.id === "house") continue;
    const value = option.values.find((v) => `${option.prefix}:${part(v)}` === factKey);
    if (value) return `${option.label}: ${value}`;
  }
  return factKey;
}

/** Lower-case letters, numbers and hyphens only. Empty when the text has no Latin letters or digits. */
export const slugify = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");

/** A slug no existing item uses, because saving a source under a taken slug would overwrite that source. */
export function uniqueSlug(title: string, taken: string[], fallback = "source"): string {
  const base = slugify(title) || fallback;
  let slug = base;
  for (let n = 2; taken.includes(slug); n++) slug = `${base}-${n}`;
  return slug;
}

export const buildCitation = (work: string, chapter: string, verse: string): string =>
  work.trim() && chapter.trim() && verse.trim() ? `${work.trim()}, Chapter ${chapter.trim()}, Verse ${verse.trim()}` : "";

/** The suggested internal ID of a new entry; the admin can change it. `unique` is used when the title has no Latin text. */
export function suggestKey(type: string, f: { title: string; work: string; chapter: string; verse: string; factKey: string }, unique: string): string {
  if (type === "PASSAGE") {
    const words = slugify(f.work).split("-").filter(Boolean);
    const work = words.length > 1 ? words.map((w) => w[0]).join("") : (words[0] ?? "");
    return work && f.chapter && f.verse ? slugify(`${work}-${f.chapter}-${f.verse}`) : "";
  }
  if (type === "ASTRO_RULE") return f.factKey ? slugify(`rule-${f.factKey}`) : "";
  return f.title.trim() ? slugify(`${type.toLowerCase()}-${slugify(f.title) || unique}`) : "";
}
