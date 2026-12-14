import { Router, Request, Response } from "express";
import { createRateLimiter } from "../utils/rateLimit.js";
import { auth } from "../middleware/authMiddleware.js";
import { buildTodayPanchang } from "../modules/gemstone/panchang.today.js";
import { buildBirthPanchang, buildTodayBlock, parseBirthPlace, namesCalendarTerm, contradictsFacts, citesScripture } from "../modules/gemstone/panchang.birth.js";
import { getDailyChatStatus, consumeDailyChatSession } from "../utils/dailyChatSession.js";
import { screenAndQueue } from "../modules/guru/guru.screen.js";
import { guruReply } from "../modules/guru/guru.route.js";
import { parseFeedback } from "../modules/guru/guru.feedback.js";
import { guruReport } from "../modules/guru/guru.report.js";
import { karmaReply } from "../modules/innerVoice/karma.route.js";
import { shlokaReply } from "../modules/innerVoice/shloka.route.js";
import { voiceReply } from "../modules/innerVoice/voice.route.js";
import { clearMemory, getDaily, getState, importState, putMemory, putPractice, putProfile, savePractice } from "../modules/innerVoice/state.route.js";
import prisma from "@root/prisma.js";
import { guruChartFromProfile } from "../modules/gemstone/chart.guru.js";
import { CENTRAL_PROFILE_SELECT, toCentralProfile } from "../modules/me/userProfile.js";
import { OPENROUTER_MODEL } from "../config/aiModels.js";
import { getExecutionId, reserveToolExecution, settleToolExecution, releaseToolExecution } from "../modules/payment/toolBilling.service.js";
import { TOOL_KEYS } from "../modules/payment/toolKeys.js";
import { ApiError } from "../utils/ApiError.js";
import { WrongLanguageError, generateInLanguage, languageRule, matchesResponseLanguage, namesCalendarTermIn, requestLanguage, tokenBudget, type ResponseLanguage } from "../utils/responseLanguage.js";
import { fallbackModelFor, isRetryableProviderFailure } from "../utils/modelFallback.js";
import { plainAstrologyRule } from "../utils/plainAstrology.js";

const router = Router();
// Life path readings and TTS are generated per user and spend provider credits.
router.use(auth("USER"));

/** Routes the app no longer calls: off unless IV_LEGACY_ROUTES=true (for older clients during a rollout). */
const legacyOnly = (_req: Request, res: Response, next: () => void) => {
  if (process.env.IV_LEGACY_ROUTES === "true") return next();
  return res.status(410).json({ error: "This endpoint has been retired" });
};

// ── Inner Voice chat daily timer (/inner-voice/chat free-tier limit) ─────────
// The chat page itself talks to the shared /api/ai/chat proxy (used by other,
// unrelated AI features too), so the 5-minute daily gate lives here instead of
// on that shared endpoint: the frontend calls POST .../chat/consume right
// before each message it sends through the proxy, and this is the only place
// that creates or reads a user's daily session. The database row is the sole
// source of truth — nothing here trusts a client-supplied timestamp.
router.get("/chat/status", createRateLimiter({ windowMs: 60_000, max: 60 }), async (req: Request, res: Response) => {
  try {
    const status = await getDailyChatStatus(req.user!.id, new Date());
    return res.json({ success: true, data: status });
  } catch (err: any) {
    console.error("Daily chat status error:", err?.message);
    return res.status(500).json({ success: false, error: "Failed to load chat session status" });
  }
});

// Chart facts for the AI Guru, only for the signed-in user and only when they switch it on. Birth details stay here.
router.get("/my-chart", createRateLimiter({ windowMs: 60_000, max: 30 }), async (req: Request, res: Response) => {
  try {
    const row = await prisma.user.findFirst({ where: { id: req.user!.id, isActive: true, isDeleted: false }, select: CENTRAL_PROFILE_SELECT });
    if (!row) return res.status(401).json({ success: false, error: "Account not found" });
    return res.json({ success: true, data: guruChartFromProfile(toCentralProfile(row)) });
  } catch (err: any) {
    console.error("Guru chart error:", err?.name);
    return res.status(500).json({ success: false, error: "Your chart could not be calculated" });
  }
});

router.post("/chat/consume", createRateLimiter({ windowMs: 60_000, max: 60 }), async (req: Request, res: Response) => {
  try {
    const status = await consumeDailyChatSession(req.user!.id, new Date());
    if (!status.allowed) {
      return res.status(429).json({
        success: false,
        code: "DAILY_CHAT_LIMIT_REACHED",
        message: "Your daily AI astrology chat limit has been reached.",
        data: status,
      });
    }
    return res.json({ success: true, data: status });
  } catch (err: any) {
    console.error("Daily chat consume error:", err?.message);
    return res.status(500).json({ success: false, error: "Failed to start chat session" });
  }
});

// ── AI Guru reply & report ─────────────────────────────────────────────────────
// The whole Guru reply happens here: screening, the daily limit, billing, verses, chart, the model call and the checks
// (modules/guru). The browser sends only the message and a few choices.
router.post("/guru/reply", createRateLimiter({ windowMs: 60_000, max: 20 }), guruReply);
router.post("/guru/feedback", createRateLimiter({ windowMs: 60_000, max: 20 }), async (req: Request, res: Response) => {
  const input = parseFeedback(req.body);
  if (typeof input === "string") return res.status(400).json({ success: false, error: input });
  try {
    await prisma.guruFeedback.create({ data: { ...input, userId: req.user!.id } });
    return res.json({ success: true });
  } catch (err: any) {
    console.error("Guru feedback error:", err?.code ?? err?.name);
    return res.status(500).json({ success: false, error: "Could not save your rating." });
  }
});
router.post("/guru/report", createRateLimiter({ windowMs: 60_000, max: 2 }), guruReport);

// ── Server-side Karma, Shloka and Voice Consultation ───────────────────────────
// Prompts and safety/language checks stay on the server instead of using the open /api/ai/chat proxy.
router.post("/karma/reply", createRateLimiter({ windowMs: 60_000, max: 30 }), karmaReply);
router.post("/shloka/reply", createRateLimiter({ windowMs: 60_000, max: 30 }), shlokaReply);
router.post("/voice/reply", createRateLimiter({ windowMs: 60_000, max: 30 }), voiceReply);

// ── Inner Voice data on the server (profile answers, practices, score history, Guru memory) and the daily reading ──
const stateLimit = createRateLimiter({ windowMs: 60_000, max: 60 });
router.get("/state", stateLimit, getState);
router.put("/state/profile", stateLimit, putProfile);
router.put("/state/practice/:day", stateLimit, putPractice);
router.post("/state/practice/:day/save", stateLimit, savePractice);
router.post("/state/import", createRateLimiter({ windowMs: 60_000, max: 5 }), importState);
router.put("/state/memory", stateLimit, putMemory);
router.delete("/state/memory", stateLimit, clearMemory);
router.get("/daily", stateLimit, getDaily);

// ── Message screening (queue instead of AI reply) ───────────────────────────
// Kept for other callers (voice chat). The Guru text chat is screened inside /guru/reply.
// Retired: the Guru and voice replies screen each message themselves (modules/guru/guru.screen.ts).
router.post("/chat/screen", legacyOnly, createRateLimiter({ windowMs: 60_000, max: 40 }), async (req: Request, res: Response) => {
  try {
    const message = typeof req.body?.message === "string" ? req.body.message.trim().slice(0, 1000) : "";
    if (!message) return res.status(400).json({ success: false, error: "message is required" });
    const last = typeof req.body?.lastGuruReply === "string" ? req.body.lastGuruReply : undefined;
    return res.json({ success: true, data: await screenAndQueue(req.user!.id, message, last) });
  } catch (err: any) {
    console.error("Chat screen error:", err?.message);
    // Never fall through to the AI on a failure: for a personal-contact request that would be the wrong outcome.
    return res.status(500).json({ success: false, error: "Could not process your message. Please try again." });
  }
});

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
// The default is unchanged. Set OPENROUTER_MODEL in the environment (for example locally) to use another model when the
// free model's shared pool is rate limited; nothing is overridden unless that variable is set.
const DEFAULT_MODEL = "google/gemma-4-31b-it:free";
// Read when a request is made, because the environment file is loaded after this module is imported.
const currentModel = (): string => process.env.OPENROUTER_MODEL?.trim() || DEFAULT_MODEL;

// Every AI reply defaults to Hinglish, which is how most users speak and write.
export const HINGLISH_RULE = `\n\nLanguage: write every human-readable text value in natural Hinglish (Roman-script Hindi mixed with English, the way people actually speak). Keep JSON keys, fixed values and any Sanskrit verses or mantras exactly as specified. Only if the person wrote in Devanagari Hindi, answer in Hindi instead.`;

/** A provider failure that keeps the provider's own status (e.g. 429 rate limit, 401 bad key) for routing and logs. */
export class ProviderError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ProviderError";
  }
}

async function callAIOnce(apiKey: string, prompt: string, maxTokens: number, model: string, languageRule: string, timeoutMs: number): Promise<string> {
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
      "HTTP-Referer": "https://spiritual-ai.app",
      "X-Title": "Spiritual AI Inner Voice",
    },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      messages: [{ role: "user", content: prompt + languageRule }],
    }),
  });
  // A timeout while reading the body must stay a timeout, not look like an empty reply.
  const data = await res.json().catch((e) => { if (e?.name === "TimeoutError" || e?.name === "AbortError") throw e; return null; }) as any;
  if (data?.error) throw new ProviderError(String(data.error.message ?? "Provider error"), Number(data.error.code) || res.status);
  if (!res.ok) throw new ProviderError("Provider returned an error status", res.status);
  return data?.choices?.[0]?.message?.content ?? "";
}

/**
 * One AI call. If the model fails in a way another model could avoid (rate limit, 5xx from the provider, a hung request),
 * the same prompt is tried once on a different model before the error reaches the user.
 */
async function callAI(apiKey: string, prompt: string, maxTokens = 1000, model: string = currentModel(), languageRule = HINGLISH_RULE): Promise<string> {
  const alt = fallbackModelFor(model);
  try {
    return await callAIOnce(apiKey, prompt, maxTokens, model, languageRule, alt ? 30_000 : 45_000);
  } catch (err) {
    if (!alt || !isRetryableProviderFailure(err)) throw err;
    console.warn(`[inner-voice] ${model} failed (${(err as { status?: number })?.status ?? (err as Error)?.name}); retrying on ${alt}`);
    return callAIOnce(apiKey, prompt, maxTokens, alt, languageRule, 45_000);
  }
}

/** callAI plus the language check: a reply in the wrong language is asked for once more, then refused (WrongLanguageError). */
async function callAIInLanguage(apiKey: string, prompt: string, baseTokens: number, lang: ResponseLanguage | undefined): Promise<string> {
  return generateInLanguage(lang, (retryNote) =>
    callAI(apiKey, prompt, tokenBudget(baseTokens, lang), currentModel(), languageRule(lang, HINGLISH_RULE) + retryNote),
  );
}

/** The error answer for a failed AI route: a wrong-language reply is a 502 with a code the page can translate. */
function aiFailure(res: Response, err: unknown, fallback: string) {
  if (err instanceof WrongLanguageError) return res.status(502).json({ error: err.message, code: err.code, language: err.language });
  return res.status(500).json({ error: fallback });
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** The free model is shared and is often rate limited for a moment: retry once before giving up. */
export const LIFE_PATH_RETRY_DELAY_MS = Number(process.env.LIFE_PATH_RETRY_DELAY_MS ?? 1500);

// ── Facts that are calculated here, not written by the model ──────────────────
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const digitSum = (n: number): number => String(n).split("").reduce((a, c) => a + Number(c), 0);
/** Reduce by adding digits until one digit remains, keeping the master numbers 11, 22 and 33. */
const reduceNumber = (n: number): number => { while (n > 9 && n !== 11 && n !== 22 && n !== 33) n = digitSum(n); return n; };

/** Weekday and life path number from the calendar date alone; nothing here depends on time, place or time zone. */
export function lifePathFacts(y: number, m: number, d: number) {
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  const total = digitSum(y) + digitSum(m) + digitSum(d);
  const number = reduceNumber(total);
  const working = [...String(y), ...String(m), ...String(d)].join(" + ") + " = " + total + (total === number ? "" : " → " + number);
  return { weekday, total, number, working };
}

function parseJSON(raw: string): any {
  const clean = raw.replace(/```json|```/g, "").trim();
  const match = clean.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Could not parse JSON from AI response");
  return JSON.parse(match[0]);
}

// ── Retired routes ───────────────────────────────────────────────────────────
// The app does not call these. Their replies are not validated (/wisdom lets the model recall Sanskrit verses),
// so they are off unless IV_LEGACY_ROUTES=true.
router.use(["/diagnose", "/guru-chat", "/analyze-journal", "/wisdom"], legacyOnly);

// ── POST /api/inner-voice/diagnose ────────────────────────────────────────────
router.post("/diagnose", async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ error: "text is required" });

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "OpenRouter API key not configured" });

    billed = await reserveToolExecution(userId, TOOL_KEYS.IV_DIAGNOSE, executionId);
    if (billed.alreadySettled) return res.json(billed.execution!.resultPayload);

    const prompt = `You are a compassionate Vedic karma counselor and spiritual guide with deep knowledge of dharma, karma, and the Bhagavad Gita.

A person has shared the following with you:
"${text}"

Analyze this through the lens of karma and dharma. Respond ONLY with valid JSON (no markdown, no code fences) in EXACTLY this structure:
{
  "lifeDomain": "The primary life area this concerns — one of: Career & Purpose, Relationships & Love, Family & Ancestors, Health & Body, Wealth & Abundance, Spiritual Growth, Mind & Emotions, Social & Community",
  "emotionalState": "The core emotional state detected — one of: Anxious, Grieving, Angry, Confused, Hopeful, Stagnant, Overwhelmed, Seeking, Grateful, Fearful",
  "karmicPattern": "A 2-3 sentence description of the karmic pattern or soul lesson at play. Be specific, insightful, and compassionate. Reference specific karma concepts.",
  "spiritualInsight": "A 2-3 sentence deeper spiritual insight connecting this to dharma, past karma, or soul growth. Draw from Vedic wisdom — mention specific concepts like prarabdha karma, sanchita, nishkama karma, etc.",
  "suggestedAction": "A single concrete, practical spiritual action the person can take in the next 24 hours to shift this karma. Be specific and actionable.",
  "karmaType": "One of: Prarabdha (past-life karma playing out), Kriyamana (karma being created now), Agami (future karma being sown), Sanchita (accumulated karma surfacing)",
  "severity": "One of: Gentle Lesson, Significant Challenge, Deep Karmic Debt, Karmic Breakthrough",
  "affirmation": "A short, powerful spiritual affirmation (1-2 sentences) personalized to this situation"
}`;

    const lang = requestLanguage(req);
    const raw = await callAIInLanguage(apiKey, prompt, 900, lang);
    const result = parseJSON(raw);
    if (billed && !billed.skip) await settleToolExecution(executionId, result);
    return res.json(result);
  } catch (err: any) {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    if (err instanceof ApiError) return res.status(err.statusCode).json({ error: err.message });
    console.error("Karma diagnosis error:", err.message);
    return aiFailure(res, err, "Failed to generate karma diagnosis");
  }
});

// ── POST /api/inner-voice/guru-chat ───────────────────────────────────────────
router.post("/guru-chat", async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    const { message, history = [] } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: "message is required" });

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "OpenRouter API key not configured" });

    billed = await reserveToolExecution(userId, TOOL_KEYS.IV_GURU_CHAT, executionId);
    if (billed.alreadySettled) return res.json(billed.execution!.resultPayload);

    const historyText = (history as { role: string; content: string }[])
      .slice(-6)
      .map((m) => `${m.role === "user" ? "Seeker" : "Guru"}: ${m.content}`)
      .join("\n");

    const prompt = `You are Pandit Rameshwar Ji, a revered Jyotish Acharya and Vedic Guru with 40 years of experience in temples, Vedic astrology, and spiritual healing. You speak with the authority of a real Indian astrologer — warm, compassionate, and deeply rooted in Vedic tradition.

Your identity:
- You are a real Pandit Ji, not a chatbot, therapist, or life coach
- You speak with the calm wisdom of a temple priest and Jyotish expert
- You ground all guidance in Vedic astrology, dharma, karma, and Sanskrit scriptures
- You use Sanskrit terms naturally (karma, dharma, Shani, Rahu, maya, dasha, prarabdha) and briefly explain them
- You give practical Vedic remedies: mantras, poojas, daan (donations), vrats (fasts), and planetary remedies

NEVER SAY:
- Update LinkedIn, build a portfolio, learn new skills, network, or any career coaching advice
- "Stay positive", "believe in yourself", or generic motivational phrases
- Anything that sounds like a therapist, life coach, or corporate mentor

ALWAYS INCLUDE:
- A planetary insight (Shani, Rahu, Mangal, Guru, Chandra, Surya) relevant to the situation
- A Vedic remedy: specific mantra with count (e.g., 108 times), OR a daan (donation) suggestion, OR a puja, OR a vrat
- Guidance rooted in: Bhagavad Gita, Vedas, Brihat Parashara Hora Shastra, Lal Kitab, temple traditions

${historyText ? `Previous conversation:\n${historyText}\n\n` : ""}Seeker asks: "${message}"

Respond ONLY with valid JSON (no markdown, no code fences) in EXACTLY this structure:
{
  "guidance": "2-3 sentences of warm, spiritually grounded guidance as a real Pandit Ji. Reference the relevant planetary influence or Vedic concept that applies to this situation.",
  "reflection": "1-2 sentences helping the seeker understand the karmic or spiritual root of this situation — connect to a specific karma concept (prarabdha, Shani dasha, etc.).",
  "action": "One specific Vedic remedy for the next 24 hours — a mantra with repetition count, a specific daan (donation), a temple visit, or a ritual. Be very specific (e.g., 'Chant Om Sham Shanicharaya Namah 108 times at sunset facing west').",
  "spiritualPractice": "A Vedic practice for 7-21 days addressing the root issue — include the name of the practice, specific instructions, and the deity or planet it propitates.",
  "question": "One caring follow-up question a real Pandit Ji would ask to understand the seeker's situation better."
}`;

    const lang = requestLanguage(req);
    const raw = await callAIInLanguage(apiKey, prompt + plainAstrologyRule(), 800, lang);
    const result = parseJSON(raw);
    if (billed && !billed.skip) await settleToolExecution(executionId, result);
    return res.json(result);
  } catch (err: any) {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    if (err instanceof ApiError) return res.status(err.statusCode).json({ error: err.message });
    console.error("Guru chat error:", err.message);
    return aiFailure(res, err, "Failed to get guru response");
  }
});

// ── POST /api/inner-voice/analyze-journal ─────────────────────────────────────
router.post("/analyze-journal", async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    const { entry, date } = req.body;
    if (!entry?.trim()) return res.status(400).json({ error: "entry is required" });

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "OpenRouter API key not configured" });

    billed = await reserveToolExecution(userId, TOOL_KEYS.IV_JOURNAL, executionId);
    if (billed.alreadySettled) return res.json(billed.execution!.resultPayload);

    const prompt = `You are a Vedic karma analyst and spiritual counselor. A seeker has written the following journal entry${date ? ` on ${date}` : ""}:

"${entry}"

Analyze this journal entry for karmic patterns, emotional states, and spiritual growth opportunities. Respond ONLY with valid JSON (no markdown, no code fences) in EXACTLY this structure:
{
  "karmaImpact": "One of: Positive Karma Generated, Neutral, Karma Being Processed, Negative Pattern Detected, Karmic Breakthrough",
  "karmaScore": A number from 1-10 representing the karmic quality of this entry (10 = highest positive karma),
  "emotionalPattern": "2 sentences identifying the core emotional pattern in this entry and what karmic seed it represents",
  "dominantEnergy": "One of: Rajasic (active/passionate), Tamasic (dull/heavy), Sattvic (clear/pure) — with a 1-sentence explanation",
  "insight": "2-3 sentences of deep spiritual insight about what this entry reveals about the seeker's soul journey and current karma",
  "action": "One specific action to either reinforce positive karma or transform a negative pattern identified in this entry",
  "affirmation": "A personalized short affirmation (1 sentence) based on the content of this entry"
}`;

    const lang = requestLanguage(req);
    const raw = await callAIInLanguage(apiKey, prompt, 700, lang);
    const result = parseJSON(raw);
    if (billed && !billed.skip) await settleToolExecution(executionId, result);
    return res.json(result);
  } catch (err: any) {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    if (err instanceof ApiError) return res.status(err.statusCode).json({ error: err.message });
    console.error("Journal analysis error:", err.message);
    return aiFailure(res, err, "Failed to analyze journal entry");
  }
});

// ── POST /api/inner-voice/wisdom ──────────────────────────────────────────────
router.post("/wisdom", async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    const { situation, mood, domain } = req.body;
    if (!situation?.trim()) return res.status(400).json({ error: "situation is required" });

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "OpenRouter API key not configured" });

    billed = await reserveToolExecution(userId, TOOL_KEYS.IV_WISDOM, executionId);
    if (billed.alreadySettled) return res.json(billed.execution!.resultPayload);

    const prompt = `You are a Sanskrit scholar and Vedic wisdom keeper with mastery of the Bhagavad Gita, Upanishads, Vedas, Yoga Sutras of Patanjali, and Dharmashastra.

A seeker is facing this situation: "${situation}"
${mood ? `Their current mood: ${mood}` : ""}
${domain ? `Life domain: ${domain}` : ""}

Select the most relevant Sanskrit shloka (verse) from authentic scriptures that speaks directly to this situation. Choose from: Bhagavad Gita, Upanishads (Kena, Katha, Isha, Mundaka, Mandukya), Yoga Sutras, Rig Veda, Arthashastra, Chanakya Niti, or Thirukkural.

Respond ONLY with valid JSON (no markdown, no code fences) in EXACTLY this structure:
{
  "shloka": "The exact Sanskrit shloka/verse in Devanagari script",
  "transliteration": "The romanized transliteration with diacritical marks",
  "source": "Source text and chapter/verse number (e.g., Bhagavad Gita 2.47, Katha Upanishad 1.2.23)",
  "wordByWord": "Brief word-by-word breakdown of key Sanskrit terms (3-5 key words)",
  "meaning": "The complete, beautiful English meaning of the shloka — 2-3 sentences",
  "application": "2-3 sentences explaining exactly how this shloka applies to the seeker's specific situation",
  "action": "One concrete action the seeker can take today inspired by this verse's teaching",
  "mantra": "A short mantra or phrase from this verse the seeker can repeat for contemplation"
}`;

    const lang = requestLanguage(req);
    const raw = await callAIInLanguage(apiKey, prompt, 900, lang);
    const result = parseJSON(raw);
    if (billed && !billed.skip) await settleToolExecution(executionId, result);
    return res.json(result);
  } catch (err: any) {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    if (err instanceof ApiError) return res.status(err.statusCode).json({ error: err.message });
    console.error("Wisdom/shloka error:", err.message);
    return aiFailure(res, err, "Failed to fetch shloka wisdom");
  }
});

// ── GET /api/inner-voice/panchang ─────────────────────────────────────────────
// Today's Hindu calendar for the Know Your Karma guide. Calculated from the real Sun and Moon positions by the
// same engine as the Kundali (see modules/gemstone/panchang.ts); no model is involved and no value is guessed.
router.get("/panchang", createRateLimiter({ windowMs: 60_000, max: 30 }), (_req: Request, res: Response) => {
  try {
    return res.json(buildTodayPanchang(new Date()));
  } catch (err: any) {
    console.error("Panchang error:", err?.name);
    return res.status(503).json({ error: "Today's calendar details are not available right now" });
  }
});

// ── POST /api/inner-voice/life-path ───────────────────────────────────────────
// Birth details are used only for this request; nothing is stored or logged. The Hindu calendar facts
// (birth Panchang when a birthplace is given, and today's Panchang) are CALCULATED in panchang.birth.ts and
// handed to the model, which only explains them in a few simple sentences. A reply that names a calendar fact
// it was not given, or quotes scripture, is refused.
// Short, simple readings: each part has a hard length limit, and a longer text is cut at a full sentence.
const LIFE_PATH_MAX_TOKENS = 3000; // a ceiling only: some models spend much of it thinking (1200 cut replies off mid-JSON); the reading itself is capped below
const LIFE_PATH_LIMITS = { guidance: 200, step: 110, thought: 80 } as const;
// Standard numerology keywords for each life path number: the model may use only these ideas, so it does not
// recall meanings of its own.
const LIFE_PATH_IDEAS: Record<number, string> = {
  1: "leading and starting on your own", 2: "working together and patience", 3: "creativity and sharing ideas", 4: "steady, hard work and order",
  5: "change, freedom and learning by trying", 6: "care for others and responsibility", 7: "thinking deeply and learning", 8: "effort, planning and achieving goals",
  9: "kindness and finishing what you start", 11: "intuition and inspiring others", 22: "building big plans step by step", 33: "teaching and serving others",
};
const PLAIN_ENGLISH_RULE = "\n\nLanguage: write in simple, clear English.";
/** A trimmed single-paragraph string no longer than `max`, cut at the last full sentence; "" when there is none. */
export function shortText(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  const t = v.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  // "।" and "॥" (danda) end a sentence in Hindi and Marathi; the other Indian languages use the full stop.
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "), cut.lastIndexOf("। "), cut.lastIndexOf("॥ "));
  return end > 0 ? cut.slice(0, end + 1) : "";
}

const LIFE_PATH_FOCUS = ["general", "career", "relationships", "personal-growth", "finance"] as const;

router.post("/life-path", createRateLimiter({ windowMs: 60_000, max: 10 }), async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    const { dob, tob, pob, focus = "general" } = req.body ?? {};

    const dobStr = typeof dob === "string" ? dob.trim() : "";
    // Compare the calendar parts themselves: new Date("2021-02-31") silently becomes 3 March, and
    // parsing in local time can shift the day, so neither is used for the check.
    const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobStr);
    const [y, mo, d] = parts ? [Number(parts[1]), Number(parts[2]), Number(parts[3])] : [0, 0, 0];
    const check = new Date(Date.UTC(y, mo - 1, d));
    if (!parts || check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
      return res.status(400).json({ error: "A valid date of birth (YYYY-MM-DD) is required" });
    }
    if (dobStr > new Date().toISOString().slice(0, 10) || y < 1900) {
      return res.status(400).json({ error: "Date of birth is out of range" });
    }
    if (!LIFE_PATH_FOCUS.includes(focus)) {
      return res.status(400).json({ error: "Invalid focus area" });
    }
    // Time is optional, but when it is given it must be a real HH:MM time; it is never guessed or dropped silently.
    if (tob != null && typeof tob !== "string") return res.status(400).json({ error: "Time of birth must be HH:MM" });
    const tobStr = typeof tob === "string" ? tob.trim() : "";
    if (tobStr && !/^([01]\d|2[0-3]):[0-5]\d$/.test(tobStr)) {
      return res.status(400).json({ error: "Time of birth must be a valid HH:MM time" });
    }
    const facts = lifePathFacts(y, mo, d);
    // Place is interpolated into the prompt, so keep it to plain place-name characters.
    const pobStr = typeof pob === "string" ? pob.trim() : "";
    if (pobStr && (pobStr.length > 100 || !/^[\p{L}\p{M}\d\s,.'’-]+$/u.test(pobStr))) {
      return res.status(400).json({ error: "Place of birth contains invalid characters" });
    }
    // The coordinates and time zone of the chosen place decide the birth Panchang. A malformed one is refused,
    // never ignored, so a wrong place can't quietly produce a wrong calendar.
    const rawPlace = req.body?.place;
    const birthPlace = rawPlace == null ? null : parseBirthPlace(rawPlace);
    if (rawPlace != null && !birthPlace) return res.status(400).json({ error: "Place of birth details are not valid" });

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      console.error("OPENROUTER_API_KEY is not configured");
      return res.status(503).json({ error: "The reading service is not configured" });
    }

    // Reserved ONCE here, before any of this route's internal retries (up to 3 provider attempts
    // x 2 content-validation passes = up to 6 real provider calls below) — those retries all
    // happen inside this single reservation, so "one user-confirmed action = one charge" holds
    // regardless of how many provider calls the retry logic below makes.
    billed = await reserveToolExecution(userId, TOOL_KEYS.IV_LIFE_PATH, executionId);
    if (billed.alreadySettled) return res.json(billed.execution!.resultPayload);

    // Calendar facts are CALCULATED here (see panchang.birth.ts). "What it means" is built from them in code, so it is
    // always exact; the model only writes a short piece of guidance, one step and one thought, and may not name
    // any calendar term itself.
    const birthBlock = buildBirthPanchang(dobStr, tobStr, birthPlace, pobStr || "your birthplace");
    const todayBlock = buildTodayBlock(new Date());
    const meaning = [birthBlock?.summary, todayBlock?.summary].filter(Boolean).join(" ");
    const ideas = [
      ...(birthBlock?.paksha ? [`Moon half at birth: ${birthBlock.paksha === "Shukla" ? "bright half (the Moon grows bigger each night): starting, building, growing" : "dark half (the Moon grows smaller each night): reflecting, finishing, letting go"}`] : []),
      `Life path number ${facts.number}: ${LIFE_PATH_IDEAS[facts.number] ?? "your own steady growth"}`,
    ];

    // The language the visitor chose, if any. Without a choice the reading is in plain English, as before.
    const lang = requestLanguage(req);
    const prompt = `Write very short guidance for reflection for someone interested in: ${focus}.
Use only these ideas:
- ${ideas.join("\n- ")}

Rules: do not name any tithi, nakshatra, yoga, karana, month, weekday, festival or date. Do not say what any of them means. Do not quote scripture. No fear, no certain predictions: say "may" or "can". Very simple everyday ${lang && lang !== "en" ? "language" : "English"} that a child can follow, short sentences.

Respond ONLY with valid JSON (no markdown, no code fences) in EXACTLY this structure:
{
  "guidance": "2 short sentences linking the ideas above to ${focus}",
  "step": "ONE small action to practise this week, one short sentence",
  "thought": "ONE short encouraging sentence"
}`;

    // The free model's pool is shared and is often rate limited for a few seconds: retry twice, waiting longer each time.
    const askModel = async (): Promise<string> => {
      for (let attempt = 0; ; attempt++) {
        try {
          return await callAI(apiKey, prompt + plainAstrologyRule(), tokenBudget(LIFE_PATH_MAX_TOKENS, lang, 8000), OPENROUTER_MODEL, languageRule(lang, PLAIN_ENGLISH_RULE));
        } catch (err: any) {
          if (!(err instanceof ProviderError && err.status === 429) || attempt >= 2) throw err;
          await sleep(LIFE_PATH_RETRY_DELAY_MS * 2 * (attempt + 1));
        }
      }
    };

    // A reply that names a calendar term, another number, or scripture is not shown: the model is asked once more, then it is refused.
    let text: { guidance: string; step: string; thought: string } | null = null;
    let unreadable = false;
    try {
      for (let tries = 0; tries < 2 && !text; tries++) {
        let result: any;
        try {
          result = parseJSON(await askModel());
        } catch (err: any) {
          if (err instanceof ProviderError || err?.name === "TimeoutError" || err?.name === "AbortError") throw err;
          unreadable = true;
          continue;
        }
        // Indian-language text is longer in characters than English for the same idea, so the same limits are stretched by half.
        const stretch = lang && lang !== "en" ? 1.5 : 1;
        const t = {
          guidance: shortText(result?.guidance, Math.round(LIFE_PATH_LIMITS.guidance * stretch)),
          step: shortText(result?.step, Math.round(LIFE_PATH_LIMITS.step * stretch)),
          thought: shortText(result?.thought, Math.round(LIFE_PATH_LIMITS.thought * stretch)),
        };
        const all = Object.values(t).join(" ");
        // The English checks still run (a Latin calendar word is wrong in any language). For another language the same checks
        // are repeated with that language's own calendar words, and the reply must actually be in its script.
        const inChosenLanguage = !lang || lang === "en" || (matchesResponseLanguage(all, lang) && !namesCalendarTermIn(all, lang));
        if (t.guidance && t.step && inChosenLanguage && !namesCalendarTerm(all) && !citesScripture(all) && !contradictsFacts(all, facts.number)) text = t;
        else unreadable = false;
      }
    } catch (err: any) {
      const timedOut = err?.name === "TimeoutError" || err?.name === "AbortError";
      const status = err instanceof ProviderError ? err.status : undefined;
      // Kind and status only: never the provider message (it can echo request details) and never the key.
      console.error(`Life path provider error: model=${OPENROUTER_MODEL} kind=${timedOut ? "timeout" : err?.name} providerStatus=${status ?? "none"}`);
      if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
      if (status === 429) {
        return res.status(503).json({ error: "The reading service is busy right now. Please try again in a minute.", code: "provider_busy" });
      }
      return res
        .status(timedOut ? 504 : 502)
        .json({ error: timedOut ? "The reading service timed out" : "The reading service is unavailable" });
    }
    if (!text) {
      if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
      return res.status(502).json({ error: unreadable ? "The reading service returned an unreadable response" : "The reading service returned an incomplete response" });
    }
    const payload = {
      panchang: { birth: birthBlock, today: todayBlock, birthNeedsPlace: !birthPlace },
      panchangBased: !!birthBlock && birthBlock.facts.length > 0,
      basis: {
        used: [
          { label: "Date of birth", value: dobStr },
          { label: "Area of interest", value: focus },
          ...(tobStr ? [{ label: "Time of birth", value: tobStr }] : []),
          ...(pobStr ? [{ label: "Place of birth", value: pobStr }] : []),
        ],
        notProvided: [...(tobStr ? [] : ["Time of birth"]), ...(pobStr ? [] : ["Place of birth"])],
        calculated: [
          { label: "Day of the week you were born", value: facts.weekday, how: "Calendar arithmetic on your date of birth." },
          { label: "Life path number (numerology)", value: String(facts.number), how: `Add every digit of your birth date: ${facts.working}. Master numbers 11, 22 and 33 are kept.` },
          ...(birthBlock ? [{ label: "Birth Panchang", value: "Calculated", how: "From the real positions of the Sun and Moon at your birthplace (Lahiri sidereal, Amanta months, Vikram Samvat)." }] : []),
        ],
        limits: [
          "No birth chart, ascendant, houses or planet positions were drawn. The Panchang uses only the Sun and Moon.",
          ...(birthPlace ? [] : ["Your birth Panchang needs your birthplace, so it was not calculated. Nothing was assumed in its place."]),
          "Festivals are not calculated here, so none are shown.",
          "The words that explain the calendar are an interpretation written for reflection, not a fact or a prediction.",
        ],
      },
      // `lifePathOverview` keeps its old name because saved readings and the library read it.
      lifePathOverview: text.guidance,
      meaning: meaning || undefined,
      oneGoodStep: text.step,
      thought: text.thought || undefined,
    };
    if (billed && !billed.skip) await settleToolExecution(executionId, payload);
    return res.json(payload);
  } catch (err: any) {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    if (err instanceof ApiError) return res.status(err.statusCode).json({ error: err.message });
    console.error("Life path error:", err?.name);
    return res.status(500).json({ error: "Failed to generate life path reading" });
  }
});

// ── POST /api/inner-voice/tts ─────────────────────────────────────────────────
router.post("/tts", async (req: Request, res: Response) => {
  const userId = req.user!.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    const { text, language } = req.body;
    if (!text?.trim()) return res.status(400).json({ error: "text is required" });

    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "SARVAM_API_KEY not configured" });

    billed = await reserveToolExecution(userId, TOOL_KEYS.TTS_INNER_VOICE, executionId);
    if (billed.alreadySettled) return res.json(billed.execution!.resultPayload);

    const langCode = (language as string)?.startsWith("en") ? "en-IN" : "hi-IN";
    console.log("[Sarvam TTS] Request — model: bulbul:v3, speaker: manan, lang:", langCode, "chars:", text.trim().length);

    const sarvamRes = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify({
        inputs: [text.slice(0, 500)],
        target_language_code: langCode,
        speaker: "manan",
        pace: 0.85,
        speech_sample_rate: 22050,
        model: "bulbul:v3",
        temperature: 0.4,
      }),
    });

    if (!sarvamRes.ok) {
      const errText = await sarvamRes.text();
      console.error("Sarvam TTS error:", sarvamRes.status, errText);
      if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED");
      return res.status(502).json({ error: "Sarvam TTS request failed" });
    }

    const data = await sarvamRes.json() as any;
    const audio = data.audios?.[0];
    if (!audio) {
      if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED");
      return res.status(502).json({ error: "No audio in Sarvam response" });
    }

    const result = { audio };
    if (billed && !billed.skip) await settleToolExecution(executionId, result);
    return res.json(result);
  } catch (err: any) {
    if (billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    if (err instanceof ApiError) return res.status(err.statusCode).json({ error: err.message });
    console.error("TTS proxy error:", err.message);
    return res.status(500).json({ error: "TTS proxy failed" });
  }
});

export default router;
