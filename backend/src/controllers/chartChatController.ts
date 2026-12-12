import { OPENROUTER_MODEL } from '../config/aiModels.js';
import { Request, Response } from 'express';
import axios from 'axios';
import { getExecutionId, reserveToolExecution, settleToolExecution, releaseToolExecution } from '../modules/payment/toolBilling.service.js';
import { TOOL_KEYS } from '../modules/payment/toolKeys.js';
import { ApiError } from '../utils/ApiError.js';
import { WrongLanguageError, generateInLanguage, languageRule, requestLanguage, tokenBudget } from '../utils/responseLanguage.js';
import { logError } from '../utils/safeError.js';
import { plainAstrologyRule } from "../utils/plainAstrology.js";
import { buildChartChatContext } from "../services/chartChatContext.js";
import { ValidationError } from "../modules/gemstone/gemstone.service.js";
import { BirthTimeError } from "../modules/gemstone/birth.time.js";

const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';

export const chartChat = async (req: Request, res: Response) => {
  const userId = req.user?.id;
  const executionId = getExecutionId(req);
  let billed: Awaited<ReturnType<typeof reserveToolExecution>> | null = null;

  try {
    const { question, birthData } = req.body;
    const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

    if (!OPENROUTER_API_KEY) {
      return res.status(500).json({
        success: false,
        error: 'OPENROUTER_API_KEY is not configured'
      });
    }

    if (typeof question !== 'string' || !question.trim() || !birthData) {
      return res.status(400).json({
        success: false,
        error: 'Question and birth details are required'
      });
    }

    // The chart is calculated here (Vedic: sidereal, Lahiri) from the birth details; sign names sent by the client are never used.
    let chart;
    try {
      chart = buildChartChatContext(birthData, question.trim().slice(0, 1000));
    } catch (e) {
      if (e instanceof ValidationError || e instanceof BirthTimeError || (e instanceof Error && /coordinates|latitude/i.test(e.message))) {
        return res.status(400).json({ success: false, error: (e as Error).message });
      }
      throw e;
    }

    if (userId) {
      billed = await reserveToolExecution(userId, TOOL_KEYS.INTERP_CHART_CHAT, executionId);
      if (billed.alreadySettled) {
        return res.json({ success: true, data: billed.execution!.resultPayload });
      }
    }

    // The visitor's chosen language, if any; otherwise Hinglish as before.
    const lang = requestLanguage(req);

    const context = `${chart.context}${plainAstrologyRule()}`;

    const responseText = await generateInLanguage(lang, async (retryNote) => {
      const response = await axios.post(
        `${OPENROUTER_BASE_URL}/chat/completions`,
        {
          model: OPENROUTER_MODEL,
          messages: [
            {
              role: 'system',
              content: 'You are a friendly Vedic astrologer who answers questions about a Janma Kundali in simple, personalized language, using only the calculated chart facts you are given.'
            },
            {
              role: 'user',
              content: context + retryNote
            }
          ],
          temperature: 0.7,
          max_tokens: tokenBudget(800, lang)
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
    const data = { response: responseText };

    if (userId && billed && !billed.skip) await settleToolExecution(executionId, data);
    res.json({ success: true, data });
  } catch (error: any) {
    if (userId && billed && !billed.skip) await releaseToolExecution(executionId, "FAILED").catch(() => {});
    if (error instanceof ApiError) return res.status(error.statusCode).json({ success: false, error: error.message });
    if (error instanceof WrongLanguageError) return res.status(502).json({ success: false, error: error.message, code: error.code, language: error.language });
    logError('Chart Chat Error:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to get response'
    });
  }
};
