/**
 * Daytime periods used by Muhurat Finder. Pure arithmetic on the real local sunrise and sunset.
 *
 * Rahu Kalam, Yamaganda and Gulika Kalam: the daytime (local sunrise to local sunset) is divided into eight equal
 * parts; each weekday gives each of the three periods one fixed part. The part tables below are the widely published
 * Panchang convention (the same one printed by Drik Panchang and Tamil/Telugu Panchangams). They are NOT clock times:
 * the periods move with the actual sunrise and sunset of the event location on that date.
 *
 * Abhijit Muhurta: the 8th of the 15 equal daytime muhurtas, centred on local solar midday. It is shown for information
 * only and is not used to include or exclude a window.
 *
 * Dishashool (direction ill-omen), used only for Travel when a direction is given: the direction to avoid on each weekday.
 */

/** Index 0 = Sunday ... 6 = Saturday. Value = which eighth of the day (1 = the first, after sunrise). */
export const RAHU_PART = [8, 2, 7, 5, 6, 4, 3] as const;
export const YAMAGANDA_PART = [5, 4, 3, 2, 1, 7, 6] as const;
export const GULIKA_PART = [7, 6, 5, 4, 3, 2, 1] as const;

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Direction that is unfavourable to start a journey towards, by weekday (Sunday first). */
export const DISHASHOOL = ["West", "East", "North", "North", "South", "West", "East"] as const;
export type Direction = "North" | "South" | "East" | "West";

export interface Period {
  start: Date;
  end: Date;
}

const eighth = (rise: Date, set: Date, part: number): Period => {
  const len = (set.getTime() - rise.getTime()) / 8;
  return { start: new Date(rise.getTime() + (part - 1) * len), end: new Date(rise.getTime() + part * len) };
};

export interface DayPeriods {
  rahuKalam: Period;
  yamaganda: Period;
  gulika: Period;
  abhijit: Period;
}

export const periodsFor = (weekdayIndex: number, rise: Date, set: Date): DayPeriods => {
  const day = set.getTime() - rise.getTime();
  return {
    rahuKalam: eighth(rise, set, RAHU_PART[weekdayIndex]),
    yamaganda: eighth(rise, set, YAMAGANDA_PART[weekdayIndex]),
    gulika: eighth(rise, set, GULIKA_PART[weekdayIndex]),
    abhijit: { start: new Date(rise.getTime() + (day * 7) / 15), end: new Date(rise.getTime() + (day * 8) / 15) },
  };
};

export const inPeriod = (t: Date, p: Period): boolean => t >= p.start && t < p.end;

/* ---------------- Choghadiya ---------------- */

/**
 * Choghadiya: the daytime (sunrise to sunset) and the night (sunset to next sunrise) are each cut into eight equal parts. The first
 * daytime part takes the weekday's own name; the rest follow the fixed cycle below. The night begins at a fixed point per weekday and
 * follows its own cycle. Amrit, Shubh and Labh are favourable; Char is neutral; Rog, Kaal and Udveg are unfavourable.
 */
const DAY_CYCLE = ["Udveg", "Chal", "Labh", "Amrit", "Kaal", "Shubh", "Rog"] as const;
const NIGHT_CYCLE = ["Shubh", "Amrit", "Chal", "Rog", "Kaal", "Labh", "Udveg"] as const;
/** Index into the cycle at which each weekday's first part falls (Sunday first). */
const DAY_START = [0, 3, 6, 2, 5, 1, 4] as const;
const NIGHT_START = [0, 2, 4, 6, 1, 3, 5] as const;

export type ChoghadiyaName = (typeof DAY_CYCLE)[number] | (typeof NIGHT_CYCLE)[number];
export interface ChoghadiyaPart { name: ChoghadiyaName; favourable: boolean; period: "day" | "night"; start: Date; end: Date }

const FAVOURABLE = new Set<string>(["Amrit", "Shubh", "Labh"]);

export const choghadiyaFor = (weekdayIndex: number, rise: Date, set: Date, nextRise: Date | null): ChoghadiyaPart[] => {
  const out: ChoghadiyaPart[] = [];
  const dayLen = (set.getTime() - rise.getTime()) / 8;
  for (let i = 0; i < 8; i++) {
    const name = DAY_CYCLE[(DAY_START[weekdayIndex] + i) % 7];
    out.push({ name, favourable: FAVOURABLE.has(name), period: "day", start: new Date(rise.getTime() + i * dayLen), end: new Date(rise.getTime() + (i + 1) * dayLen) });
  }
  if (nextRise) {
    const nightLen = (nextRise.getTime() - set.getTime()) / 8;
    for (let i = 0; i < 8; i++) {
      const name = NIGHT_CYCLE[(NIGHT_START[weekdayIndex] + i) % 7];
      out.push({ name, favourable: FAVOURABLE.has(name), period: "night", start: new Date(set.getTime() + i * nightLen), end: new Date(set.getTime() + (i + 1) * nightLen) });
    }
  }
  return out;
};

/** Local solar noon: the midpoint of sunrise and sunset. */
export const solarNoon = (rise: Date, set: Date): Date => new Date((rise.getTime() + set.getTime()) / 2);
