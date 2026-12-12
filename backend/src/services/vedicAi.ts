/** The one OpenRouter call used by the Vedic daily, weekly and monthly horoscopes. The provider is the only network dependency. */
import axios from "axios";
import { OPENROUTER_MODEL } from "../config/aiModels.js";
import { HoroscopeUnavailableError } from "./horoscopeErrors.js";
import type { CallModel } from "../modules/gochar/vedicReading.js";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export const makeCallModel = (label: string, maxTokens: number): CallModel => async (messages) => {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new HoroscopeUnavailableError("The horoscope provider is not configured");
  try {
    const res = await axios.post(
      OPENROUTER_URL,
      { model: OPENROUTER_MODEL, temperature: 0.3, max_tokens: maxTokens, messages },
      { headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "X-Title": "Astrology App" }, timeout: 45_000 },
    );
    return res.data?.choices?.[0]?.message?.content ?? "";
  } catch (e: any) {
    console.error(`${label} provider error:`, e?.response?.status ?? e?.code ?? e?.message);
    throw new HoroscopeUnavailableError("The horoscope provider could not be reached");
  }
};
