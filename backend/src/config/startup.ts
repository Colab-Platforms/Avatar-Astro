import dotenv from "dotenv";
import { installAiUsageCapture } from "../utils/aiUsageCapture.js";
import { isMockPaymentsMisconfigured } from "../modules/payment/mockPayments.js";
import { defaultRazorpayProvider } from "../modules/payment/payment.provider.js";
import * as Sentry from "@sentry/node";

export function configureStartup() {
  dotenv.config();

  // Error tracking — active only when SENTRY_DSN is configured; a missing DSN changes nothing.
  // The Express error handler is attached in createApp().
  if (process.env.SENTRY_DSN) {
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.NODE_ENV || "development",
      // Error tracking only — no performance tracing. PII defaults to off in @sentry/node.
      tracesSampleRate: 0,
    });
    console.log("✓ Sentry error tracking enabled");
  }

  installAiUsageCapture();

  // Startup configuration report. Names only, never values. In production a missing critical
  // variable ABORTS startup — a deployed API that cannot sign anyone in or reach its database
  // must fail loudly at deploy time, not serve errors to every user.
  const critical = ["DATABASE_URL", "JWT_SECRET"].filter((k) => !process.env[k]);
  if (critical.length) {
    console.error(`✗ MISSING REQUIRED ENV: ${critical.join(", ")} — sign-in and most features will fail`);
    if (process.env.NODE_ENV === "production") {
      console.error("✗ Refusing to start in production without critical configuration.");
      process.exit(1);
    }
  }
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) console.warn("! JWT_SECRET is shorter than 32 characters");
  if ((process.env.OTP_HMAC_SECRET ?? "").trim().length < 32) console.error("✗ OTP_HMAC_SECRET is missing or shorter than 32 characters — e-mail OTPs cannot be issued or verified (registration / unverified login will fail closed)");
  const optional = ["OPENROUTER_API_KEY", "GROQ_API_KEY", "RESEND_API_KEY", "SMTP_FROM_EMAIL", "SUPPORT_EMAIL", "YOUTUBE_API_KEY", "CORS_ORIGIN", "CLAMAV_HOST", "CLAMAV_PORT"].filter((k) => !process.env[k]);
  if (optional.length) console.warn(`! Optional env not set (related features disabled or degraded): ${optional.join(", ")}`);
  // The mock payment gateway stays locked outside development/test regardless of this flag; the warning
  // exists so a flag copied into a deployed environment is noticed and removed.
  if (isMockPaymentsMisconfigured()) console.error("✗ ALLOW_MOCK_PAYMENTS=true is set but NODE_ENV is not development/test — mock payments remain DISABLED. Remove the variable from this environment.");

  // Razorpay payment gateway validation
  const razorpayMissing = ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"].filter((k) => !process.env[k]);
  if (razorpayMissing.length) {
    if (process.env.NODE_ENV === "production") {
      console.warn(`! RAZORPAY CONFIGURATION INCOMPLETE: ${razorpayMissing.join(", ")} not set — real recharges will fail`);
    }
  } else {
    defaultRazorpayProvider.reloadConfig(process.env);
    const keyId = process.env.RAZORPAY_KEY_ID || "";
    if (process.env.NODE_ENV === "production" && keyId.startsWith("rzp_test_")) {
      console.warn("! WARNING: RAZORPAY_KEY_ID is in TEST MODE (rzp_test_*) on a production instance!");
    }
    if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
      console.warn("! RAZORPAY_WEBHOOK_SECRET is missing — payment webhook verification will fail closed");
    }
  }
}
