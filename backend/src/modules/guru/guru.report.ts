import type { Request, Response } from "express";
import prisma from "@root/prisma.js";
import { consumeToolUse, getToolLimit, refundToolUse } from "../../services/toolLimits.js";
import { guruDevMode } from "../../config/dailyChatLimit.js";
import { getExecutionId, releaseToolExecution, reserveToolExecution, settleToolExecution } from "../payment/toolBilling.service.js";
import { TOOL_KEYS } from "../payment/toolKeys.js";
import { ApiError } from "../../utils/ApiError.js";
import { groqChat } from "../../utils/groqChat.js";
import { languageRule, requestLanguage, tokenBudget, type ResponseLanguage } from "../../utils/responseLanguage.js";
import { isInLanguage } from "./guru.language.js";

/** Mantras the report may suggest: the names on the Mantras & Chants page. Their text comes only from uploaded records. */
export const REPORT_MANTRAS: { id: string; name: string; match: string[] }[] = [
  { id: "gayatri", name: "Gayatri Mantra", match: ["gayatri"] },
  { id: "mahamrityunjaya", name: "Maha Mrityunjaya Mantra", match: ["mrityunjaya", "mrityunjay", "mahamrityunjaya"] },
  { id: "omnamahshivaya", name: "Om Namah Shivaya", match: ["namahshivaya", "namashivaya", "panchakshari"] },
  { id: "harekrishna", name: "Hare Krishna Mahamantra", match: ["harekrishna", "krishnamahamantra"] },
  { id: "gamganapataye", name: "Om Gam Ganapataye Namah", match: ["ganapataye", "ganpataye"] },
  { id: "hanuman", name: "Hanuman Mantra", match: ["hanuman"] },
  { id: "mahalakshmi", name: "Mahalakshmi Mantra", match: ["mahalakshmi", "mahalaxmi"] },
  { id: "saraswati", name: "Saraswati Vandana", match: ["saraswati", "sarasvati"] },
  { id: "vishnu", name: "Vishnu Mantra", match: ["vishnumantra", "namonarayanaya", "namonarayan"] },
  { id: "shriramjairam", name: "Shri Ram Jai Ram", match: ["shriramjairam", "ramjairam", "jairam", "jayram"] },
];
const MANTRA_IDS = REPORT_MANTRAS.map((m) => m.id).join(", ");

const PANDIT_DIAGNOSIS_SYSTEM = `Write all text in Hinglish (Roman-script Hindi mixed with English), keeping the JSON keys unchanged. You are AI Guru, an AI guide offering reflective guidance inspired by Vedic traditions (you are not a human astrologer and you have no birth chart). Generate a spiritual reflection report from the consultation. Base it only on what the seeker actually said; nothing has been calculated, so never state planet positions, dasha, scores, dates, forecasts or a scripture reference. Avoid fear-based language and guaranteed predictions. Never mention past lives, never write any mantra or verse text, and never name a price or say a paid ritual is needed. Return ONLY valid JSON with this exact structure:
{
  "diagnosis": {
    "rootCause": "1-2 sentence root cause, based on what the seeker said",
    "lifeAreaAffected": ["Career","Confidence","Financial Stability"],
    "summary": "2-3 sentence overall diagnosis"
  },
  "spiritualInsight": {
    "soulLesson": "Key lesson the soul is learning",
    "currentPhase": "Name of current life phase",
    "phaseDescription": "2-3 sentences describing this phase",
    "growthOpportunity": "How this challenge is an opportunity"
  },
  "remedies": [
    {"name":"Remedy name","description":"What to do exactly (free, optional, never a paid ritual)","duration":"21 Days","benefit":"Expected benefit","icon":"🪔","cost":"Free","effort":"Low"}
  ],
  "mantra": {
    "id":"ONE id from this list, nothing else: ${MANTRA_IDS}",
    "purpose":"Peace / Protection / Courage / Clarity / Devotion",
    "count":"108","duration":"40",
    "bestTime":"Brahma Muhurta (4:30-6 AM)"
  },
  "puja": {
    "name":"Puja name","procedure":"Step by step procedure",
    "duration":"1-2 hours",
    "materials":["Item 1","Item 2","Item 3"],"benefits":"Expected spiritual benefits"
  },
  "donations": {
    "items":["Black sesame","Blankets","Food to laborers","Feeding stray dogs"],
    "bestDay":"Saturday","significance":"Why these donations help"
  },
  "practicalGuidance": [
    "Vedic spiritual guidance 1 (e.g., offer Surya Arghya at sunrise, recite Hanuman Chalisa on Tuesdays)",
    "Vedic spiritual guidance 2 (e.g., fast on Saturdays and donate black sesame to the poor)",
    "Vedic spiritual guidance 3 (e.g., avoid anger and speak truth — Satya is a Vedic vow of protection)",
    "Vedic spiritual guidance 4 (e.g., place a Shri Yantra or Kuber Yantra in your home for prosperity)"
  ],
  "dailyActions": [
    {"task":"Chant mantra 108 times","done":false},
    {"task":"Offer mustard oil lamp","done":false},
    {"task":"Read Hanuman Chalisa","done":false},
    {"task":"Donate black sesame","done":false},
    {"task":"Practice patience in conflicts","done":false}
  ],
  "dailyPractices": [
    {"name":"Morning Meditation","duration":"10 mins","icon":"🧘","benefit":"Mental clarity"},
    {"name":"Gratitude Journal","duration":"5 mins","icon":"📝","benefit":"Positive mindset"},
    {"name":"Mantra Chanting","duration":"20 mins","icon":"📿","benefit":"Spiritual protection"}
  ],
  "followUpPrompts": [
    "What is the root of this?",
    "Will this impact my career?",
    "Which remedy is most important?",
    "What should I avoid this month?"
  ],
  "guidance": "Warm personalized message from AI Guru. 3-4 sentences. Start with My child, end with encouragement."
}`;

const TOP_LEVEL = ["forecast", "planetDashboard", "karmaScore", "timeline", "gemstone"];
const DIAGNOSIS = ["planetaryInfluence", "saturnScore", "severityScore", "areaScores", "confidenceLevels", "whyThisDiagnosis", "karmicPattern"];
/** Mantra fields the model must never write: the text, its translation and its meaning come only from an uploaded record. */
const MANTRA_TEXT = ["source", "sanskrit", "transliteration", "translation", "meaning", "deity", "precautions", "repetitionSymbolism"];
type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const without = (obj: Json, keys: string[]): Json => Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));

export function stripUncalculatedReport(report: unknown): Json | null {
  if (!isObject(report)) return null;
  const clean = without(report, TOP_LEVEL);
  if (isObject(clean.diagnosis)) clean.diagnosis = without(clean.diagnosis, DIAGNOSIS);
  if (isObject(clean.mantra)) clean.mantra = without(clean.mantra, MANTRA_TEXT);
  if (isObject(clean.puja)) clean.puja = without(clean.puja, ["estimatedCost"]);
  // Remedies are free and optional; anything the model priced is not shown.
  if (Array.isArray(clean.remedies)) clean.remedies = clean.remedies.filter((r) => !isObject(r) || r.cost === undefined || r.cost === "Free").map((r) => (isObject(r) ? without(r, ["effectiveness"]) : r));
  return clean;
}

const normalise = (s: string): string => s.toLowerCase().replace(/[^a-z]/g, "");
const OTHER_KIND = /aarti|arti|chalisa|stotra|sahasranam/;

/** A published Devotion Library mantra record, as the report needs it. */
export interface MantraRecord {
  title: string;
  lyricsText: string | null;
  meaning: string | null;
  deity: string | null;
}

/**
 * Replaces the model's mantra choice with the catalog name and, when an admin has uploaded and published that mantra, its
 * stored text and meaning. An id not on the list removes the mantra from the report.
 */
export function resolveMantra(report: Json, records: MantraRecord[]): Json {
  const chosen = report.mantra;
  if (!isObject(chosen)) return report;
  const pick = REPORT_MANTRAS.find((m) => m.id === String(chosen.id ?? "").trim());
  if (!pick) return without(report, ["mantra"]);
  const record = records.find((r) => {
    const title = normalise(r.title);
    return !OTHER_KIND.test(title) && pick.match.some((m) => title.includes(m));
  });
  const mantra: Json = { ...without(chosen, ["id"]), name: pick.name };
  if (record?.lyricsText) mantra.sanskrit = record.lyricsText;
  if (record?.meaning) mantra.meaning = record.meaning;
  if (record?.deity) mantra.deity = record.deity;
  return { ...report, mantra };
}

/** At least this many messages (both sides together) before a report can be made: a report needs something to summarise. */
export const MIN_REPORT_MESSAGES = 4;
/** Reports per user in any 24 hours, unless an admin sets a limit for "guru-report". */
export const DEFAULT_REPORT_LIMIT = 3;

function collectWritten(v: unknown, out: string[]) {
  if (typeof v === "string") {
    const t = v.trim();
    if (t) out.push(t);
  } else if (Array.isArray(v)) {
    for (const item of v) collectWritten(item, out);
  } else if (isObject(v)) {
    for (const [k, val] of Object.entries(v)) {
      if (k !== "sanskrit" && k !== "transliteration" && k !== "icon" && k !== "done") collectWritten(val, out);
    }
  }
}

function parseReportJson(raw: string): Json | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return stripUncalculatedReport(JSON.parse(raw.slice(start, end + 1)));
  } catch {
    return null;
  }
}

/**
 * POST /api/inner-voice/guru/report
 * Builds the consultation report entirely on the server and strips any uncalculated fields.
 */
export async function guruReport(req: Request, res: Response) {
  const history = Array.isArray(req.body?.history)
    ? req.body.history
        .filter((m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m?.content === "string" && m.content.trim())
        .slice(-30)
        .map((m: any) => `${m.role === "user" ? "Seeker" : "AI Guru"}: ${m.content.trim().slice(0, 1500)}`)
    : [];
  if (history.length < MIN_REPORT_MESSAGES) {
    return res.status(400).json({ success: false, code: "TOO_SHORT", error: "Talk with the Guru a little more before making a report." });
  }
  const userId = req.user!.id;

  // Daily limit (a report is several times the size of a chat reply). A failure of ours gives the use back.
  let attemptId: string | null = null;
  try {
    const limit = (await getToolLimit("guru-report").catch(() => null)) ?? DEFAULT_REPORT_LIMIT;
    const used = await consumeToolUse("guru-report", userId, limit);
    if (!used.allowed) {
      return res.status(429).json({ success: false, code: "TOOL_LIMIT_REACHED", error: `You can make ${limit} reports in 24 hours. Please try again later.`, data: { limit, retryAt: used.retryAt.toISOString() } });
    }
    attemptId = used.attemptId;
  } catch (err: any) {
    console.warn("Guru report limit check failed, allowing:", err?.message);
  }
  const giveBack = () => (attemptId ? refundToolUse(attemptId).catch(() => {}) : undefined);

  // Billing: charged only when a price for report.guru is switched on; released if no report is shown.
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    if (!guruDevMode()) billed = await reserveToolExecution(userId, TOOL_KEYS.REPORT_GURU, executionId);
    if (billed?.alreadySettled) return res.json(billed.execution!.resultPayload);
  } catch (err) {
    await giveBack();
    if (err instanceof ApiError) return res.status(err.statusCode).json({ success: false, code: "BILLING", error: err.message });
    throw err;
  }
  const fail = async (status: number, body: Record<string, unknown>) => {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    await giveBack();
    return res.status(status).json({ success: false, ...body });
  };

  const lang: ResponseLanguage | undefined = requestLanguage(req);
  const system = PANDIT_DIAGNOSIS_SYSTEM + languageRule(lang, "");
  const maxTokens = tokenBudget(3500, lang, 8000);
  try {
    const raw = await groqChat({
      messages: [
        { role: "system", content: system },
        { role: "user", content: `Based on this consultation, generate the complete diagnosis report:\n\n${history.join("\n")}` },
      ],
      maxTokens,
      temperature: 0.6,
      json: true,
    });
    const parsed = parseReportJson(raw);
    if (!parsed) return fail(502, { error: "Could not parse diagnosis report" });
    if (lang) {
      const parts: string[] = [];
      collectWritten(parsed, parts);
      if (!isInLanguage(parts.join("\n"), lang)) return fail(502, { code: "WRONG_LANGUAGE", error: "Report was not written in the chosen language" });
    }
    const records = await prisma.mantraChant
      .findMany({ where: { status: "PUBLISHED" }, select: { title: true, lyricsText: true, meaning: true, deity: true } })
      .catch(() => [] as MantraRecord[]);
    const result = { success: true, data: resolveMantra(parsed, records) };
    if (billed && !billed.skip) await settleToolExecution(executionId, result);
    return res.json(result);
  } catch (err: any) {
    console.error("Guru report error:", err?.name ?? err?.message);
    return fail(502, { error: "Failed to generate diagnosis report" });
  }
}
