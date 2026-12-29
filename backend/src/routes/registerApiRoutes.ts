import type { Express } from "express";
import { optionalAuth } from "../middleware/authMiddleware.js";
import healthRoutes from "./healthRoutes.js";
import zodiacRoutes from "./zodiacRoutes.js";
import ttsRoutes from "./ttsRoutes.js";
import palmReadingRoutes from "./palmReadingRoutes.js";
import interpretationRoutes from "./interpretationRoutes.js";
import compatibilityRoutes from "./compatibilityRoutes.js";
import birthChartRoutes from "./birthChartRoutes.js";
import nameAnalysisRoutes from "./nameAnalysisRoutes.js";
import innerVoiceRoutes from "./innerVoiceRoutes.js";
import { feature } from "../utils/usage.js";
import { createMeRouter } from "../modules/me/me.route.js";
import { createPublicContentRouter } from "./publicContentRoutes.js";
import darshanRoutes from "../modules/darshan/darshan.public.route.js";
import { createAstrologerRouter } from "../modules/astrologer/astrologer.route.js";
import { createAstrologerPublicRouter } from "../modules/astrologer/public/astrologerPublic.route.js";
import authRoutes from "../modules/auth/auth.route.js";
import adminRoutes from "../modules/admin/admin.route.js";
import { createAstrologyAudioPublicRouter } from "../modules/astrologyAudio/astrologyAudio.route.js";
import publicTempleRoutes from "../modules/puja/puja.public.route.js";
import { createDevotionLibraryPublicRouter } from "../modules/devotionLibrary/devotionLibrary.public.route.js";
import publicChadhawaRoutes from "../modules/chadhawa/chadhawa.public.route.js";
import publicShopRoutes from "../modules/shop/shop.public.route.js";
import gemstoneRoutes from "../modules/gemstone/gemstone.route.js";
import { createKnowledgeRouter } from "../modules/knowledge/knowledge.route.js";
import { createWalletRouter } from "../modules/payment/wallet.route.js";
import { createDashaRouter } from "../modules/dasha/dasha.route.js";
import { createChatRouter } from "../modules/chat/chat.route.js";
import { createAstrologerChatRouter } from "../modules/chat/chat.astrologer.route.js";
import { createBlogPublicRouter } from "../modules/blog/blog.public.route.js";
import { createSubscriptionOffersRouter } from "../modules/subscriptions/offers.public.route.js";
import { createSubscriptionsRouter } from "../modules/subscriptions/subscriptions.route.js";

import { createPromoOfferPublicRouter } from "../modules/promoOffer/promoOffer.public.route.js";

export function registerApiRoutes(app: Express) {
  app.use("/api", healthRoutes);
  app.use("/api/zodiac", ...feature("zodiac"));
  app.use(zodiacRoutes);


  // Auth routes
  app.use("/api/auth", authRoutes);

  // Admin routes (ADMIN / SUPERADMIN only)
  app.use("/api/admin", adminRoutes);

  // Public temple/puja catalogue (read-only, no auth)
  app.use("/api/temples", publicTempleRoutes);

  // Public Chadhawa catalogue (read-only, no auth)
  app.use("/api/chadhawa", publicChadhawaRoutes);

  // Public Shop catalogue (read-only, no auth)
  app.use("/api/shop", publicShopRoutes);

  // Public Spiritual Books + Mantras & Chants library (read-only + download/play tracking, no auth)
  app.use("/api/devotion-library", createDevotionLibraryPublicRouter());

  // Ratna Jyotish (stateless gemstone calculator)
  // Public calculator: optionalAuth only identifies a signed-in caller for usage attribution; it never blocks or grants anything.
  // /kundali is the live Birth Chart feature (see frontend/src/features/kundali/api.ts), so it is gated under the
  // "birth-chart" admin limit before falling through to the gemstone module's own "gemstone" gate below.
  app.use("/api/gemstone-calculator/kundali", ...feature("birth-chart"));
  app.use("/api/gemstone-calculator", ...feature("gemstone"), optionalAuth(), gemstoneRoutes);

  // AI routes
  app.use("/api/interpretation", ...feature("interpretation"), optionalAuth(), interpretationRoutes);
  app.use("/api/compatibility", ...feature("compatibility"), optionalAuth(), compatibilityRoutes);
  app.use("/api/birthchart", ...feature("birth-chart"), optionalAuth(), birthChartRoutes);
  app.use("/api/name-analysis", ...feature("name-analysis"), optionalAuth(), nameAnalysisRoutes);
  app.use("/api/inner-voice", ...feature("inner-voice"), innerVoiceRoutes);

  // Published knowledge base entries (signed-in, read-only).
  app.use("/api/knowledge", createKnowledgeRouter());

  // Signed-in user dashboard data and what the main admin publishes (public, read-only).
  app.use("/api/me", createMeRouter());
  app.use("/api/public", createPublicContentRouter());
  app.use("/api/darshan", darshanRoutes);

  // Active subscription promo banner (public, read-only; drafts, archived and out-of-window offers are never returned).
  app.use("/api/promo-offers", createPromoOfferPublicRouter());

  // Published blog articles (public, read-only; drafts and scheduled posts are never returned).
  app.use("/api/blog", createBlogPublicRouter());

  // Subscription offers that can be bought now (public, read-only).
  app.use("/api/subscription-offers", createSubscriptionOffersRouter());
  // A signed-in customer's own offer purchases.
  app.use("/api/subscriptions", createSubscriptionsRouter());

  // Astrologer onboarding: applicant application/document flow (signed-in USER), and the
  // public published-astrologer directory (read-only, no auth). SUPERADMIN review/approval
  // lives under /api/admin/astrologers (see admin.route.ts) using the existing admin auth.
  app.use("/api/astrologer", createAstrologerRouter());
  app.use("/api/astrologers", createAstrologerPublicRouter());

  // Wallet (mock-gateway recharge) and the real-time astrologer chat REST surface — live
  // message delivery and billing ticks happen over Socket.IO (see realtime/socketServer.ts).
  app.use("/api/wallet", createWalletRouter());
  // Vimshottari Dasha: calculation + the one-time Rs 49 unlock (reuses the Razorpay payment engine in modules/payment).
  app.use("/api/dasha", createDashaRouter());
  app.use("/api/chat", createChatRouter());
  app.use("/api/astrologer/chat", createAstrologerChatRouter());

  // Published astrology About-section audio (public, read-only; never calls ElevenLabs)
  app.use("/api/astrology", createAstrologyAudioPublicRouter());

  app.use(ttsRoutes);
  app.use(palmReadingRoutes);
}
