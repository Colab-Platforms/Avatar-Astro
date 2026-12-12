import { useEffect, useState } from "react";
import i18n from "@/i18n";
import { API_BASE_URL } from "@/lib/api";

/**
 * Sun ingress (Surya Sankranti) client: the instants at which the Sun enters each sidereal Rashi in one calendar year, calculated
 * by the server's engine (sidereal, Lahiri ayanamsa) and given in Indian Standard Time.
 *
 * There is deliberately NO fixed fallback table: the dates move by about a day from year to year, so if the server cannot supply
 * them the page says so instead of showing guessed ranges. This is the Sun's Rashi, not a person's Janma Rashi (the Moon's sign).
 */

export const SUN_INGRESS_TIME_ZONE = "Asia/Kolkata";
export const SUN_INGRESS_MIN_YEAR = 1900;
export const SUN_INGRESS_MAX_YEAR = 2100;

export interface SunIngress {
  /** Rashi key ("mithuna"), Sanskrit name ("Mithuna"), English name ("Gemini") and sidereal index (Mesha = 0). */
  key: string;
  name: string;
  english: string;
  index: number;
  /** Exact instants (UTC ISO) and the same instants in IST ("2026-06-15T12:54+05:30", rounded to the minute). */
  entersAt: string;
  entersIst: string;
  leavesAt: string;
  leavesIst: string;
}

export interface SunIngressYear {
  year: number;
  timeZone: string;
  ayanamsa: string;
  ingresses: SunIngress[];
}

export type SunIngressState =
  | { state: "loading" }
  | { state: "ready"; data: SunIngressYear }
  | { state: "error" };

/** The current calendar year in IST (the year the dates are shown for unless another is chosen). */
export const currentIstYear = (now: Date = new Date()): number =>
  Number(new Intl.DateTimeFormat("en-CA", { timeZone: SUN_INGRESS_TIME_ZONE, year: "numeric" }).format(now));

const cache = new Map<number, Promise<SunIngressYear>>();

const valid = (d: any, year: number): d is SunIngressYear =>
  d && d.year === year && Array.isArray(d.ingresses) && d.ingresses.length === 12 &&
  d.ingresses.every((i: any) => typeof i?.key === "string" && typeof i.entersIst === "string" && typeof i.leavesIst === "string");

export function fetchSunIngress(year: number): Promise<SunIngressYear> {
  const hit = cache.get(year);
  if (hit) return hit;
  const p = fetch(`${API_BASE_URL}/zodiac/sun-ingress?year=${year}`)
    .then(async (res) => {
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success || !valid(body.data, year)) throw new Error("Sun ingress dates unavailable");
      return body.data as SunIngressYear;
    });
  cache.set(year, p);
  p.catch(() => cache.delete(year)); // a failure is not remembered: the next view tries again
  return p;
}

/** Test helper. */
export const clearSunIngressCache = () => cache.clear();

export function useSunIngress(year: number): SunIngressState {
  const [s, setS] = useState<SunIngressState>({ state: "loading" });
  useEffect(() => {
    let live = true;
    setS({ state: "loading" });
    fetchSunIngress(year).then((data) => live && setS({ state: "ready", data }), () => live && setS({ state: "error" }));
    return () => { live = false; };
  }, [year]);
  return s;
}

/** "2026-06-15T12:54+05:30" -> its IST calendar parts. */
export const istParts = (ist: string): { y: number; m: number; d: number; time: string } => ({
  y: Number(ist.slice(0, 4)), m: Number(ist.slice(5, 7)), d: Number(ist.slice(8, 10)), time: ist.slice(11, 16),
});

/** IST date written in the chosen language ("15 Jun", or "15 Jun 2026" with the year). Latin digits are kept. */
export const formatIstDate = (ist: string, language: string, withYear = false): string => {
  const { y, m, d } = istParts(ist);
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", timeZone: "UTC", numberingSystem: "latn", ...(withYear ? { year: "numeric" } : {}) };
  const date = new Date(Date.UTC(y, m - 1, d));
  try {
    const out = new Intl.DateTimeFormat(language, opts).format(date);
    if (!/\bM\d{2}\b/.test(out)) return out;
    // Some browsers have no month names for a language (Chrome writes "2026 M06 15" for Punjabi): use the app's own translated
    // month names (the same dictionary entries the Birth Chart uses), day first.
    const month = i18n.t(`birthChart.months.${m - 1}`);
    return withYear ? `${d} ${month} ${y}` : `${d} ${month}`;
  } catch { return ist.slice(0, 10); }
};
