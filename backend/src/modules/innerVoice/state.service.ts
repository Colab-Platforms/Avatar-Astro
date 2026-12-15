/**
 * Inner Voice data kept on the server: the Karma practices ticked each day, that day's score, and the feature's own profile
 * answers. Scores are worked out here from the ticked practices, so a browser cannot send a score of its own.
 *
 * Practice points copy frontend/src/lib/karmaScore.ts (ACTIONS and EXTRA_ACTIONS); change both together.
 */
export const PRACTICE_POINTS: Readonly<Record<string, number>> = {
  // The eight everyday practices: together they make a full score of 100.
  mantra: 8, meditation: 5, truth: 6, feed: 10, fast: 12, pooja: 9, anger: 7, charity: 11,
  // Extra choices: they add to the same points; the score never passes 100.
  surya: 6, tulsi: 4, scripture: 7, bhajan: 5, elders: 6, gratitude: 5, kindword: 4, forgive: 8, yoga: 6, silence: 5, birds: 5, nature: 9,
};
const CORE = ["mantra", "meditation", "truth", "feed", "fast", "pooja", "anger", "charity"];
export const MAX_POINTS = CORE.reduce((s, id) => s + PRACTICE_POINTS[id], 0);

/** Known practice ids only, each once, in the order given. */
export function cleanDone(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const id of raw) if (typeof id === "string" && id in PRACTICE_POINTS && !out.includes(id)) out.push(id);
  return out;
}

export function scoreFor(done: string[]): { composite: number; behaviorPts: number; actionsCompleted: number } {
  const behaviorPts = cleanDone(done).reduce((s, id) => s + PRACTICE_POINTS[id], 0);
  return { composite: Math.min(100, Math.round((behaviorPts / MAX_POINTS) * 100)), behaviorPts, actionsCompleted: cleanDone(done).length };
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar date "YYYY-MM-DD" as a UTC-midnight Date (how Postgres DATE columns are read and written), else null. */
export function parseDay(raw: unknown): Date | null {
  const m = typeof raw === "string" ? DAY.exec(raw) : null;
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.toISOString().slice(0, 10) === raw ? d : null;
}

export const dayKey = (d: Date): string => d.toISOString().slice(0, 10);

/**
 * The user's own local date may be up to a day either side of the server's UTC date (time zones span UTC-12 to UTC+14). Ticks
 * and saves are accepted only for such a "today", so past days cannot be rewritten later.
 */
export function isCurrentDay(day: Date, now: Date = new Date()): boolean {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.abs(day.getTime() - today) <= 86_400_000;
}

const FIELD_MAX = 120;
const clean = (v: unknown, max = FIELD_MAX): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

export interface IvProfileInput {
  reason: string;
  sign: string;
  nakshatra: string;
  dasha: string;
}

/** The Inner Voice answers (never name, birth date or place: those belong to the central profile). */
export function parseProfile(raw: unknown): IvProfileInput {
  const p = (raw ?? {}) as Record<string, unknown>;
  return { reason: clean(p.reason, 500), sign: clean(p.sign), nakshatra: clean(p.nakshatra), dasha: clean(p.dasha) };
}

export interface ImportedDay {
  day: Date;
  done: string[];
  /** Set when the day was saved in the browser: from its ticks when known, otherwise the score it recorded (0-100). */
  score: { composite: number; behaviorPts: number; actionsCompleted: number } | null;
}

const IMPORT_DAYS = 400;

/**
 * Data the browser saved before it moved to the server: { profile, history: [{ date }], days: { "YYYY-MM-DD": ids[] } }.
 * Scores are recomputed from the ticks when they are known; otherwise the recorded score is kept, limited to 0-100.
 */
export function parseImport(raw: unknown, now: Date = new Date()): { profile: IvProfileInput | null; days: ImportedDay[] } {
  const body = (raw ?? {}) as Record<string, unknown>;
  const oldest = now.getTime() - IMPORT_DAYS * 86_400_000;
  const days = new Map<string, ImportedDay>();
  const keep = (key: unknown): Date | null => {
    const d = parseDay(key);
    return d && d.getTime() >= oldest && d.getTime() <= now.getTime() + 86_400_000 ? d : null;
  };
  const ticks = (body.days ?? {}) as Record<string, unknown>;
  if (ticks && typeof ticks === "object") {
    for (const [key, ids] of Object.entries(ticks).slice(0, IMPORT_DAYS)) {
      const d = keep(key);
      if (d) days.set(key, { day: d, done: cleanDone(ids), score: null });
    }
  }
  if (Array.isArray(body.history)) {
    for (const e of body.history.slice(0, IMPORT_DAYS)) {
      const key = (e as { date?: unknown })?.date;
      const d = keep(key);
      if (!d) continue;
      const k = key as string;
      const done = days.get(k)?.done ?? [];
      const num = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
      const old = e as { composite?: unknown; behaviorPts?: unknown; actionsCompleted?: unknown };
      const score = done.length
        ? scoreFor(done)
        : { composite: num(old.composite, 100), behaviorPts: num(old.behaviorPts, 500), actionsCompleted: num(old.actionsCompleted, 40) };
      days.set(k, { day: d, done, score });
    }
  }
  const p = body.profile && typeof body.profile === "object" ? parseProfile(body.profile) : null;
  const profile = p && (p.reason || p.sign || p.nakshatra || p.dasha) ? p : null;
  return { profile, days: [...days.values()] };
}
