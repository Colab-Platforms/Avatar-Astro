import "dotenv/config";
import { Resend } from "resend";
import { escapeHtml } from "./inquiry.js";

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM_EMAIL = process.env.SMTP_FROM_EMAIL;
const APP_NAME = process.env.APP_NAME || "Bhagya";
// Email clients can't resolve relative paths, so the logo needs an absolute URL.
// Same SITE_URL convention as the JSON-LD logo in blog.public.route.ts.
const SITE_URL = (process.env.SITE_URL || "https://www.mybhagya.in").replace(/\/+$/, "");
const LOGO_URL = `${SITE_URL}/bhagya-logo.png`;

if (!RESEND_API_KEY || !FROM_EMAIL) {
  console.warn(
    "[mailer] RESEND_API_KEY/SMTP_FROM_EMAIL not set — email sending is disabled.",
  );
}

// Exported so other modules (e.g. counselling notifications) can reuse the
// same Resend client/sender identity instead of creating their own.
const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;
export { resend, FROM_EMAIL, APP_NAME };

function requireMailerConfig(): { client: Resend; fromEmail: string } {
  if (!resend || !FROM_EMAIL) {
    throw new Error(
      "Email sending is disabled: RESEND_API_KEY and SMTP_FROM_EMAIL must be set in backend environment variables.",
    );
  }
  return { client: resend, fromEmail: FROM_EMAIL };
}

//send OTP email via Resend
export const sendOtpEmail = async (
  email: string,
  otp: string,
  type: "REGISTER" | "LOGIN",
) => {
  const subject =
    type === "REGISTER"
      ? `Verify your ${APP_NAME} account`
      : `Your ${APP_NAME} login OTP`;

  const heading = type === "REGISTER" ? "Verify Your Email" : "Login OTP";
  const body =
    type === "REGISTER"
      ? "Use the OTP below to verify your email and complete registration."
      : "Use the OTP below to complete your login.";

  console.log(`[Resend] Sending OTP email (${type}) to: ${email}`);
  const { client, fromEmail } = requireMailerConfig();
  try {
    const { data, error } = await client.emails.send({
      from: `${APP_NAME} <${fromEmail}>`,
      to: email,
      subject,
      html: `
            <div style="font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #f8fafc; padding: 40px 20px;">
            <div style="background-color: #ffffff; border-radius: 24px; padding: 40px; box-shadow: 0 4px 24px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
        <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #0f172a; font-size: 28px; font-weight: 800; margin: 0; letter-spacing: -0.5px;">${APP_NAME}</h1>
        </div>
        
        <h2 style="color: #0f172a; font-size: 22px; font-weight: 700; margin-top: 0; margin-bottom: 12px; line-height: 1.3;">${heading}</h2>
        <p style="color: #64748b; font-size: 15px; line-height: 1.7; margin-top: 0; margin-bottom: 28px;">${body}</p>
        
        <div style="background-color: #f1f5f9; border-radius: 16px; padding: 24px; text-align: center; margin-bottom: 24px;">
            <span style="font-size: 36px; font-weight: 800; letter-spacing: 6px; color: #4f46e5; font-family: 'Courier New', Courier, monospace; display: inline-block; padding-left: 6px;">${otp}</span>
        </div>
        
        <p style="color: #94a3b8; font-size: 13px; text-align: center; margin-top: 0; margin-bottom: 24px; line-height: 1.5;">
            This OTP expires in <strong style="color: #64748b; font-weight: 600;">10 minutes</strong>. Do not share it with anyone.
        </p>
        
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
        
        <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0; line-height: 1.5;">
            If you did not request this, you can safely ignore this email.
        </p>
         </div>
        </div>
            `,
    });

    if (error) {
      console.error(
        `[Resend Error] Failed to send OTP email to ${email}:`,
        error,
      );
      throw error;
    }

    console.log(`[Resend Success] OTP email sent! ID: ${data?.id}`);
    return data;
  } catch (error: any) {
    console.error(`[Resend] Error sending OTP email to ${email}:`, error);
    throw error;
  }
};

/**
 * Send Password Reset Email via Resend
 */
export const sendPasswordResetEmail = async (email: string, token: string) => {
  const resetUrl = `${process.env.FRONTEND_URL || "http://localhost:3000"}/reset-password?token=${token}`;
  console.log(`[Resend] Sending password reset email to: ${email}`);
  const { client, fromEmail } = requireMailerConfig();
  try {
    const { data, error } = await client.emails.send({
      from: `${APP_NAME} <${fromEmail}>`,
      to: email,
      subject: `Reset your ${APP_NAME} password`,
      html: `
            <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc; padding: 40px 20px;">
                <div style="background: white; border-radius: 24px; padding: 40px; box-shadow: 0 4px 24px rgba(0,0,0,0.06);">
                    <div style="text-align: center; margin-bottom: 32px;">
                        <h1 style="color: #0f172a; font-size: 28px; font-weight: 800; margin: 16px 0 4px;">${APP_NAME}</h1>
                    </div>
                    <h2 style="color: #0f172a; font-size: 22px; font-weight: 700; margin-bottom: 12px;">Reset Your Password</h2>
                    <p style="color: #64748b; font-size: 15px; line-height: 1.7; margin-bottom: 28px;">
                        You requested a password reset. Click the button below to set a new password. This link expires in <strong>1 hour</strong>.
                    </p>
                    <a href="${resetUrl}" style="display: block; text-align: center; background: linear-gradient(135deg, #4f46e5, #6366f1); color: white; text-decoration: none; padding: 16px 32px; border-radius: 14px; font-weight: 700; font-size: 16px; margin-bottom: 24px;">
                        Reset Password →
                    </a>
                    <p style="color: #94a3b8; font-size: 12px; text-align: center;">
                        Or copy this link: <a href="${resetUrl}" style="color: #6366f1;">${resetUrl}</a>
                    </p>
                    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 28px 0;" />
                    <p style="color: #94a3b8; font-size: 12px; text-align: center;">If you didn't request this, you can safely ignore this email.</p>
                </div>
            </div>
            `,
    });

    if (error) {
      console.error(
        `[Resend Error] Error sending reset email to ${email}:`,
        error,
      );
      throw error;
    }

    console.log(`[Resend Success] Reset email sent! ID: ${data?.id}`);
    return data;
  } catch (error: any) {
    if (
      error?.name === "validation_error" ||
      error?.message?.includes("verify a domain")
    ) {
      const validationMessage = `Resend blocked email delivery. Verify SMTP_FROM_EMAIL (${FROM_EMAIL}) on Resend or use a verified domain.`;
      console.error(`[Resend Validation Error] ${validationMessage}`, error);
      throw new Error(validationMessage);
    }

    console.error(`Error sending reset email to ${email}:`, error);
    throw error;
  }
};

/**
 * Astrologer onboarding status emails (Part 13 of the brief). Fire-and-forget by
 * design: a notification failing must never block or roll back the actual status
 * change it's reporting on — callers do `void sendAstrologerStatusEmail(...)`, never
 * await it inside a transaction. Reuses this file's existing Resend client/sender
 * identity rather than creating a new one.
 */
export type AstrologerNotificationStatus =
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "MORE_INFORMATION_REQUIRED"
  | "INTERVIEW_PENDING"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED"
  | "REINSTATED"
  | "PAYOUT_VERIFIED"
  | "PAYOUT_REJECTED";

export interface AstrologerStatusEmailOptions {
  /** Only changes the REINSTATED copy: false adds that publishing waits for payout verification. */
  payoutVerified?: boolean;
}

/** `body` returns plain text; the renderer escapes it. `cta.path` is appended to FRONTEND_URL. */
const ASTROLOGER_STATUS_COPY: Record<
  AstrologerNotificationStatus,
  { subject: string; heading: string; body: (reason?: string | null, opts?: AstrologerStatusEmailOptions) => string; cta?: { label: string; path: string } }
> = {
  SUBMITTED: {
    subject: `Your ${APP_NAME} astrologer application was received`,
    heading: "Application received",
    body: () => "Thanks for applying to become an astrologer on Bhagya. Our team manually reviews every application and document — we'll email you as soon as there's an update.",
  },
  UNDER_REVIEW: {
    subject: `Your ${APP_NAME} astrologer application is under review`,
    heading: "Application under review",
    body: () => "Your application has moved into review. No action is needed from you right now.",
  },
  MORE_INFORMATION_REQUIRED: {
    subject: `Action needed on your ${APP_NAME} astrologer application`,
    heading: "More information needed",
    body: (reason) => reason || "Please sign in and check your application for details on what's needed.",
  },
  INTERVIEW_PENDING: {
    subject: `Interview step for your ${APP_NAME} astrologer application`,
    heading: "Interview pending",
    body: () => "Your application requires a short interview before a final decision. Our team will reach out to schedule it.",
  },
  APPROVED: {
    subject: `You're approved as a ${APP_NAME} astrologer!`,
    heading: "Application approved",
    body: () => "Congratulations — your astrologer application has been approved. Next step: add your bank details so we can verify them. Your profile can be published once they're verified.",
    cta: { label: "Add payout details", path: "/astrologer-dashboard/payout" },
  },
  REJECTED: {
    subject: `Update on your ${APP_NAME} astrologer application`,
    heading: "Application not approved",
    body: (reason) => reason || "After careful review, we're unable to approve your application at this time.",
  },
  SUSPENDED: {
    subject: `Your ${APP_NAME} astrologer access has been suspended`,
    heading: "Account suspended",
    body: (reason) => reason || "Your astrologer access has been suspended. Contact support for more information.",
  },
  REINSTATED: {
    subject: `Your ${APP_NAME} astrologer access has been reinstated`,
    heading: "Access reinstated",
    body: (_reason, opts) =>
      opts?.payoutVerified === false
        ? "Your astrologer access has been reinstated. You can publish your profile again once your payout details are verified."
        : "Your astrologer access has been reinstated and you can publish your profile again whenever you're ready.",
  },
  PAYOUT_VERIFIED: {
    subject: `Your ${APP_NAME} payout details are verified`,
    heading: "Payout details verified",
    body: () => "Your bank details have been verified. You can now publish your astrologer profile whenever you're ready.",
    cta: { label: "Go to your workspace", path: "/astrologer-dashboard" },
  },
  PAYOUT_REJECTED: {
    subject: `Action needed: your ${APP_NAME} payout details`,
    heading: "Payout details need changes",
    body: (reason) => reason || "We couldn't verify your bank details. Please check them and submit again.",
    cta: { label: "Update payout details", path: "/astrologer-dashboard/payout" },
  },
};

/**
 * SUPERADMIN-facing operational alerts (Part 13: "notify SUPERADMIN when a new
 * application is submitted" / "requested documents are resubmitted"). Reuses the
 * same SUPPORT_EMAIL team inbox the contact form already delivers to
 * (routes/inquiryRoutes.ts) rather than inventing a second admin-notification
 * channel. Silently no-ops if SUPPORT_EMAIL isn't configured — this is an
 * operational nice-to-have, never something that should block the request that
 * triggered it.
 */
/** Pure template for admin alerts. Heading and message are HTML-escaped: they carry
 * astrologer-controlled text (display names, file names). */
export function renderAstrologerAdminAlertEmail(heading: string, message: string, reviewUrl: string): string {
  return `
            <div style="font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #f8fafc; padding: 40px 20px;">
            <div style="background-color: #ffffff; border-radius: 24px; padding: 40px; box-shadow: 0 4px 24px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
        <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #0f172a; font-size: 28px; font-weight: 800; margin: 0; letter-spacing: -0.5px;">${APP_NAME} Admin</h1>
        </div>

        <h2 style="color: #0f172a; font-size: 22px; font-weight: 700; margin-top: 0; margin-bottom: 12px; line-height: 1.3;">${escapeHtml(heading)}</h2>
        <p style="color: #64748b; font-size: 15px; line-height: 1.7; margin-top: 0; margin-bottom: 28px;">${escapeHtml(message)}</p>

        <a href="${reviewUrl}" style="display: block; text-align: center; background: linear-gradient(135deg, #4f46e5, #6366f1); color: white; text-decoration: none; padding: 16px 32px; border-radius: 14px; font-weight: 700; font-size: 16px; margin-bottom: 24px;">
            Open in admin panel →
        </a>

        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />

        <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0; line-height: 1.5;">
            Or copy this link: <a href="${reviewUrl}" style="color: #6366f1;">${reviewUrl}</a>
        </p>
         </div>
        </div>
            `;
}

export async function sendAstrologerAdminAlertEmail(subject: string, heading: string, message: string, applicationId: string, path?: string): Promise<void> {
  const to = process.env.SUPPORT_EMAIL;
  if (!resend || !FROM_EMAIL || !to) {
    console.warn(`[mailer] Skipping astrologer admin alert ("${subject}") — SUPPORT_EMAIL or mailer not configured.`);
    return;
  }
  const reviewUrl = `${process.env.FRONTEND_URL || "http://localhost:3000"}${path ?? `/admin/astrologers/applications/${applicationId}`}`;
  try {
    const { data, error } = await resend.emails.send({
      from: `${APP_NAME} <${FROM_EMAIL}>`,
      to,
      subject,
      html: renderAstrologerAdminAlertEmail(heading, message, reviewUrl),
    });
    if (error) {
      console.error(`[Resend Error] Failed to send astrologer admin alert to ${to}:`, error);
      return;
    }
    console.log(`[Resend Success] Astrologer admin alert sent! ID: ${data?.id}`);
  } catch (err) {
    console.error(`[mailer] Error sending astrologer admin alert to ${to}:`, err);
  }
}

/**
 * Pure template for the "thanks for contacting us" auto-reply sent to a contact-form
 * submitter. Kept separate from Resend-calling code so the inquiry route can build the
 * content and send it through its own injectable mail seam (see inquiryRoutes.ts).
 */
export function renderContactThankYouEmail(name: string): { subject: string; html: string; text: string } {
  const safeName = escapeHtml(name.trim() || "there");
  const subject = `We've received your message — ${APP_NAME}`;
  const html = `
        <div style="font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #f8fafc; padding: 40px 20px;">
        <div style="background-color: #ffffff; border-radius: 24px; padding: 40px; box-shadow: 0 4px 24px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
    <div style="text-align: center; margin-bottom: 32px;">
        <img src="${LOGO_URL}" alt="${APP_NAME}" style="height: 36px; width: auto;" />
    </div>

    <h2 style="color: #0f172a; font-size: 22px; font-weight: 700; margin-top: 0; margin-bottom: 12px; line-height: 1.3;">Thanks for reaching out, ${safeName}!</h2>
    <p style="color: #64748b; font-size: 15px; line-height: 1.7; margin-top: 0; margin-bottom: 28px;">
        We've received your message and our team will get back to you shortly. If your query is urgent, you can reply directly to this email.
    </p>

    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />

    <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0; line-height: 1.5;">
        This is an automatic confirmation that your message was received — no action is needed from you right now.
    </p>
     </div>
    </div>
        `;
  const text = `Thanks for reaching out, ${name.trim() || "there"}!\n\nWe've received your message and our team will get back to you shortly. If your query is urgent, you can reply directly to this email.`;
  return { subject, html, text };
}

/** Pure template for astrologer status emails (no sending). Reasons and all body text are HTML-escaped. */
export function renderAstrologerStatusEmail(
  status: AstrologerNotificationStatus,
  reason?: string | null,
  opts?: AstrologerStatusEmailOptions,
): { subject: string; html: string } {
  const copy = ASTROLOGER_STATUS_COPY[status];
  const frontend = (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");
  const button = copy.cta
    ? `
        <a href="${frontend}${copy.cta.path}" style="display: block; text-align: center; background: linear-gradient(135deg, #4f46e5, #6366f1); color: white; text-decoration: none; padding: 16px 32px; border-radius: 14px; font-weight: 700; font-size: 16px; margin-bottom: 24px;">
            ${escapeHtml(copy.cta.label)} →
        </a>`
    : "";
  const html = `
            <div style="font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background-color: #f8fafc; padding: 40px 20px;">
            <div style="background-color: #ffffff; border-radius: 24px; padding: 40px; box-shadow: 0 4px 24px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
        <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #0f172a; font-size: 28px; font-weight: 800; margin: 0; letter-spacing: -0.5px;">${APP_NAME}</h1>
        </div>

        <h2 style="color: #0f172a; font-size: 22px; font-weight: 700; margin-top: 0; margin-bottom: 12px; line-height: 1.3;">${escapeHtml(copy.heading)}</h2>
        <p style="color: #64748b; font-size: 15px; line-height: 1.7; margin-top: 0; margin-bottom: 24px;">${escapeHtml(copy.body(reason, opts))}</p>
${button}
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />

        <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0; line-height: 1.5;">
            Sign in to your ${APP_NAME} account to see the full details of your astrologer application.
        </p>
         </div>
        </div>
            `;
  return { subject: copy.subject, html };
}

export async function sendAstrologerStatusEmail(email: string, status: AstrologerNotificationStatus, reason?: string | null, opts?: AstrologerStatusEmailOptions): Promise<void> {
  if (!resend || !FROM_EMAIL) {
    console.warn(`[mailer] Skipping astrologer ${status} email to ${email} — mailer not configured.`);
    return;
  }
  const { subject, html } = renderAstrologerStatusEmail(status, reason, opts);
  try {
    const { data, error } = await resend.emails.send({
      from: `${APP_NAME} <${FROM_EMAIL}>`,
      to: email,
      subject,
      html,
    });

    if (error) {
      console.error(`[Resend Error] Failed to send astrologer ${status} email to ${email}:`, error);
      return;
    }
    console.log(`[Resend Success] Astrologer ${status} email sent! ID: ${data?.id}`);
  } catch (err) {
    console.error(`[mailer] Error sending astrologer ${status} email to ${email}:`, err);
  }
}
