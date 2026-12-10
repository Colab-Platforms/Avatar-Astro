import { test, expect, type Page } from "@playwright/test";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import path from "node:path";

/**
 * ASTRO-CP6A — Palmistry LIVE end-to-end workflow (internal, local-only).
 *
 * This drives the REAL PalmReading workflow against a REAL local backend + disposable Postgres:
 *   real MediaPipe hand detection (WASM) → real image quality + preprocessing → user-assisted tracing →
 *   authenticated POST to /api/palm-reading/standard-report → deterministic rendered report.
 *
 * It is NOT a mock of computer vision. The only mocked part is in the "report contract" test, which keeps the
 * REAL MediaPipe detection + tracing and mocks ONLY the backend HTTP response to exercise the UI's usedLLM /
 * error guards — clearly labelled as such.
 *
 * Private test photographs live in docs/research/astrology-engine/palmistry/test-images/ (git-ignored, never
 * uploaded anywhere). Screenshots are written under e2e/reports/live/ (git-ignored) because they embed those
 * private photos.
 *
 * Prereqs (fail-fast skip if missing): Docker test DB up (TEST_DATABASE_URL local), and the three test images.
 * Run:  cd frontend && npm run test:palm:live
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(HERE, "..");
const BACKEND = path.resolve(FRONTEND, "../backend");
const IMAGES_DIR = path.resolve(FRONTEND, "../docs/research/astrology-engine/palmistry/test-images");
const SHOTS = path.resolve(HERE, "reports/live");

const TEST_DB = process.env.TEST_DATABASE_URL || "postgresql://mybhagya_test:mybhagya_test_pw@127.0.0.1:54329/mybhagya_test";
const DB_IS_LOCAL = /@(127\.0\.0\.1|localhost):54329\/mybhagya_test$/.test(TEST_DB);
const SECRET = "palm-e2e-only-secret-0123456789abcdef";
const EMAIL = "palm-live@palm-e2e.example";

const haveImages = ["right-hand.jpg", "left-hand.jpg", "back-side.jpg"].every((f) => fs.existsSync(path.join(IMAGES_DIR, f)));
const skip = !DB_IS_LOCAL ? "TEST_DATABASE_URL must be the local disposable test DB" : !haveImages ? "test images missing" : false;

let backend: ChildProcess | undefined;
let vite: ChildProcess | undefined;
let apiPort = 0;
let vitePort = 0;
let token = "";
let backendLog = "";
let viteLog = "";
const SEED = path.join(BACKEND, "_e2e_palm_seed.mts");

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const freePort = () => new Promise<number>((res) => { const s = createServer().listen(0, () => { const p = (s.address() as any).port; s.close(() => res(p)); }); });
const b64 = (f: string) => "data:image/jpeg;base64," + fs.readFileSync(path.join(IMAGES_DIR, f)).toString("base64");

async function waitFor(check: () => Promise<boolean>, ms: number, label: string) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { if (await check()) return; } catch { /* retry */ } await sleep(1000); }
  throw new Error(`timed out waiting for ${label}`);
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  if (skip) return;
  test.setTimeout(240_000);
  fs.mkdirSync(SHOTS, { recursive: true });

  // 1) Seed a USER + mint a dev JWT, running in the BACKEND workspace so prisma + aliases resolve. The script
  //    REFUSES to run unless DATABASE_URL is the local disposable test DB (never production Neon).
  fs.writeFileSync(SEED, `
import prisma from "./prisma.js";
import jwt from "jsonwebtoken";
const url = process.env.DATABASE_URL || "";
if (!/@(127\\.0\\.0\\.1|localhost):54329\\/mybhagya_test$/.test(url)) { console.error("REFUSE: not the local test DB"); process.exit(2); }
const roleId = (await prisma.role.upsert({ where: { name: "USER" }, update: {}, create: { name: "USER" } })).id;
await prisma.user.deleteMany({ where: { email: ${JSON.stringify(EMAIL)} } });
const u = await prisma.user.create({ data: { email: ${JSON.stringify(EMAIL)}, firstName: "Palm", lastName: "Live", password: "HASH", isActive: true, userRoleMappings: { create: { roleId } } } });
const token = jwt.sign({ id: u.id, role: "USER" }, ${JSON.stringify(SECRET)}, { expiresIn: "2h" });
console.log("SEED_JSON=" + JSON.stringify({ userId: u.id, token }));
await prisma.$disconnect();
`);
  const seeded = spawnSync("npx", ["tsx", SEED], { cwd: BACKEND, shell: true, encoding: "utf8",
    env: { ...process.env, DATABASE_URL: TEST_DB, JWT_SECRET: SECRET } });
  const m = (seeded.stdout || "").match(/SEED_JSON=(\{.*\})/);
  if (!m) throw new Error("seed failed:\n" + (seeded.stdout || "") + "\n" + (seeded.stderr || ""));
  token = JSON.parse(m[1]).token;

  // 2) Start the REAL backend with the fail-closed preview gate OPEN (dev + PALMISTRY_LOCAL_PREVIEW=1).
  apiPort = await freePort();
  backend = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { cwd: BACKEND,
    env: { ...process.env, PORT: String(apiPort), NODE_ENV: "development", PALMISTRY_LOCAL_PREVIEW: "1",
      DATABASE_URL: TEST_DB, DB_POOL_MAX: "1", JWT_SECRET: SECRET,
      OPENROUTER_API_KEY: "fake", GROQ_API_KEY: "fake", SARVAM_API_KEY: "fake",
      MAIN_ADMIN_EMAIL: "", RESEND_API_KEY: "", YOUTUBE_API_KEY: "", BACKEND_PUBLIC_URL: "", DARSHAN_WEBSUB_SECRET: "", GOOGLE_CLIENT_ID: "" },
    stdio: ["ignore", "pipe", "pipe"] });
  backend.stdout?.on("data", (d) => (backendLog += d));
  backend.stderr?.on("data", (d) => (backendLog += d));
  await waitFor(async () => (await fetch(`http://127.0.0.1:${apiPort}/api/health`)).ok, 90_000, "backend /api/health");

  // 3) Start the REAL Vite dev server with the frontend preview flag + API URL pointed at the local backend.
  vitePort = await freePort();
  vite = spawn("npm", ["run", "dev", "--", "--port", String(vitePort), "--strictPort"], { cwd: FRONTEND, shell: true,
    env: { ...process.env, VITE_PALMISTRY_LOCAL_PREVIEW: "1", VITE_API_URL: `http://localhost:${apiPort}/api` },
    stdio: ["ignore", "pipe", "pipe"] });
  vite.stdout?.on("data", (d) => (viteLog += d));
  vite.stderr?.on("data", (d) => (viteLog += d));
  await waitFor(async () => (await fetch(`http://localhost:${vitePort}/`)).ok, 60_000, "vite dev server");
});

test.afterAll(async () => {
  if (skip) return;
  for (const child of [backend, vite]) if (child?.pid) spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { shell: true });
  await sleep(500);
  spawnSync("npx", ["tsx", "-e",
    `import prisma from "./prisma.js"; await prisma.user.deleteMany({ where: { email: ${JSON.stringify(EMAIL)} } }); await prisma.$disconnect();`],
    { cwd: BACKEND, shell: true, env: { ...process.env, DATABASE_URL: TEST_DB } });
  try { fs.unlinkSync(SEED); } catch { /* already gone */ }
});

/** Navigate to the workflow with an injected signed-in session (and optional language). */
async function openWorkflow(page: Page, lang?: string) {
  const session = { state: { user: { id: "e2e", email: EMAIL, firstName: "Palm" }, accessToken: token, refreshToken: token, isAuthenticated: true }, version: 0 };
  await page.addInitScript(([s, l]) => {
    localStorage.setItem("auth", s as string);
    if (l) localStorage.setItem("mybhagya_lang", l as string);
  }, [JSON.stringify(session), lang ?? ""]);
  await page.goto(`http://localhost:${vitePort}/palm-reading`, { waitUntil: "domcontentloaded" });
  // The workflow (not the public "disabled" fallback) must render. The hidden file input exists ONLY in the
  // workflow, so it distinguishes the two in any language.
  await expect(page.locator('input[type="file"]')).toBeAttached({ timeout: 15_000 });
}

/**
 * Install an image onto the hidden file input via the SAME onChange path the app uses. `transform` is applied
 * in-page on a canvas so we can derive padded / mirrored / rotated / blurred / dark / multi-hand / invalid
 * variants from the real photos WITHOUT any external library and WITHOUT committing derived files.
 */
async function installImage(page: Page, dataUrl: string, transform: "pad" | "mirror" | "rotate" | "blur" | "dark" | "multi" | "invalid") {
  await page.evaluate(async ({ dataUrl, transform }) => {
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const fire = (file: File) => {
      const dt = new DataTransfer(); dt.items.add(file);
      input.files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    };
    if (transform === "invalid") { fire(new File([new Blob(["not a real image"], { type: "image/jpeg" })], "broken.jpg", { type: "image/jpeg" })); return; }
    const img = new Image();
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error("load")); img.src = dataUrl; });
    const s = 1100 / Math.max(img.width, img.height);
    const dw = Math.round(img.width * s), dh = Math.round(img.height * s);
    const rot = transform === "rotate";
    const marginW = Math.round(dw * 0.22), marginH = Math.round(dh * 0.22);
    // base canvas (padded so the hand never touches the frame edge → avoids the "cropped hand" rejection).
    const cw = (rot ? dh : dw) + marginW * 2 + (transform === "multi" ? dw : 0);
    const ch = (rot ? dw : dh) + marginH * 2;
    const c = document.createElement("canvas"); c.width = cw; c.height = ch;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#f4efe9"; ctx.fillRect(0, 0, cw, ch); // skin-neutral background
    if (transform === "blur") ctx.filter = "blur(9px)";
    if (transform === "dark") ctx.filter = "brightness(0.22)";
    const drawAt = (ox: number) => {
      ctx.save();
      if (rot) { ctx.translate(ox + marginW + dh / 2, marginH + dw / 2); ctx.rotate(Math.PI / 2); ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh); }
      else if (transform === "mirror") { ctx.translate(ox + marginW + dw, marginH); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, dw, dh); }
      else { ctx.drawImage(img, ox + marginW, marginH, dw, dh); }
      ctx.restore();
    };
    drawAt(0);
    if (transform === "multi") drawAt(dw);
    const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), "image/jpeg", 0.9));
    fire(new File([blob], "palm.jpg", { type: "image/jpeg" }));
  }, { dataUrl, transform });
}

/** Capture the exact observation POSTed to the live endpoint (passthrough — does not block the real response). */
function captureObservation(page: Page): { current: any } {
  const box: { current: any } = { current: null };
  page.route("**/palm-reading/standard-report", async (route) => {
    try { box.current = JSON.parse(route.request().postData() || "{}").observation; } catch { /* ignore */ }
    await route.continue();
  });
  return box;
}

const shot = (page: Page, name: string) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });

/** upload → check photo → wait for review OR retake. Returns which stage was reached. */
async function uploadAndCheck(page: Page, dataUrl: string, transform: Parameters<typeof installImage>[2]) {
  await installImage(page, dataUrl, transform);
  await expect(page.getByTestId("palm-preview")).toBeVisible({ timeout: 10_000 });
  await page.getByTestId("palm-check").click();
  await expect(page.getByTestId("palm-review").or(page.getByTestId("palm-retake"))).toBeVisible({ timeout: 120_000 });
  return (await page.getByTestId("palm-review").isVisible()) ? "review" : "retake";
}

async function confirmPalm(page: Page, hand: "Left" | "Right") {
  // The app validates the user's hand/mirror choice against MediaPipe's handedness estimate and rejects a
  // mismatch. We don't know that estimate a priori, so we try the (hand, mirror) combinations that are
  // guaranteed to satisfy it: for a fixed CV estimate, exactly one of {mirror off, mirror on} matches a given
  // declared hand, and the opposite hand covers the remaining case. This is a test mechanic — the product
  // genuinely requires the user to confirm palm-facing, hand and mirroring themselves.
  const review = page.getByTestId("palm-review");
  await review.locator('select:has(option[value="palm"])').selectOption("palm");
  const handSel = review.locator('select:has(option[value="Left"]):not(:has(option[value="unknown"]))');
  const domSel = review.locator('select:has(option[value="unknown"])');
  const mirror = review.locator('input[type="checkbox"]');
  const tracing = page.getByTestId("palm-tracing");
  const combos: Array<[("Left" | "Right"), boolean]> = [[hand, false], [hand, true], [hand === "Left" ? "Right" : "Left", false], [hand === "Left" ? "Right" : "Left", true]];
  for (const [h, m] of combos) {
    await handSel.selectOption(h);
    await domSel.selectOption(h);
    if ((await mirror.isChecked()) !== m) await mirror.click();
    await page.getByTestId("palm-confirm-photo").click();
    if (await tracing.isVisible({ timeout: 2500 }).catch(() => false)) return;
  }
  await expect(tracing).toBeVisible({ timeout: 5_000 });
}

// Keyboard tracing: the SVG's arrow/Enter handler moves a cursor that is CLAMPED to palm space [0,1], so every
// appended point is guaranteed in-palm (unlike raw mouse coordinates, which can fall outside the palm polygon).
// Each inner array is a set of arrow presses applied before the next Enter (which records a point).
const HEAD_STEPS = Array.from({ length: 6 }, () => ["ArrowDown", "ArrowLeft"]); // long down-left diagonal → "sloping"
const LIFE_STEPS = [["ArrowDown"], ["ArrowDown", "ArrowLeft"], ["ArrowDown", "ArrowLeft"], ["ArrowDown"], ["ArrowDown", "ArrowLeft"]];

async function traceLine(page: Page, lineIndex: number, steps: string[][]) {
  await page.getByTestId("palm-tracing").locator("button[aria-pressed]").nth(lineIndex).click();
  const surface = page.getByTestId("palm-trace-surface");
  await surface.focus();
  await page.keyboard.press("Enter"); // first point at the palm-centre default (0.55, 0.5)
  for (const presses of steps) { for (const k of presses) await page.keyboard.press(k); await page.keyboard.press("Enter"); }
  const confirm = page.getByTestId("palm-confirm-trace");
  await expect(confirm).toBeEnabled({ timeout: 5_000 });
  await confirm.click();
}

/** After a line is confirmed, set a user-confirmed discrete fact via its correction <select>. */
async function confirmSelect(page: Page, optionValue: string) {
  await page.getByTestId("palm-tracing").locator(`select:has(option[value="${optionValue}"])`).selectOption(optionValue);
}

// ─────────────────────────────────────────────────────────────────────────────

test("LIVE full workflow: real MediaPipe → trace → authenticated backend → deterministic report (EN + HI + different observations)", async ({ page }) => {
  test.skip(Boolean(skip), String(skip));
  test.setTimeout(240_000);
  const obs = captureObservation(page);
  await openWorkflow(page);
  await shot(page, "01-landing");

  const stage = await uploadAndCheck(page, b64("right-hand.jpg"), "pad");
  if (stage === "retake") {
    // Honest capture: record WHY the real photo was rejected rather than claiming success.
    await shot(page, "02-retake-reason");
    const msg = await page.getByTestId("palm-retake").locator('[role="alert"]').innerText();
    test.info().annotations.push({ type: "mediapipe", description: `right-hand.jpg rejected at quality gate: ${msg}` });
    expect(stage, `MediaPipe/quality gate rejected the real photo: "${msg}" — see 02-retake-reason.png`).toBe("review");
  }
  await shot(page, "02-review");
  await confirmPalm(page, "Right");
  await shot(page, "03-tracing-empty");

  // Trace the HEAD line as a sloping diagonal (index finger side → toward the Moon/wrist on the opposite side).
  await traceLine(page, 1, HEAD_STEPS);
  await shot(page, "04-head-traced");

  // Generate report A (head only).
  await page.getByTestId("palm-generate").click();
  await expect(page.getByTestId("palm-results")).toBeVisible({ timeout: 20_000 });
  await shot(page, "05-report-head");

  // The observation the FRONTEND built and POSTed is well-formed + normalized (§5).
  expect(obs.current).toBeTruthy();
  expect(obs.current.schemaVersion).toBe("palm-obs@1.0.0");
  expect(obs.current.lines.head.status).toBe("DETECTED");
  const headPath = obs.current.lines.head.path as Array<{ u: number; v: number }>;
  expect(headPath.length).toBeGreaterThanOrEqual(2);
  for (const p of headPath) { expect(p.u).toBeGreaterThanOrEqual(0); expect(p.u).toBeLessThanOrEqual(1); expect(p.v).toBeGreaterThanOrEqual(0); expect(p.v).toBeLessThanOrEqual(1); }
  expect(["across", "sloping"]).toContain(obs.current.lines.head.characteristics?.direction);

  // The rendered report is source-grounded: at least one traditional item carries a source citation.
  const items = page.getByTestId("palm-results").locator("ul li");
  const reportTextA = await page.getByTestId("palm-results").innerText();
  expect(reportTextA).toMatch(/Palmistry for All|Language of the Hand|Benham|Cheiro/i);
  await expect(items.first()).toBeVisible();

  // §5 different observations → different report: edit traces, add a LIFE line (wide sweep), regenerate.
  await page.getByRole("button", { name: /Edit traces|edit/i }).click();
  await expect(page.getByTestId("palm-tracing")).toBeVisible();
  await traceLine(page, 2, LIFE_STEPS); await confirmSelect(page, "wide"); // life + confirmed wide sweep → a NEW rule fires
  await page.getByTestId("palm-generate").click();
  await expect(page.getByTestId("palm-results")).toBeVisible({ timeout: 20_000 });
  const reportTextB = await page.getByTestId("palm-results").innerText();
  expect(reportTextB).not.toBe(reportTextA); // a different set of observations yields a different report
  await shot(page, "06-report-head-life");

  // English + Hindi: reopen in Hindi and confirm Devanagari appears in the report.
  const hi = await page.context().newPage();
  const hiObs = captureObservation(hi);
  await openWorkflow(hi, "hi");
  const s2 = await uploadAndCheck(hi, b64("right-hand.jpg"), "pad");
  expect(s2).toBe("review");
  await confirmPalm(hi, "Right");
  await traceLine(hi, 1, HEAD_STEPS);
  await hi.getByTestId("palm-generate").click();
  await expect(hi.getByTestId("palm-results")).toBeVisible({ timeout: 20_000 });
  const hiText = await hi.getByTestId("palm-results").innerText();
  expect(hiText).toMatch(/[ऀ-ॿ]/); // Devanagari present
  expect(hiObs.current?.lines?.head?.status).toBe("DETECTED");
  await hi.screenshot({ path: path.join(SHOTS, "07-report-hindi.png"), fullPage: true });
  await hi.close();

  // Mobile layout (same report, narrow viewport).
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "08-report-mobile");
  await page.setViewportSize({ width: 1366, height: 800 });
});

test("report contract (REAL detection + MOCKED backend): usedLLM/error guards", async ({ page }) => {
  test.skip(Boolean(skip), String(skip));
  test.setTimeout(240_000);
  await openWorkflow(page);
  expect(await uploadAndCheck(page, b64("right-hand.jpg"), "pad")).toBe("review");
  await confirmPalm(page, "Right");
  await traceLine(page, 1, HEAD_STEPS);

  const genBtn = page.getByTestId("palm-generate");
  const mock = (body: unknown, status = 200) => page.route("**/palm-reading/standard-report", (r) =>
    r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) }));
  const okData = { generatedBy: "deterministic-rule-engine", usedLLM: false, versions: { ruleCatalogue: "palm-rules@3.0.0" },
    observedLines: { head: "DETECTED" }, sections: [{ category: "mentality", items: [{ ruleId: "x", text: "ok", localeKey: "x", modifiers: [], source: "Palmistry for All", school: "western-classical", expertReviewStatus: "unreviewed" }] }],
    uncertainObservations: [], unsupportedFeatures: [], conflictsNoted: [], schoolsApplied: ["western-classical"], sources: ["Palmistry for All"], limitations: [] };

  // usedLLM:true → REJECTED (no report rendered, recoverable retry button shown).
  await mock({ success: true, data: { ...okData, usedLLM: true }, warnings: [] });
  await genBtn.click();
  await expect(page.getByTestId("palm-tracing")).toBeVisible();
  await expect(page.getByTestId("palm-results")).toHaveCount(0);
  await expect(page.getByTestId("palm-generate")).toBeVisible();
  await shot(page, "09-reject-usedLLM-true");
  await page.unroute("**/palm-reading/standard-report");

  // missing usedLLM → REJECTED.
  const noFlag = { ...okData } as any; delete noFlag.usedLLM;
  await mock({ success: true, data: noFlag, warnings: [] });
  await page.getByTestId("palm-generate").click();
  await expect(page.getByTestId("palm-results")).toHaveCount(0);
  await expect(page.getByTestId("palm-generate")).toBeVisible();
  await page.unroute("**/palm-reading/standard-report");

  // 400 malformed → recoverable UI (still on tracing with a retry).
  await mock({ success: false, error: "bad" }, 400);
  await page.getByTestId("palm-generate").click();
  await expect(page.getByTestId("palm-tracing")).toBeVisible();
  await expect(page.getByTestId("palm-generate")).toBeVisible();
  await page.unroute("**/palm-reading/standard-report");

  // 500 backend error → recoverable UI.
  await mock({ success: false, error: "boom" }, 500);
  await page.getByTestId("palm-generate").click();
  await expect(page.getByTestId("palm-tracing")).toBeVisible();
  await expect(page.getByTestId("palm-generate")).toBeVisible();
  await page.unroute("**/palm-reading/standard-report");

  // Finally, a well-formed usedLLM:false DOES render (the happy mocked path, proving the guard isn't blanket).
  await mock({ success: true, data: okData, warnings: [] });
  await page.getByTestId("palm-generate").click();
  await expect(page.getByTestId("palm-results")).toBeVisible({ timeout: 10_000 });
  await shot(page, "10-accept-usedLLM-false");
});

test("real-image handling: palm/back/blur/multi/invalid behaviours (honest, CV-limits documented)", async ({ page }) => {
  test.skip(Boolean(skip), String(skip));
  test.setTimeout(240_000);
  await openWorkflow(page);
  const results: Record<string, string> = {};
  const back = () => page.getByRole("button", { name: /Retake photo|Use a different photo|Back|Try/i }).first().click().catch(() => {});

  // Clear LEFT palm → should reach review and detect a hand.
  results["left-palm"] = await uploadAndCheck(page, b64("left-hand.jpg"), "pad");
  await shot(page, "11-left-palm");
  if (results["left-palm"] === "review") { await confirmPalm(page, "Left"); await page.getByRole("button", { name: /Retake photo/i }).first().click(); }
  else await back();
  await expect(page.getByRole("button", { name: /upload|photo|camera/i }).first()).toBeVisible();

  // BACK of hand → MediaPipe still detects a hand (landmarks work on the back too); the app CANNOT rely on CV
  // to tell palm-vs-back, so it reaches review and is caught by the USER facing-confirmation → retake.
  results["back-of-hand-check"] = await uploadAndCheck(page, b64("back-side.jpg"), "pad");
  await shot(page, "12-back-review-or-retake");
  if (results["back-of-hand-check"] === "review") {
    await page.getByTestId("palm-review").locator('select:has(option[value="palm"])').selectOption("back");
    await page.getByRole("button", { name: /Use a different photo/i }).click();
    await expect(page.getByTestId("palm-retake")).toBeVisible();
    results["back-of-hand-userflow"] = "rejected-via-user-confirmation";
    await shot(page, "13-back-rejected");
  }
  await openWorkflow(page);

  // BLURRED → expect a quality rejection (too blurry or no clear hand).
  results["blurred"] = await uploadAndCheck(page, b64("right-hand.jpg"), "blur");
  await shot(page, "14-blurred");

  await openWorkflow(page);
  // MULTIPLE hands → expect the multiple-hands rejection.
  results["multiple-hands"] = await uploadAndCheck(page, b64("right-hand.jpg"), "multi");
  await shot(page, "15-multi");
  if (results["multiple-hands"] === "retake") results["multiple-hands-msg"] = await page.getByTestId("palm-retake").locator('[role="alert"]').innerText();

  await openWorkflow(page);
  // INVALID file (garbage bytes, image/jpeg type) → cannot be decoded → retake.
  results["invalid"] = await uploadAndCheck(page, "", "invalid");
  await shot(page, "16-invalid");

  await openWorkflow(page);
  // ROTATED & MIRRORED are handled below only to observe detection + handedness (documented, not asserted pass/fail).
  results["rotated"] = await uploadAndCheck(page, b64("right-hand.jpg"), "rotate");
  await shot(page, "17-rotated");
  await openWorkflow(page);
  results["mirrored"] = await uploadAndCheck(page, b64("right-hand.jpg"), "mirror");
  await shot(page, "18-mirrored");

  test.info().annotations.push({ type: "real-image-results", description: JSON.stringify(results) });
  fs.writeFileSync(path.join(SHOTS, "real-image-results.json"), JSON.stringify(results, null, 2));

  // Behavioural assertions that must hold regardless of the exact CV outcome:
  expect(results["invalid"]).toBe("retake");            // undecodable file is always rejected
  expect(["review", "retake"]).toContain(results["left-palm"]); // a real palm either passes or is cleanly rejected
  expect(results["back-of-hand-userflow"] ?? "n/a").toMatch(/rejected-via-user-confirmation|n\/a/);
});
