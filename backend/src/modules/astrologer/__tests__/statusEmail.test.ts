import { test } from "node:test";
import assert from "node:assert/strict";

process.env.DOTENV_CONFIG_PATH = "__status_email_test_no_such_env_file__";
process.env.FRONTEND_URL = "https://app.example";
delete process.env.RESEND_API_KEY;
const { renderAstrologerStatusEmail, renderAstrologerAdminAlertEmail } = await import("../../../utils/mailer.js");
const { escapeHtml } = await import("../../../utils/inquiry.js");
/** Body copy is HTML-escaped (apostrophes become &#39;), so compare against the escaped text. */
const has = (html: string, text: string) => html.includes(escapeHtml(text));

test("APPROVED tells the astrologer to add payout details, with a button to the payout page", () => {
  const { subject, html } = renderAstrologerStatusEmail("APPROVED");
  assert.match(subject, /approved/i);
  assert.ok(has(html, "Next step: add your bank details so we can verify them. Your profile can be published once they're verified."));
  assert.ok(html.includes('href="https://app.example/astrologer-dashboard/payout"'));
  assert.ok(html.includes("Add payout details"));
});

test("PAYOUT_VERIFIED says they can publish and links to the workspace", () => {
  const { subject, html } = renderAstrologerStatusEmail("PAYOUT_VERIFIED");
  assert.match(subject, /payout details are verified/);
  assert.ok(has(html, "You can now publish your astrologer profile whenever you're ready."));
  assert.ok(html.includes('href="https://app.example/astrologer-dashboard"'));
});

test("PAYOUT_REJECTED shows the reason, escaped, and links to the payout page", () => {
  const { subject, html } = renderAstrologerStatusEmail("PAYOUT_REJECTED", "Name <b>does not</b> match PAN");
  assert.match(subject, /Action needed/);
  assert.ok(html.includes("Name &lt;b&gt;does not&lt;/b&gt; match PAN"));
  assert.ok(!html.includes("<b>does not</b>"));
  assert.ok(html.includes("Update payout details"));
  assert.ok(html.includes('href="https://app.example/astrologer-dashboard/payout"'));
});

test("PAYOUT_REJECTED without a reason falls back to generic copy", () => {
  assert.ok(has(renderAstrologerStatusEmail("PAYOUT_REJECTED").html, "We couldn't verify your bank details. Please check them and submit again."));
});

test("REINSTATED mentions payout verification only when payout is not verified", () => {
  assert.ok(renderAstrologerStatusEmail("REINSTATED", null, { payoutVerified: false }).html.includes("once your payout details are verified"));
  assert.ok(!renderAstrologerStatusEmail("REINSTATED", null, { payoutVerified: true }).html.includes("payout details"));
});

test("statuses without a button render none", () => {
  assert.ok(!renderAstrologerStatusEmail("UNDER_REVIEW").html.includes("<a href"));
});

test("admin alert escapes astrologer-controlled text such as the display name", () => {
  const html = renderAstrologerAdminAlertEmail(
    "Payout details awaiting review",
    `<a href="https://evil.example">Click</a> has submitted payout details for manual verification.`,
    "https://app.example/admin/astrologers/payouts/p1",
  );
  assert.ok(!html.includes('<a href="https://evil.example">'));
  assert.ok(has(html, `<a href="https://evil.example">Click</a>`));
  assert.ok(html.includes('href="https://app.example/admin/astrologers/payouts/p1"'));
});

test("link base falls back to the Vite dev port locally and the public site in production", async () => {
  const { getFrontendUrl } = await import("../../../utils/mailer.js");
  const prevUrl = process.env.FRONTEND_URL;
  const prevEnv = process.env.NODE_ENV;
  try {
    delete process.env.FRONTEND_URL;
    process.env.NODE_ENV = "development";
    assert.equal(getFrontendUrl(), "http://localhost:8081");
    process.env.NODE_ENV = "production";
    assert.equal(getFrontendUrl(), "https://www.mybhagya.in");
    process.env.FRONTEND_URL = "https://app.example/";
    assert.equal(getFrontendUrl(), "https://app.example");
  } finally {
    if (prevUrl === undefined) delete process.env.FRONTEND_URL; else process.env.FRONTEND_URL = prevUrl;
    if (prevEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = prevEnv;
  }
});

test("status email includes a plain-text alternative with the link", () => {
  const { text } = renderAstrologerStatusEmail("APPROVED");
  assert.ok(text.includes("https://app.example/astrologer-dashboard/payout"));
});
