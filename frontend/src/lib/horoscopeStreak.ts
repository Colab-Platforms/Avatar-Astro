import { useSyncExternalStore } from "react";
import { bestStreak, currentStreak, localDateKey, type ScoreEntry } from "./karmaScore";

/**
 * Daily Horoscope streak, kept in this browser exactly the way Karma Sankhya keeps its streak: a list of local calendar dates,
 * with the same current/best/week functions from karmaScore. There is no server, account storage or points behind it.
 * The key starts with "iv_" like other personal browser data, but it is explicitly EXEMPT from the sign-out clean-up
 * (DEVICE_LOCAL_KEYS in store/authStore.ts): the streak belongs to this device, not to an account.
 */
export const STREAK_STORAGE_KEY = "iv_horoscope_streak_v1";
export const MILESTONES = [3, 7, 14, 30, 60, 100] as const;

const isKey = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Completed dates, oldest first, without duplicates. Anything unreadable is treated as an empty history. */
export function loadDays(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STREAK_STORAGE_KEY) || "[]");
    return Array.isArray(raw) ? [...new Set(raw.filter(isKey))].sort() : [];
  } catch { return []; }
}

function saveDays(days: string[]): void {
  try { localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(days)); } catch { /* storage unavailable: the streak still shows for this visit */ }
}

// ── Shared live state ────────────────────────────────────────────────────────
// Every streak display on the page (the landing page card, a Rashi page panel) reads the same saved days through this small store,
// so completing today's horoscope updates all of them at once, with no refresh. The days always come from localStorage; the cached
// array is only reused while the stored text is unchanged, so it also follows a sign-out that clears the key.
let lastRaw: string | null | undefined;
let cache: string[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function getDays(): string[] {
  let raw: string | null = null;
  try { raw = localStorage.getItem(STREAK_STORAGE_KEY); } catch { /* storage unavailable */ }
  if (raw !== lastRaw) { lastRaw = raw; cache = loadDays(); }
  return cache;
}
export function subscribeDays(fn: () => void): () => void {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => { if (e.key === STREAK_STORAGE_KEY || e.key === null) fn(); }; // another tab completed a day
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
}
/** The saved completed days, live. */
export const useStreakDays = (): string[] => useSyncExternalStore(subscribeDays, getDays, getDays);

/** Records today's date (once) and tells every display. */
export function recordToday(today: Date = new Date()): string[] {
  const next = completeToday(getDays(), today);
  cache = next; // kept even when storage is unavailable, so the streak still shows for this visit
  try { lastRaw = localStorage.getItem(STREAK_STORAGE_KEY); } catch { lastRaw = null; }
  emit();
  return next;
}

/**
 * The daily reading has actually been on screen: record today's local date. The streak lives only in this browser, so it is recorded
 * for every visitor, signed in or not, with no extra step. Recording twice on one day changes nothing.
 */
export function reportReadingSeen(today: Date = new Date()): void {
  recordToday(today);
}

/** Adds today's local date once. Completing again the same day changes nothing. Returns the new list. */
export function completeToday(days: string[], today: Date = new Date()): string[] {
  const key = localDateKey(today);
  if (days.includes(key)) return days;
  const next = [...days, key].sort();
  saveDays(next);
  return next;
}

const asHistory = (days: string[]): ScoreEntry[] => days.map((date) => ({ date, composite: 100 }));

export function nextMilestone(streak: number): { days: number; progress: number; remaining: number } | null {
  const m = MILESTONES.find((d) => d > streak);
  return m ? { days: m, progress: streak, remaining: m - streak } : null;
}

export interface WeekDay { date: string; /** 0 = Sunday ... 6 = Saturday */ weekday: number; completed: boolean; isToday: boolean; isFuture: boolean }

/** The Sunday-to-Saturday week that contains today (local calendar), with each day's state. Never the browser's locale week order. */
export function weekSundayFirst(days: string[], today: Date = new Date()): WeekDay[] {
  const done = new Set(days);
  const todayKey = localDateKey(today);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() + i);
    const date = localDateKey(d);
    return { date, weekday: i, completed: done.has(date), isToday: date === todayKey, isFuture: date > todayKey };
  });
}

export interface StreakSummary {
  completedToday: boolean;
  currentStreak: number;
  bestStreak: number;
  totalDays: number;
  /** The current local week, always Sunday first: Sunday, Monday ... Saturday. */
  week: WeekDay[];
  nextMilestone: ReturnType<typeof nextMilestone>;
}

/** Everything the panel shows, calculated from the saved dates. A streak is still alive until the end of the next day, as in Karma. */
export function summarize(days: string[], today: Date = new Date()): StreakSummary {
  const history = asHistory(days);
  const current = currentStreak(history, today);
  return {
    completedToday: days.includes(localDateKey(today)),
    currentStreak: current,
    bestStreak: bestStreak(history),
    totalDays: new Set(days).size,
    week: weekSundayFirst(days, today),
    nextMilestone: nextMilestone(current),
  };
}
