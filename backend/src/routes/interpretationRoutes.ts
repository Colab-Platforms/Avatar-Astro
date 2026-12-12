import { Router } from 'express';
import {
  interpretBirthChart,
  generateAIDailyHoroscope,
  generateAIWeeklyHoroscope,
  generateAIMonthlyHoroscope
} from '../controllers/interpretationController.js';
import { chartChat } from '../controllers/chartChatController.js';
import { auth } from "../middleware/authMiddleware.js";
import { retiredRoute } from "../utils/retiredRoute.js";

const router = Router();

// POST /api/interpretation/birth-chart - Generate human-readable birth chart interpretation
router.post('/birth-chart', auth('USER'), interpretBirthChart);

// GET /api/interpretation/horoscope/:sign - Generate AI-powered daily horoscope
router.get('/horoscope/weekly/:sign', generateAIWeeklyHoroscope);
router.get('/horoscope/monthly/:sign', generateAIMonthlyHoroscope);
router.get('/horoscope/:sign', generateAIDailyHoroscope);

// ASTRO-CP2 (Issue A): GET /api/interpretation/compatibility removed (AI-invented Sun-sign percentage,
// no live caller). Use the deterministic Ashtakoota at /api/compatibility.

// POST /api/interpretation/chart-chat - retired (no frontend caller; the checked, server-calculated chat is POST /api/birthchart/chat).
// Answers 410 unless LEGACY_AI_ROUTES=true.
router.post('/chart-chat', auth('USER'), retiredRoute, chartChat);

export default router;
