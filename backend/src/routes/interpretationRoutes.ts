import { Router } from "express";
import { retiredRoute } from "../utils/retiredRoute.js";
import {
  interpretBirthChart,
  generateAIDailyHoroscope,
  generateAIWeeklyHoroscope,
} from "../controllers/interpretationController.js";
import { chartChat } from "../controllers/chartChatController.js";
import { auth } from "../middleware/authMiddleware.js";
const router = Router();

// POST /api/interpretation/birth-chart - Generate human-readable birth chart interpretation
router.post("/birth-chart", auth("USER"), interpretBirthChart);

// GET /api/interpretation/horoscope/:sign - Generate AI-powered daily horoscope
router.get("/horoscope/weekly/:sign", generateAIWeeklyHoroscope);
router.get("/horoscope/:sign", generateAIDailyHoroscope);

// GET /api/interpretation/compatibility - Generate AI-powered compatibility analysis
router.get(
  "/compatibility",
  auth("USER"),
  retiredRoute,
  generateAICompatibility,
);
// ASTRO-CP2 (Issue A): GET /api/interpretation/compatibility removed (AI-invented Sun-sign percentage,
// no live caller). Use the deterministic Ashtakoota at /api/compatibility.

// POST /api/interpretation/chart-chat - Chat about birth chart
router.post("/chart-chat", auth("USER"), retiredRoute, chartChat);

export default router;
