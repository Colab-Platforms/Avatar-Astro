import { Router, type Request, type Response } from "express";
import { auth } from "../middleware/authMiddleware.js";
import { ttsLanguageCode } from "../utils/responseLanguage.js";
import { feature } from "../utils/usage.js";
import { getExecutionId, reserveToolExecution, settleToolExecution, releaseToolExecution } from "../modules/payment/toolBilling.service.js";
import { TOOL_KEYS } from "../modules/payment/toolKeys.js";
import { ApiError } from "../utils/ApiError.js";

const router = Router();

// TTS proxy — matches the /api/tts path used by VoiceConsultation.tsx
router.post("/api/tts", ...feature("tts"), auth("USER"), async (req: Request, res: Response) => {
  const { text, language } = req.body ?? {};
  if (!String(text ?? "").trim()) {
    return res.status(400).json({ error: "text is required" });
  }
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "SARVAM_API_KEY not configured" });
  }
  // Each of the ten languages has its own verified voice language; anything else is refused rather than read in a Hindi voice.
  const langCode = ttsLanguageCode(language);
  if (!langCode) {
    return res.status(422).json({ error: "Voice is not available for this language", code: "tts_language_unsupported" });
  }
  const userId = req.user!.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;
  try {
    billed = await reserveToolExecution(userId, TOOL_KEYS.TTS_MAIN, executionId);
    if (billed.alreadySettled) return res.json(billed.execution!.resultPayload);

    const sarvamRes = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify({
        inputs: [String(text).slice(0, 500)],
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
      return res.status(502).json({ error: "Sarvam TTS failed" });
    }
    const data = (await sarvamRes.json()) as any;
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
