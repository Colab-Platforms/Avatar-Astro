import { Request, Response } from 'express';
import { generateHumanReadableInterpretation } from '../services/chatgptService.js';
import { WrongLanguageError, requestLanguage } from '../utils/responseLanguage.js';
import { getWeeklyHoroscope, WeeklyInvalidResponseError } from '../services/weeklyHoroscopeService.js';
import { getMonthlyHoroscope, MonthlyInvalidResponseError } from '../services/monthlyHoroscopeService.js';
import { getDailyHoroscope, parseSign, toPlainText, HoroscopeUnavailableError } from '../services/dailyHoroscopeService.js';
import { getExecutionId, reserveToolExecution, settleToolExecution, releaseToolExecution } from '../modules/payment/toolBilling.service.js';
import { TOOL_KEYS } from '../modules/payment/toolKeys.js';
import { ApiError } from '../utils/ApiError.js';
import { logError } from '../utils/safeError.js';
import { chartFactsFromBirth } from '../modules/gemstone/chart.facts.js';
import type { AyanamsaMode } from '../modules/gemstone/chart.engine.js';

// Generate human-readable birth chart interpretation
export const interpretBirthChart = async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;

  try {
    const { birthData } = req.body;

    if (!birthData) {
      return res.status(400).json({
        success: false,
        error: 'Birth data is required'
      });
    }

    // When birth details are sent, the chart is recalculated here and the browser's values are ignored.
    let facts = birthData;
    let ayanamsaMode: AyanamsaMode | undefined;
    if (birthData.birth) {
      try {
        const { ayanamsaMode: mode, ...calculated } = chartFactsFromBirth(birthData.birth);
        facts = calculated;
        ayanamsaMode = mode;
      } catch {
        return res.status(400).json({ success: false, error: 'The birth details could not be used to calculate a chart' });
      }
    }

    if (userId) {
      billed = await reserveToolExecution(userId, TOOL_KEYS.INTERP_BIRTH_CHART, executionId);
      if (billed.alreadySettled) {
        const saved = billed.execution!.resultPayload;
        const savedMode = saved && typeof saved === "object" && !Array.isArray(saved) ? saved.ayanamsaMode : undefined;
        // Older readings predate the alternative convention.
        if ((savedMode ?? "icrc") !== (ayanamsaMode ?? "icrc")) {
          return res.status(409).json({ success: false, error: "This request ID is already associated with a different chart convention." });
        }
        return res.json({ success: true, data: saved });
      }
    }

    // ASTRO-CP2 (Issue B): the 402->mock fallback was removed from generateHumanReadableInterpretation.
    // Any provider failure now throws, so the catch below releases the wallet reservation (no charge) and the
    // user gets a real error instead of fabricated text settled as a genuine reading.
    const reading = await generateHumanReadableInterpretation(facts, requestLanguage(req));
    const interpretation: typeof reading & { ayanamsaMode?: AyanamsaMode } = { ...reading };
    if (ayanamsaMode) interpretation.ayanamsaMode = ayanamsaMode;
    else delete interpretation.ayanamsaMode;

    if (userId && billed && !billed.skip) await settleToolExecution(executionId, interpretation);
    res.json({
      success: true,
      data: interpretation
    });
  } catch (error: any) {
    if (userId && billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    if (error instanceof ApiError) return res.status(error.statusCode).json({ success: false, error: error.message });
    if (error instanceof WrongLanguageError) return res.status(502).json({ success: false, error: error.message, code: error.code, language: error.language });
    logError('Interpretation Error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to generate interpretation'
    });
  }
};

// Daily horoscope for a Vedic Rashi: one stored reading per Rashi per Asia/Kolkata day (see dailyHoroscopeService).
export const generateAIDailyHoroscope = async (req: Request, res: Response) => {
  const sign = parseSign(req.params.sign);
  if (!sign) {
    return res.status(400).json({ success: false, error: 'Unknown Rashi' });
  }
  try {
    const h = await getDailyHoroscope(sign);
    // The reading changes at midnight IST, so it must never be served from a browser or CDN cache past that.
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: { ...h, horoscope: toPlainText(h.sections) } });
  } catch (error: any) {
    if (error instanceof HoroscopeUnavailableError) {
      return res.status(503).json({ success: false, code: 'HOROSCOPE_UNAVAILABLE', error: "Today's horoscope is not available right now. Please try again later." });
    }
    console.error('Horoscope Generation Error:', error?.message);
    res.status(500).json({ success: false, error: 'Failed to load the horoscope' });
  }
};

// Weekly horoscope for a Vedic Rashi: one stored reading per sign per Monday-Sunday week (Asia/Kolkata).
export const generateAIWeeklyHoroscope = async (req: Request, res: Response) => {
  const sign = parseSign(req.params.sign);
  if (!sign) {
    return res.status(400).json({ success: false, error: 'Unknown Rashi' });
  }
  try {
    const h = await getWeeklyHoroscope(sign);
    // The week rolls over at midnight IST on Monday, so this must not be cached past that.
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: h });
  } catch (error: any) {
    // Each cause gets its own code so the page can say what is actually wrong. Nothing is ever substituted for a missing reading.
    if (error instanceof WeeklyInvalidResponseError) {
      return res.status(502).json({ success: false, code: 'HOROSCOPE_INVALID', error: 'The weekly horoscope could not be completed. Please try again.' });
    }
    if (error instanceof HoroscopeUnavailableError) {
      return res.status(503).json({ success: false, code: 'HOROSCOPE_UNAVAILABLE', error: "This week's horoscope is not available right now. Please try again later." });
    }
    if (error?.code === 'P2021' || error?.code === 'P2022') {
      // The weekly_horoscopes table (or a column) is missing: the database migration has not been applied.
      console.error('Weekly horoscope: the database is missing the weekly_horoscopes table. Apply migration 20261121090000_add_weekly_horoscopes. Prisma code:', error.code);
      return res.status(503).json({ success: false, code: 'WEEKLY_NOT_READY', error: 'Weekly horoscopes are being set up. Please try again soon.' });
    }
    console.error('Weekly Horoscope Error:', error?.code ?? error?.message);
    res.status(500).json({ success: false, code: 'WEEKLY_FAILED', error: 'Failed to load the weekly horoscope' });
  }
};

// Monthly horoscope for a Vedic Rashi: the current Asia/Kolkata calendar month (kept in memory; see monthlyHoroscopeService.ts).
export const generateAIMonthlyHoroscope = async (req: Request, res: Response) => {
  const sign = parseSign(req.params.sign);
  if (!sign) {
    return res.status(400).json({ success: false, error: 'Unknown Rashi' });
  }
  try {
    const h = await getMonthlyHoroscope(sign);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: h });
  } catch (error: any) {
    if (error instanceof MonthlyInvalidResponseError) {
      return res.status(502).json({ success: false, code: 'HOROSCOPE_INVALID', error: 'The monthly horoscope could not be completed. Please try again.' });
    }
    if (error instanceof HoroscopeUnavailableError) {
      return res.status(503).json({ success: false, code: 'HOROSCOPE_UNAVAILABLE', error: "This month's horoscope is not available right now. Please try again later." });
    }
    console.error('Monthly Horoscope Error:', error?.message);
    res.status(500).json({ success: false, code: 'MONTHLY_FAILED', error: 'Failed to load the monthly horoscope' });
  }
};

// ASTRO-CP2 (Issue A): generateAICompatibility (GET /api/interpretation/compatibility) was removed. It
// billed INTERP_COMPAT and returned an AI-invented compatibility "percentage" from two Sun signs. It had no
// live frontend caller; the Love Compatibility feature uses the deterministic Ashtakoota (/api/compatibility).
