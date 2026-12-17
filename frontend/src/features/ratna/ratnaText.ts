/**
 * Display translation for the text the Ratna Jyotish backend writes (reasons, cautions, themes, method, wearing customs).
 * The backend returns fixed English sentences, some with names and numbers filled in. Nothing here changes a recommendation or a
 * calculation: each known sentence is mapped to a dictionary key and its names are re-rendered in the chosen language. A sentence
 * that is not recognised is returned unchanged (English), which is the safe fallback. English output is always the backend's text.
 *
 * Keys live under ratnaText.*.
 */
import { useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useGlossary } from "@/i18n/glossary";
import { tb } from "@/features/kundali/backendText";
import i18n from "@/i18n";
import en from "@/i18n/locales/en.json";
import { formatLongDate } from "./format";

type Vars = Record<string, string | number>;
interface Ctx {
  t: TFunction;
  g: ReturnType<typeof useGlossary>["g"];
}

const D = en.ratnaText as unknown as Record<string, Record<string, string>>;

/** Exact backend sentence -> key, built from the English dictionary's fixed (placeholder-free) entries. */
const FIXED = new Map<string, string>();
for (const group of ["fixed", "theme", "note", "sig"]) {
  for (const [k, v] of Object.entries(D[group])) FIXED.set(v, `ratnaText.${group}.${k}`);
}

const STONE_KEYS = new Map<string, string>(Object.entries(D.stone).map(([k, v]) => [v, k]));
// The catalogue also names these two without the trade name in brackets.
STONE_KEYS.set("Cat's Eye", "catsEye");
STONE_KEYS.set("Hessonite", "hessonite");

const names = (c: Ctx) => ({
  planet: (p: string) => c.g("planet", p),
  sign: (s: string) => c.g("rashi", s),
  nak: (n: string) => c.g("nakshatra", n),
  day: (d: string) => c.g("weekday", d),
  stone: (s: string) => {
    const k = STONE_KEYS.get(s);
    return k ? (c.t(`ratnaText.stone.${k}`, { defaultValue: s }) as string) : s;
  },
  dignity: (d: string) => c.t(`ratnaText.dignity.${d}`, { defaultValue: d }) as string,
  planets: (list: string) => list.split(", ").map((p) => c.g("planet", p)).join(", "),
  /** "9th" -> the language's own ordinal. */
  ord: (o: string) => {
    const m = /^(\d+)(st|nd|rd|th)$/.exec(o);
    return m ? (c.t(`panchangText.ordinal.${m[2]}`, { n: m[1], defaultValue: o }) as string) : o;
  },
  ords: (list: string) =>
    list
      .split(" and ")
      .map((o) => names(c).ord(o))
      .join(` ${c.t("ratnaText.and")} `),
  kinds: (k: string) =>
    k
      .split("/")
      .map((x) => c.t(`ratnaText.houseKind.${x}`, { defaultValue: x }) as string)
      .join(" / "),
});
type Names = ReturnType<typeof names>;

const O = String.raw`\d+(?:st|nd|rd|th)`;
const OLIST = `${O}(?: and ${O})*`;
const P = "Sun|Moon|Mars|Mercury|Jupiter|Venus|Saturn|Rahu|Ketu";
const PLIST = `(?:${P})(?:, (?:${P}))*`;

interface Template {
  key: string;
  re: RegExp;
  vars: (m: RegExpExecArray, n: Names, c: Ctx) => Vars;
}
const tpl = (key: string, re: string, vars: Template["vars"]): Template => ({ key: `ratnaText.t.${key}`, re: new RegExp(`^${re}$`), vars });

const TEMPLATES: Template[] = [
  tpl("ascendantRule", String.raw`Your Ascendant is (\w+), ruled by (\w+)\. The Lagna lord stands for the chart as a whole, so its Ratna is the traditional starting point\.`, (m, n) => ({ sign: n.sign(m[1]), planet: n.planet(m[2]) })),
  tpl("aspect", `(${P}) receives the aspect of (${PLIST})\\.`, (m, n) => ({ planet: n.planet(m[1]), list: n.planets(m[2]) })),
  tpl("shares", `(${P}) shares (\\w+) with (${PLIST})\\.`, (m, n) => ({ planet: n.planet(m[1]), sign: n.sign(m[2]), list: n.planets(m[3]) })),
  tpl("noSign", `(${P}) owns no sign, so it has no house lordship\\.`, (m, n) => ({ planet: n.planet(m[1]) })),
  tpl("yogakaraka", `(${P}) rules the (${OLIST}) houses, a kendra and a trikona together \\(yogakaraka\\)\\.`, (m, n) => ({ planet: n.planet(m[1]), houses: n.ords(m[2]) })),
  tpl("benefic", `(${P}) rules the (${OLIST}) houses?, with no 6th, 8th or 12th lordship\\.`, (m, n) => ({ planet: n.planet(m[1]), houses: n.ords(m[2]) })),
  tpl("mixed", `(${P}) rules the (${OLIST}) houses: a Lagna/trikona lordship together with the (${OLIST}) house\\.`, (m, n) => ({ planet: n.planet(m[1]), houses: n.ords(m[2]), dusthana: n.ords(m[3]) })),
  tpl("eighthOnly", `(${P}) rules only the 8th house, which many Parashari teachers treat as no fault for the Sun and Moon\\.`, (m, n) => ({ planet: n.planet(m[1]) })),
  tpl("malefic", `(${P}) rules the (${OLIST}) houses?; the (${OLIST}) (?:are dusthanas|is a dusthana) \\(6th, 8th or 12th\\)\\.`, (m, n) => ({ planet: n.planet(m[1]), houses: n.ords(m[2]), dusthana: n.ords(m[3]) })),
  tpl("mildlyUnfavourable", `(${P}) rules only the (${OLIST}) house, which is classed as mildly unfavourable\\.`, (m, n) => ({ planet: n.planet(m[1]), houses: n.ords(m[2]) })),
  tpl("neutral", `(${P}) rules the (${OLIST}) houses? \\(kendra or maraka only\\), which gives no clear benefic or malefic character\\.`, (m, n) => ({ planet: n.planet(m[1]), houses: n.ords(m[2]) })),
  tpl("debilitated", `(${P}) is in (\\w+), its sign of debilitation\\. Cancellation of debilitation \\(neecha-bhanga\\) is not calculated here, so a qualified astrologer should judge it\\.`, (m, n) => ({ planet: n.planet(m[1]), sign: n.sign(m[2]) })),
  tpl("enemySign", `(${P}) is in (\\w+), a sign ruled by a natural enemy\\.`, (m, n) => ({ planet: n.planet(m[1]), sign: n.sign(m[2]) })),
  tpl("inDusthana", `(${P}) sits in the (${O}) house, a dusthana; schools differ on how this affects its stone\\.`, (m, n) => ({ planet: n.planet(m[1]), house: n.ord(m[2]) })),
  tpl("combust", `(${P}) is within the traditional combustion distance of the Sun\\.`, (m, n) => ({ planet: n.planet(m[1]) })),
  tpl("conjunct", `(${P}) is conjunct (${PLIST}), traditionally malefic planets\\.`, (m, n) => ({ planet: n.planet(m[1]), list: n.planets(m[2]) })),
  tpl("maleficAspect", `(${P}) receives the aspect of (${PLIST}), traditionally malefic planets\\.`, (m, n) => ({ planet: n.planet(m[1]), list: n.planets(m[2]) })),
  tpl("nearBoundary", String.raw`Your Ascendant is only ([\d.]+)° from a sign boundary\. A birth-time error of a few minutes could change the Ascendant sign, and with it this recommendation\.`, (m) => ({ degrees: m[1] })),
  tpl("trikonaLord", `(${P}) rules the (${O}) house \\((\\w+)\\) and owns no 6th, 8th or 12th house\\.`, (m, n) => ({ planet: n.planet(m[1]), house: n.ord(m[2]), sign: n.sign(m[3]) })),
  tpl("alreadyLagnaLord", `(${P}) rules the (${O}) house and is already the Lagna lord\\.`, (m, n) => ({ planet: n.planet(m[1]), house: n.ord(m[2]) })),
  tpl("excluded", `(${P}) rules the (${O}) house but also owns the (${OLIST}) house, so it is excluded\\.`, (m, n) => ({ planet: n.planet(m[1]), house: n.ord(m[2]), dusthana: n.ords(m[3]) })),
  tpl("nodeNoBasis", `(${P}) owns no sign, so this method has no house-lordship basis for (.+?)\\. In this chart (?:${P}) is in the (${O}) house in (\\w+)\\.`, (m, n) => ({ planet: n.planet(m[1]), stone: n.stone(m[2]), house: n.ord(m[3]), sign: n.sign(m[4]) })),
  tpl("summaryLagna", `Your Ascendant is (\\w+); its ruler (${P}) is traditionally associated with (.+?) under the Parashari Lagna-lord method\\.`, (m, n) => ({ sign: n.sign(m[1]), planet: n.planet(m[2]), stone: n.stone(m[3]) })),
  tpl("summaryWeekday", `Using your local birth date \\(a (\\w+)\\) and birthplace, the Birth-Date & Place Ratna Method identifies (.+?), traditionally associated with (${P}), as your (?:Ratna|gemstone) association\\.`, (m, n) => ({ day: n.day(m[1]), stone: n.stone(m[2]), planet: n.planet(m[3]) })),
  tpl("weekdayRule", `Weekday-ruler rule: the planet ruling the local weekday of birth gives the Ratna traditionally associated with that planet\\. (\\w+) is ruled by (${P}), whose traditional Ratna is (.+?)\\.`, (m, n) => ({ day: n.day(m[1]), planet: n.planet(m[2]), stone: n.stone(m[3]) })),
  tpl("classicalSunrise", `Classical Vedic reckoning begins each weekday at local sunrise, which was (\\d{2}:\\d{2}) at your birthplace on that date\\. If you were born before then, strict reckoning would count the previous weekday, (\\w+) \\((${P})\\)\\. Because your birth time is unknown, this method uses the local calendar weekday\\.`, (m, n) => ({ time: m[1], day: n.day(m[2]), planet: n.planet(m[3]) })),
  tpl("sunriseNote", String.raw`Sunrise on the next (\w+) at your birthplace, calculated astronomically\. Morning is customarily preferred, but this is a convention, not a guarantee of any outcome\. It may differ from sunrise where you live now\.`, (m, n) => ({ day: n.day(m[1]) })),
  tpl("noSunrise", String.raw`No exact time was calculated; only the traditional weekday \((\w+)\) is shown\.`, (m, n) => ({ day: n.day(m[1]) })),
  tpl("birthplaceLabel", String.raw`(.+) \(your birthplace\)`, (m) => ({ place: m[1] })),
  tpl("weight", String.raw`A commonly quoted traditional rule of thumb is about one ratti \(roughly 0\.9 carat\) for every 10 kg of body weight\. For ([\d.]+) kg that is about ([\d.]+) ratti \(roughly ([\d.]+) carat\) of (.+?)\. Practitioners and lineages differ, and many prefer a fixed minimum weight instead\.`, (m, n) => ({ weight: m[1], ratti: m[2], carat: m[3], stone: n.stone(m[4]) })),
  tpl("dashaMaha", `(${P})'s Vimshottari Mahadasha is running \\(to ([\\d-]+)\\)\\.`, (m, n) => ({ planet: n.planet(m[1]), date: m[2] })),
  tpl("dashaAntar", `(${P})'s Antardasha is running \\(to ([\\d-]+)\\)\\.`, (m, n) => ({ planet: n.planet(m[1]), date: m[2] })),
  tpl("dashaBoth", `(${P})'s Vimshottari Mahadasha is running \\(to ([\\d-]+)\\); (?:${P})'s Antardasha is running \\(to ([\\d-]+)\\)\\.`, (m, n) => ({ planet: n.planet(m[1]), date: m[2], antar: m[3] })),
];

/** "Mars is in Leo (12.3°) in the 4th house (kendra), in Magha nakshatra, pada 2; dignity: ...; retrograde." */
const PLACEMENT = new RegExp(
  `^(${P}) is in (\\w+) \\(([\\d.]+)°\\) in the (${O}) house \\(([a-z/ ]+)\\), in ([A-Za-z ]+) nakshatra, pada (\\d)(?:; dignity: ([a-z ]+))?(; retrograde)?\\.$`,
);

const LIMBS: Record<string, string> = { tithi: "tithi", nakshatra: "nakshatra", "nakshatra pada": "pada", "Moon sign": "moonSign", yoga: "yoga", karana: "karana" };
const NEAR = /^Near a boundary: the (.+) changes within (\d+) minutes of this birth time, so check that the time is exact\.$/;

const factorValue = (text: string, c: Ctx, n: Names): string | null => {
  let m: RegExpExecArray | null;
  if ((m = new RegExp(`^(\\w+) ([\\d.]+°) \\(([A-Za-z ]+), pada (\\d)\\)$`).exec(text)))
    return `${n.sign(m[1])} ${m[2]} (${n.nak(m[3])}, ${c.t("ratnaText.pada", { n: m[4] })})`;
  if ((m = new RegExp(`^(\\w+) \\((${O}) house\\)$`).exec(text))) return `${n.sign(m[1])} (${c.t("ratnaText.house", { house: n.ord(m[2]) })})`;
  if ((m = /^(\w+), ([A-Za-z ]+) pada (\d)$/.exec(text))) return `${n.sign(m[1])}, ${n.nak(m[2])} ${c.t("ratnaText.pada", { n: m[3] })}`;
  if ((m = /^([A-Za-z ]+), pada (\d)$/.exec(text))) return `${n.nak(m[1])}, ${c.t("ratnaText.pada", { n: m[2] })}`;
  if ((m = new RegExp(`^(${P}) Mahadasha / (${P}) Antardasha \\(as of ([\\d-]+)\\)$`).exec(text)))
    return c.t("ratnaText.t.period", { maha: n.planet(m[1]), antar: n.planet(m[2]), date: m[3] }) as string;
  if ((m = new RegExp(`^(${P}) is in (.+)$`).exec(text))) {
    const d = m[2].replace(/^its /, "").replace("sign of exaltation", "exalted").replace("sign of debilitation", "debilitated").replace("mooltrikona sign", "mooltrikona");
    return `${n.planet(m[1])}: ${n.dignity(d)}`;
  }
  if ((m = new RegExp(`^(\\w+day): (${P})$`).exec(text))) return `${n.day(m[1])}: ${n.planet(m[2])}`;
  if ((m = /^In (\w+) all day \(sidereal\)$/.exec(text))) return c.t("ratnaText.t.allDay", { sign: n.sign(m[1]) }) as string;
  if ((m = /^\w+day, (\d{1,2}) (\w{3}) (\d{4})(, \d{2}:\d{2})?$/.exec(text))) {
    const month = "JanFebMarAprMayJunJulAugSepOctNovDec".indexOf(m[2]) / 3 + 1;
    return formatLongDate(`${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}`, i18n.language, true) + (m[4] ?? "");
  }
  if (new RegExp(`^(?:${P})$`).test(text)) return n.planet(text);
  if (STONE_KEYS.has(text)) return n.stone(text);
  if (/^(?:Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day$/.test(text)) return n.day(text);
  return null;
};

const factorLabel = (text: string, c: Ctx, n: Names): string | null => {
  let m: RegExpExecArray | null;
  if ((m = new RegExp(`^(${P}) placement$`).exec(text))) return c.t("ratnaText.t.placementOf", { planet: n.planet(m[1]) }) as string;
  if ((m = new RegExp(`^(${P}) nakshatra$`).exec(text))) return c.t("ratnaText.t.nakshatraOf", { planet: n.planet(m[1]) }) as string;
  if ((m = new RegExp(`^(${P}) on that date$`).exec(text))) return c.t("ratnaText.t.onThatDate", { planet: n.planet(m[1]) }) as string;
  return null;
};

export function translateRatna(c: Ctx, text: string): string {
  if (!text || i18n.language.startsWith("en")) return text;
  const n = names(c);
  const fixed = FIXED.get(text);
  if (fixed) return c.t(fixed, { defaultValue: text }) as string;

  const p = PLACEMENT.exec(text);
  if (p) {
    let s = c.t("ratnaText.t.placement", {
      planet: n.planet(p[1]), sign: n.sign(p[2]), degree: p[3], house: n.ord(p[4]), kind: n.kinds(p[5]), nakshatra: n.nak(p[6]), pada: p[7],
    }) as string;
    if (p[8]) s += ` ${c.t("ratnaText.t.placementDignity", { dignity: n.dignity(p[8]) })}`;
    if (p[9]) s += ` ${c.t("ratnaText.t.placementRetro")}`;
    return s;
  }
  for (const x of TEMPLATES) {
    const m = x.re.exec(text);
    if (m) return c.t(x.key, x.vars(m, n, c)) as string;
  }
  const other = factorLabel(text, c, n) ?? factorValue(text, c, n);
  if (other) return other;
  const near = NEAR.exec(text);
  if (near) {
    const items = near[1].split(", ").map((x) => c.t(`ratnaText.limb.${LIMBS[x]}`, { defaultValue: x }) as string).join(", ");
    return c.t("ratnaText.t.nearLimb", { items, minutes: near[2] }) as string;
  }
  // Panchang sentences (uncertainties and notes) already have their own translator.
  return tb(c.t, c.g, text).split("Vishti (Bhadra)").join(c.g("karana", "Vishti"));
}

/** `r(text)` translates a backend string; the other helpers name calculated values in the chosen language. */
export function useRatnaText() {
  const { t, i18n } = useTranslation();
  const { g } = useGlossary();
  const ctx = useMemo<Ctx>(() => ({ t, g }), [t, g]);
  const r = useCallback((text: string) => translateRatna(ctx, text), [ctx]);
  const n = useMemo(() => names(ctx), [ctx]);
  return { t, g, r, n, lang: i18n.language };
}
