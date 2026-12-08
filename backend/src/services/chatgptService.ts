import { OPENROUTER_MODEL } from '../config/aiModels.js';
import axios from 'axios';
import { WrongLanguageError, generateInLanguage, languageRule, tokenBudget, type ResponseLanguage } from '../utils/responseLanguage.js';
import { logError } from '../utils/safeError.js';
import { plainAstrologyRule } from "../utils/plainAstrology.js";

interface BirthChartData {
  sign?: string;
  moon?: string;
  rising?: string;
  planets?: Record<string, string>;
  houses?: Record<string, string>;
  aspects?: string[];
  [key: string]: any;
}

interface HumanReadableInterpretation {
  summary: string;
  personality: string;
  strengths: string[];
  challenges: string[];
  compatibility: string;
  careerGuidance: string;
  lifeAdvice: string;
  /** Additive (older clients ignore them): 3-5 short, doable steps, and the astrology terms used, each explained. */
  practicalGuidance?: string[];
  advanced?: { term: string; plain: string; detail: string }[];
}

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

export const generateHumanReadableInterpretation = async (
  birthData: BirthChartData,
  lang?: ResponseLanguage
): Promise<HumanReadableInterpretation> => {
  try {
    const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
    
    if (!OPENROUTER_API_KEY) {
      throw new Error('OPENROUTER_API_KEY is not set in environment variables');
    }

    const prompt = `You are an expert astrologer. Based on the following birth chart data, provide a detailed but easy-to-understand interpretation${lang ? '' : ' in simple Hindi-English mix (Hinglish)'}. Make it relatable and practical.

Birth Chart Data:
${JSON.stringify(birthData, null, 2)}

Please provide the response in this exact JSON format:
{
  "summary": "A 2-3 sentence overview of the person's astrological profile",
  "personality": "A paragraph describing their personality traits in simple language",
  "strengths": ["strength 1", "strength 2", "strength 3", "strength 4"],
  "challenges": ["challenge 1", "challenge 2", "challenge 3"],
  "compatibility": "A paragraph about their romantic and relationship compatibility",
  "careerGuidance": "A paragraph about suitable career paths and professional strengths",
  "lifeAdvice": "A paragraph with practical life advice based on their chart",
  "practicalGuidance": ["3 to 5 short, specific, doable steps for the next few weeks"],
  "advanced": [{"term": "an astrology term you used, e.g. Lagna", "plain": "what it means in one simple sentence", "detail": "which placement in THIS chart it refers to and the traditional reading, 1-2 sentences"}]
}

Rules for the fields: "summary" comes first and says the main point plainly. "strengths" are positive indications and "challenges" are possible difficulties, with no overlap between them. Put every technical term you used into "advanced" (at most 6), and keep the other fields free of jargon.

Use simple, conversational language. Avoid complex astrological jargon. Make it feel personal and helpful.${plainAstrologyRule()}${languageRule(lang, '')}`;

    const content = await generateInLanguage(lang, async (retryNote) => {
      const response = await axios.post(
        `${OPENROUTER_BASE_URL}/chat/completions`,
        {
          model: OPENROUTER_MODEL,
          messages: [
            {
              role: 'system',
              content: 'You are a friendly astrologer who explains birth charts in simple, easy-to-understand language. Always respond with valid JSON.'
            },
            {
              role: 'user',
              content: prompt + retryNote
            }
          ],
          temperature: 0.7,
          max_tokens: tokenBudget(2200, lang)
        },
        {
          headers: {
            'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'http://localhost:8081',
            'X-Title': 'Astrology App'
          }
        }
      );

      return response.data.choices[0].message.content as string;
    });
    
    // Parse JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Could not parse JSON from ChatGPT response');
    }

    const interpretation: HumanReadableInterpretation = JSON.parse(jsonMatch[0]);
    return interpretation;
  } catch (error: any) {
    if (error instanceof WrongLanguageError) throw error;
    logError('OpenRouter Service Error:', error);
    // ASTRO-CP2 (Issue B): NO mock fallback. A provider failure — including HTTP 402 payment-required — must
    // surface as a real error so the caller (interpretationController) releases the wallet reservation and the
    // user is NEVER shown fabricated placeholder text as a genuine birth-chart reading.
    throw new Error(`Failed to generate interpretation: ${error.response?.data?.error?.message || error.message}`);
  }
};

export const generateDailyHoroscope = async (sign: string): Promise<string> => {
  try {
    const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
    
    if (!OPENROUTER_API_KEY) {
      throw new Error('OPENROUTER_API_KEY is not set in environment variables');
    }

    const prompt = `Generate a personalized daily horoscope for ${sign} in simple, encouraging language. Include:
1. Overall energy for the day
2. Love/Relationships
3. Career/Finance
4. Health/Wellness
5. Lucky tip

Keep it positive, practical, and easy to understand. Use Hinglish (Hindi-English mix) for better relatability.`;

    const response = await axios.post(
      `${OPENROUTER_BASE_URL}/chat/completions`,
      {
        model: OPENROUTER_MODEL,
        messages: [
          {
            role: 'system',
            content: 'You are a friendly astrologer providing daily horoscopes in simple, encouraging language.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.8,
        max_tokens: 800
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'http://localhost:8081',
          'X-Title': 'Astrology App'
        }
      }
    );

    return response.data.choices[0].message.content;
  } catch (error: any) {
    logError('OpenRouter Horoscope Error:', error);
    throw new Error(`Failed to generate horoscope: ${error.response?.data?.error?.message || error.message}`);
  }
};

// ASTRO-CP2 (Issue A): generateCompatibilityAnalysis was removed. It asked the model to invent an
// "overall compatibility percentage" from two Sun signs — an AI-fabricated score with no deterministic
// basis. The live Love Compatibility feature uses the deterministic 36-point Ashtakoota at /api/compatibility
// (modules/gemstone/ashtakoota.ts); nothing depends on this removed AI path.
