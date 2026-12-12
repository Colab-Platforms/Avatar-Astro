// ASTRO-CP6-AUTO-R Workstream A — run the REAL detector on the supplied photos via the live Vite dev server.
// Dumps per-line diagnostics + the built observation + an overlay PNG per photo. No mocks.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const EXE = "C:/Users/USER/AppData/Local/ms-playwright/chromium-1254/chrome-win64/chrome.exe";
const IMG_DIR = path.resolve("../docs/research/astrology-engine/palmistry/test-images");
const OUT = path.resolve("e2e/reports/diag");
fs.mkdirSync(OUT, { recursive: true });
const photos = ["right-hand.jpg", "left-hand.jpg"]; // back-side is not a palm
const b64 = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(IMG_DIR, f)).toString("base64");

const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage();
page.on("console", (m) => { if (m.type() === "error") console.log("  [page error]", m.text().slice(0, 200)); });
await page.goto("http://localhost:8081/", { waitUntil: "domcontentloaded" });

for (const file of photos) {
  const dataUrl = b64(file);
  const res = await page.evaluate(async (dataUrl) => {
    const { defaultPalmAnalysisEngine, loadImageFromDataUrl } = await import("/src/lib/palmAnalysis/index.ts");
    const { buildPalmFrame } = await import("/src/lib/palmAnalysis/geometry.ts");
    const { autoDetectLines, autoDetectDiagnostic } = await import("/src/lib/palmAnalysis/creaseDetector.ts");
    const img = await loadImageFromDataUrl(dataUrl);
    const quality = await defaultPalmAnalysisEngine.checkQuality(img);
    if (!quality.ok || !quality.landmarks) return { qualityFail: quality.issue || "no landmarks", message: quality.message };
    const W = img.naturalWidth, H = img.naturalHeight;
    const frame = buildPalmFrame(quality.landmarks, W, H);
    const diag = autoDetectDiagnostic(img, quality.landmarks, frame);
    const { lines } = autoDetectLines(img, quality.landmarks, frame);

    // overlay: draw photo + each line path (u,v -> photo px)
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0);
    const colors = { heart: "#e5484d", head: "#4493f8", life: "#2bb673", fate: "#f5a623" };
    for (const [id, obs] of Object.entries(lines)) {
      if (!obs.path || obs.path.length < 2) continue;
      cx.strokeStyle = colors[id]; cx.lineWidth = Math.max(3, W / 250); cx.beginPath();
      obs.path.forEach((pt, i) => { const p = frame.toPhoto(pt); const x = p.x * W, y = p.y * H; i ? cx.lineTo(x, y) : cx.moveTo(x, y); });
      cx.stroke();
      const first = frame.toPhoto(obs.path[0]); cx.fillStyle = colors[id];
      cx.font = `${Math.round(W/28)}px sans-serif`; cx.fillText(`${id} ${obs.status}`, first.x * W + 6, first.y * H);
    }
    const geom = frame.geometry;
    return {
      handedness: quality.landmarks.handedness,
      geometry: { handType: geom.handType, palmWidthToLengthRatio: +geom.palmWidthToLengthRatio.toFixed(3), thumbAngleDeg: +geom.thumbAngleDeg.toFixed(1) },
      diag: diag.perLine,
      lines,
      overlay: cv.toDataURL("image/jpeg", 0.85),
    };
  }, dataUrl);

  if (res.qualityFail) { console.log(`\n### ${file}: QUALITY FAIL -> ${res.qualityFail} (${res.message})`); continue; }
  const base = file.replace(/\.jpg$/, "");
  fs.writeFileSync(path.join(OUT, `${base}.observation.json`), JSON.stringify({
    schemaVersion: "palm-obs@1.0.0", handedness: res.handedness === "Left" ? "Left" : "Right",
    handType: res.geometry.handType, geometry: res.geometry, lines: res.lines, mountsSupported: false, imageQuality: { ok: true },
  }, null, 2));
  fs.writeFileSync(path.join(OUT, `${base}.diag.json`), JSON.stringify({ file, geometry: res.geometry, perLine: res.diag }, null, 2));
  fs.writeFileSync(path.join(OUT, `${base}.overlay.jpg`), Buffer.from(res.overlay.split(",")[1], "base64"));
  console.log(`\n### ${file}  handType=${res.geometry.handType}  ratio=${res.geometry.palmWidthToLengthRatio}  hand=${res.handedness}`);
  for (const [id, d] of Object.entries(res.diag)) {
    if (d.rejection) { console.log(`  ${id}: REJECTED (${d.rejection})`); continue; }
    console.log(`  ${id}: ${d.finalStatus}  contrast=${d.meanContrast} cov=${d.coverage} conf=${d.confidence}  vSpan=[${d.vSpan.lo},${d.vSpan.hi}] uSpan=[${d.uSpan.lo},${d.uSpan.hi}]  inPalmPts=${d.pathPointsInPalm}`);
  }
}
await browser.close();
console.log("\nSaved observation/diag/overlay to " + OUT);
