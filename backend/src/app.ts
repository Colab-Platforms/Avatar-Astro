import inquiryRoutes from "./routes/inquiryRoutes.js";
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import aiProxyRoutes from "./routes/aiProxyRoutes.js";
import tarotRoutes from "./routes/tarotRoutes.js";
import { captureReadings } from "./modules/library/readingCapture.js";
import { feature } from "./utils/usage.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { razorpayWebhookHandler } from "./modules/payment/payment.webhook.js";
import { isOriginAllowed } from "./utils/corsOrigins.js";
import * as Sentry from "@sentry/node";
import { registerApiRoutes } from "./routes/registerApiRoutes.js";

export function createApp() {
  const app = express();

  // Render (and most hosts) terminate TLS at one proxy hop. Without this, req.ip is the proxy for every visitor,
  // so the per-IP rate limits would be shared by all users at once.
  app.set("trust proxy", 1);

  // Security headers. This is a JSON API consumed by a separate frontend origin — CSP and the
  // cross-origin embedding policies are meaningless here and would only break the Socket.IO
  // polling fallback, so they're disabled; everything else (nosniff, frame denial, HSTS behind
  // the TLS proxy, referrer policy, etc.) applies.
  app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false, crossOriginResourcePolicy: false }));

  // Middleware — origin allow-list lives in utils/corsOrigins.ts (shared with Socket.IO's CORS config).
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) return callback(null, true);
        console.warn(`✗ CORS rejected origin: ${origin}`);
        callback(Object.assign(new Error("Not allowed by CORS"), { statusCode: 403 }));
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      // Lets the browser read the dated filename of admin CSV exports.
      exposedHeaders: ["Content-Disposition", "X-Reading-Id", "X-Reading-Saved", "X-Conversation-Id"],
      credentials: true,
    }),
  );
  // Saves the original result of each successful AI generation to the signed-in user library (see modules/library).
  app.use("/api", captureReadings());
  // Mounted before the global body parser: it applies its own 250kb limit.
  app.use("/api/ai", ...feature("ai-chat"), aiProxyRoutes);
  app.use("/api/tarot", ...feature("tarot"), tarotRoutes);

  // Razorpay webhook: raw bytes must be parsed for HMAC-SHA256 signature verification BEFORE express.json()
  app.post(
    "/api/payments/razorpay/webhook",
    express.raw({ type: "*/*", limit: "100kb" }),
    razorpayWebhookHandler,
  );

  // Apply the inquiry limiter and smaller JSON limit before global parsing.
  app.use("/api", inquiryRoutes);

  // 200kb covers every JSON body this API legitimately receives (the largest are astrology form
  // payloads of a few kb; file uploads go through multer as multipart and are unaffected). The old
  // global 20mb limit was a request-flooding surface. Routes needing more set their own parser
  // BEFORE this line, like /api/ai's 250kb above.
  // Whole books are larger than any other request; this route is admin only.
  app.use("/api/admin/knowledge/books", express.json({ limit: "8mb" }));
  app.use(express.json({ limit: "200kb" }));
  app.use(express.urlencoded({ extended: true, limit: "200kb" }));

  registerApiRoutes(app);

  // Reports unexpected (5xx) errors to Sentry when configured, then passes through to ours below.
  if (process.env.SENTRY_DSN) app.use(Sentry.expressErrorHandler());

  // Error handling middleware (must be last).
  // ApiError (thrown by the auth module / auth middleware) carries `statusCode`
  // and is answered in the { status, data, message } shape the auth controllers
  // use, so clients see one consistent envelope across the whole auth flow.
  // Everything else keeps the original { success, error } shape.
  app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (typeof err?.statusCode === "number") {
      return errorHandler(err, req, res, next);
    }
    console.error(err);
    res
      .status(err.status || 500)
      .json({ success: false, error: err.message || "Internal Server Error" });
  });

  return app;
}
