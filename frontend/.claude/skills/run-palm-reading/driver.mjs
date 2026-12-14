// Palm-reading workflow driver — launches the real Vite dev server and drives the full flow in Chromium:
//   upload a real palm photo → in-browser MediaPipe quality + landmark detection → facing confirmation →
//   automatic line detection → the "detected" review screen → Generate → the rendered standard report.
//
// The BACKEND is NOT required. Every call to the API origin (localhost:5000) is intercepted: generic calls
// return a success envelope (so the injected session is never cleared by a 401), and the standard-report POST
// returns a canned deterministic report. This lets the whole UI — detection, line promotion, report render —
// run without Docker/Postgres/auth infra. Real MediaPipe + real auto-detection still run in the browser.
//
// Usage (from the frontend/ directory):
//   node .claude/skills/run-palm-reading/driver.mjs
//   SHOTS_DIR=/some/dir IMAGE=left-hand.jpg node .claude/skills/run-palm-reading/driver.mjs
//
// Prereqs: `npx playwright install chromium` once, and the git-ignored test photos in
// docs/research/astrology-engine/palmistry/test-images/ (right-hand.jpg, left-hand.jpg, back-side.jpg).
import { chromium } from "@playwright/test";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SKILL_DIR = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(SKILL_DIR, "../../.."); // .claude/skills/run-palm-reading → frontend/
const IMAGES = path.resolve(FRONTEND, "../docs/research/astrology-engine/palmistry/test-images");
const SHOTS = process.env.SHOTS_DIR || path.join(SKILL_DIR, "shots");
const IMAGE = process.env.IMAGE || "right-hand.jpg";
fs.mkdirSync(SHOTS, { recursive: true });

if (!fs.existsSync(path.join(IMAGES, IMAGE))) {
  console.error(`MISSING test image: ${path.join(IMAGES, IMAGE)}\nThe photos are git-ignored; see SKILL.md.`);
  process.exit(2);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise((res) => { const s = createServer().listen(0, () => { const p = s.address().port; s.close(() => res(p)); }); });
const b64 = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(IMAGES, f)).toString("base64");

const port = await freePort();
const vite = spawn("npm", ["run", "dev", "--", "--port", String(port), "--strictPort"], {
  cwd: FRONTEND, shell: true, env: { ...process.env, VITE_PALMISTRY_LOCAL_PREVIEW: "1" }, stdio: ["ignore", "pipe", "pipe"],
});
let log = ""; vite.stdout.on("data", (d) => (log += d)); vite.stderr.on("data", (d) => (log += d));
const until = async (fn, ms, label) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await fn()) return; } catch {} await sleep(800); } throw new Error("timeout: " + label + "\n" + log.slice(-2000)); };

const kill = () => { if (vite.pid) { if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(vite.pid), "/T", "/F"], { shell: true }); else try { process.kill(-vite.pid); } catch {} } };

try {
  await until(async () => (await fetch(`http://localhost:${port}/`)).ok, 60000, "vite up");
  console.log("vite up on", port);

  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on("console", (m) => { if (m.type() === "error") console.log("PAGE ERR:", m.text()); });

  // inject a signed-in session (zustand persist shape; store name "auth")
  const session = { state: { user: { id: "e2e", email: "palm@demo.example", firstName: "Palm" }, accessToken: "tok", refreshToken: "tok", isAuthenticated: true }, version: 0 };
  await page.addInitScript((s) => localStorage.setItem("auth", s), JSON.stringify(session));

  // Keep the injected session alive without a backend: answer every API-origin call with a success envelope so
  // nothing triggers the 401 → clear-session path. The report route (added later) wins for its URL.
  let posted = null;
  await page.route("http://localhost:5000/**", async (route) => {
    const url = route.request().url();
    if (url.includes("/auth/refresh")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: { accessToken: "tok", refreshToken: "tok" } }) });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: {} }) });
  });

  await page.goto(`http://localhost:${port}/palm-reading`, { waitUntil: "domcontentloaded" });
  await page.locator('input[type="file"]').waitFor({ state: "attached", timeout: 15000 });
  console.log("workflow rendered");

  // install the padded palm image through the real onChange path (padding avoids the "cropped hand" rejection)
  await page.evaluate(async (dataUrl) => {
    const input = document.querySelector('input[type="file"]');
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = dataUrl; });
    const s = 1100 / Math.max(img.width, img.height);
    const dw = Math.round(img.width * s), dh = Math.round(img.height * s);
    const mW = Math.round(dw * 0.22), mH = Math.round(dh * 0.22);
    const c = document.createElement("canvas"); c.width = dw + mW * 2; c.height = dh + mH * 2;
    const ctx = c.getContext("2d"); ctx.fillStyle = "#f4efe9"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, mW, mH, dw, dh);
    const blob = await new Promise((r) => c.toBlob((b) => r(b), "image/jpeg", 0.9));
    const dt = new DataTransfer(); dt.items.add(new File([blob], "palm.jpg", { type: "image/jpeg" }));
    input.files = dt.files; input.dispatchEvent(new Event("change", { bubbles: true }));
  }, b64(IMAGE));

  await page.getByTestId("palm-preview").waitFor({ timeout: 10000 });
  await page.getByTestId("palm-check").click();
  console.log("checking photo (real MediaPipe)...");
  await page.getByTestId("palm-review").or(page.getByTestId("palm-retake")).waitFor({ timeout: 120000 });
  if (await page.getByTestId("palm-retake").isVisible()) {
    const msg = await page.getByTestId("palm-retake").locator('[role="alert"]').innerText();
    await page.screenshot({ path: path.join(SHOTS, "A-retake.png"), fullPage: true });
    throw new Error("photo rejected at quality gate: " + msg);
  }
  console.log("reached review");

  // Confirm facing. The app validates the declared hand/mirror against MediaPipe's handedness estimate and
  // rejects a mismatch, so we try (hand, mirror) combos until one lands on the detected screen. A mismatch is
  // synchronous (instant review error); a valid combo runs async detection (detecting → detected).
  const review = page.getByTestId("palm-review");
  const handSel = review.locator("select").nth(1);   // 0 = facing, 1 = hand in photo, 2 = dominance
  const domSel = review.locator("select").nth(2);
  const mirror = review.locator('input[type="checkbox"]');
  await review.locator("select").nth(0).selectOption("palm");
  await handSel.waitFor({ timeout: 10000 });
  const combos = [["Right", false], ["Right", true], ["Left", false], ["Left", true]];
  let reached = false;
  for (const [h, m] of combos) {
    try {
      await review.locator("select").nth(0).selectOption("palm", { timeout: 5000 });
      await handSel.selectOption(h, { timeout: 5000 });
      await domSel.selectOption(h, { timeout: 5000 });
      if ((await mirror.isChecked()) !== m) await mirror.click({ timeout: 5000 });
      await page.getByTestId("palm-confirm-photo").click({ timeout: 5000 });
    } catch (e) { console.log(`combo ${h}/${m} setup skipped: ${String(e).split("\n")[0]}`); continue; }
    await sleep(1500);
    if (await review.locator('[role="alert"]').isVisible().catch(() => false)) { console.log(`combo ${h}/${m}: facing mismatch, trying next`); continue; }
    if (await page.getByTestId("palm-detected").isVisible({ timeout: 20000 }).catch(() => false)) { reached = true; break; }
  }
  if (!reached) throw new Error("could not reach detected screen (no combo matched the CV handedness estimate)");
  console.log("reached DETECTED screen");
  await page.screenshot({ path: path.join(SHOTS, "B-detected.png"), fullPage: true });
  console.log("DETECTED SCREEN TEXT:\n" + (await page.getByTestId("palm-detected").innerText()));

  const gen = page.getByTestId("palm-detected-generate");
  if (!(await gen.isVisible().catch(() => false))) {
    console.log("No Generate button — auto-detection found no DETECTED lines; detected screen shows empty/uncertain only.");
  } else {
    // Capture the real promoted observation the frontend POSTs, and return a deterministic mocked report that
    // echoes the real observed-line statuses so the report's line list reflects the actual observation.
    await page.route("**/palm-reading/standard-report", async (route) => {
      try { posted = JSON.parse(route.request().postData() || "{}").observation; } catch {}
      const lines = posted?.lines || {};
      const observedLines = {}; for (const k of ["heart", "head", "life", "fate"]) observedLines[k] = lines[k]?.status || "NOT_OBSERVED";
      const body = { success: true, warnings: [], data: {
        generatedBy: "deterministic-rule-engine", usedLLM: false,
        versions: { observationSchema: "palm-obs@1.0.0", ruleCatalogue: "palm-rules@3.0.0", engine: "palm-engine@1.1.0" },
        handednessInPhoto: posted?.handedness || "Right", handType: posted?.handType, observedLines,
        sections: [{ category: "mentality", items: [{ ruleId: "demo.head", text: "A clearly etched head line suggests focused, practical thinking.", localeKey: "demo.head", modifiers: [], source: "Palmistry for All (Ch. 4)", school: "western-classical", expertReviewStatus: "unreviewed" }] }],
        uncertainObservations: [], unsupportedFeatures: [], conflictsNoted: [], schoolsApplied: ["western-classical"], sources: ["Palmistry for All"], limitations: [],
      } };
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
    });
    await gen.click();
    await page.getByTestId("palm-results").waitFor({ timeout: 15000 });
    console.log("REPORT rendered. Promoted observation lines:",
      JSON.stringify(Object.fromEntries(Object.entries(posted?.lines || {}).map(([k, v]) => [k, { status: v.status, provenance: v.provenance, characteristics: v.characteristics }]))));
    await page.screenshot({ path: path.join(SHOTS, "C-report.png"), fullPage: true });
  }
  await browser.close();
  console.log("DONE — screenshots in", SHOTS);
} finally {
  kill();
}
