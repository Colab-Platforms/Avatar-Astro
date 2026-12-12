import { Router, type Request, type Response } from "express";
import { RASHIS, parseRashi, type Rashi } from "../modules/gochar/rashi.js";
import {
  SUN_INGRESS_MAX_YEAR, SUN_INGRESS_MIN_YEAR, SUN_INGRESS_TIME_ZONE, SunIngressError, currentIstYear, shortRange, sunIngressesForYear,
  type SunIngressPeriod,
} from "../modules/gochar/sunIngress.js";

/**
 * Public reference list of the twelve Vedic Rashis (sidereal zodiac, Lahiri).
 *
 * Contract: the paths and the response shape ({ success, data } with name, symbol, dates, element, ruling_planet) are unchanged
 * from the earlier version of this route, so existing callers keep working. The VALUES are Vedic:
 *  - name: the Rashi name (Mesha ... Meena); `key` is its URL id; `english` is the familiar English name shown first in the app.
 *  - dates: the dates on which the Sun is in the sidereal Rashi (Surya Gochar) in the CURRENT IST year, calculated by the engine
 *    (see modules/gochar/sunIngress.ts); `dates_year` names that year. They move by about a day from year to year, so they are
 *    computed, never stored. They are NOT how a person's Rashi is found: a person's Janma Rashi is the Moon's sidereal sign at birth.
 *  - ruling_planet: the classical lord. Uranus, Neptune and Pluto are not used in Vedic astrology.
 * `:sign` accepts the Rashi key ("mesha") and, for backward compatibility, the older sign ids ("aries"). That alias is by
 * position only (the first sidereal sign), not a date conversion. An unknown sign is a 404.
 *
 * GET /api/zodiac/sun-ingress?year=YYYY: the exact Sun ingress instants (Surya Sankranti) of one calendar year, in IST.
 * Consumers: the frontend Rashi pages, cards, wheel and selectors (frontend/src/lib/sunIngress.ts); the sign list is used by
 * backend/src/__tests__/routes/aiPipeline.node-test.ts as a non-AI probe. The frontend no longer stores any dates.
 */
const SYMBOLS = ["♈", "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐", "♑", "♒", "♓"];
const ENGLISH = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];

const toPublic = (r: Rashi, year: number, period: SunIngressPeriod | null) => ({
  key: r.key,
  name: r.name,
  english: ENGLISH[r.index],
  symbol: SYMBOLS[r.index],
  dates: period ? shortRange(period) : null,
  dates_year: year,
  dates_meaning: `Dates on which the Sun is in this sidereal Rashi (Surya Gochar) in ${year}, Indian Standard Time, calculated with the Lahiri ayanamsa. They shift by about a day from year to year. Your Janma Rashi is the Moon's sign at birth, not the Sun's.`,
  element: r.element,
  ruling_planet: r.lord,
  zodiac: "sidereal (Lahiri)",
});

/** This year's periods, or null if the engine could not provide them (then `dates` is null rather than a guessed range). */
const currentPeriods = (): { year: number; periods: SunIngressPeriod[] | null } => {
  const year = currentIstYear();
  try { return { year, periods: sunIngressesForYear(year) }; } catch { return { year, periods: null }; }
};

const istIso = (m: { date: string; time: string }) => `${m.date}T${m.time}+05:30`;

const router = Router();

router.get("/api/zodiac/signs", (_req: Request, res: Response) => {
  const { year, periods } = currentPeriods();
  res.json({ success: true, data: RASHIS.map((r) => toPublic(r, year, periods?.[r.index] ?? null)) });
});

router.get("/api/zodiac/signs/:sign", (req: Request, res: Response) => {
  const rashi = parseRashi(req.params.sign);
  if (!rashi) return res.status(404).json({ success: false, error: "Unknown Rashi" });
  const { year, periods } = currentPeriods();
  res.json({ success: true, data: toPublic(rashi, year, periods?.[rashi.index] ?? null) });
});

router.get("/api/zodiac/sun-ingress", (req: Request, res: Response) => {
  const raw = req.query.year;
  const year = raw === undefined ? currentIstYear() : typeof raw === "string" && /^\d{4}$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isInteger(year) || year < SUN_INGRESS_MIN_YEAR || year > SUN_INGRESS_MAX_YEAR) {
    return res.status(400).json({ success: false, code: "INVALID_YEAR", error: `year must be from ${SUN_INGRESS_MIN_YEAR} to ${SUN_INGRESS_MAX_YEAR}` });
  }
  let periods: SunIngressPeriod[];
  try {
    periods = sunIngressesForYear(year);
  } catch (e) {
    const message = e instanceof SunIngressError ? e.message : "Sun ingress calculation failed";
    return res.status(503).json({ success: false, code: "SUN_INGRESS_UNAVAILABLE", error: message });
  }
  res.set("Cache-Control", "public, max-age=86400");
  res.json({
    success: true,
    data: {
      year,
      timeZone: SUN_INGRESS_TIME_ZONE,
      zodiac: "sidereal",
      ayanamsa: "Lahiri (Chitrapaksha)",
      body: "Sun",
      meaning: "The instant the Sun enters each sidereal Rashi (Surya Sankranti). The Sun stays in that Rashi until it enters the next one.",
      precision: "Calculated to the minute; independent checks agree within about 1-2 minutes.",
      ingresses: periods.map((p) => ({
        key: p.rashi.key,
        name: p.rashi.name,
        english: ENGLISH[p.rashi.index],
        index: p.rashi.index,
        element: p.rashi.element,
        lord: p.rashi.lord,
        entersAt: p.entersAt.toISOString(),
        entersIst: istIso(p.enters),
        leavesAt: p.leavesAt.toISOString(),
        leavesIst: istIso(p.leaves),
      })),
    },
  });
});

export default router;
