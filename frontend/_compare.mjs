// ASTRO-CP6-CV #2 — reusable comparison harness. Runs BOTH detectors (baseline corridor + graph) on every
// available local palm photo and writes side-by-side overlays + per-line records. No mocks; real detectors in a
// real browser. Add more photos to IMG_DIR and re-run; algorithms are evaluated on identical inputs.
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const EXE = "C:/Users/USER/AppData/Local/ms-playwright/chromium-1254/chrome-win64/chrome.exe";
const IMG_DIR = path.resolve("../docs/research/astrology-engine/palmistry/test-images");
const OUT = path.resolve("e2e/reports/cv-compare");
fs.mkdirSync(OUT, { recursive: true });
const photos = fs.readdirSync(IMG_DIR).filter((f) => /\.(jpg|jpeg|png)$/i.test(f) && !/back/i.test(f));
const b64 = (f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(IMG_DIR, f)).toString("base64");

const browser = await chromium.launch({ executablePath: EXE });
const page = await browser.newPage();
await page.goto("http://localhost:8081/", { waitUntil: "domcontentloaded" });
const COLORS = { heart: "#e5484d", head: "#4493f8", life: "#2bb673", fate: "#f5a623" };
const summary = [];

for (const file of photos) {
  const res = await page.evaluate(async ({ dataUrl, COLORS }) => {
    const { defaultPalmAnalysisEngine, loadImageFromDataUrl } = await import("/src/lib/palmAnalysis/index.ts");
    const { buildPalmFrame } = await import("/src/lib/palmAnalysis/geometry.ts");
    const { autoDetectLines } = await import("/src/lib/palmAnalysis/creaseDetector.ts");
    const { autoDetectLinesGraph } = await import("/src/lib/palmAnalysis/creaseGraphDetector.ts");
    const img = await loadImageFromDataUrl(dataUrl);
    const q = await defaultPalmAnalysisEngine.checkQuality(img);
    if (!q.ok || !q.landmarks) return { fail: q.issue || "no landmarks" };
    const W = img.naturalWidth, H = img.naturalHeight;
    const frame = buildPalmFrame(q.landmarks, W, H);
    const baseline = autoDetectLines(img, q.landmarks, frame);
    const graph = autoDetectLinesGraph(img, q.landmarks, frame);
    const draw = (linesObj, title) => {
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const cx = cv.getContext("2d"); cx.drawImage(img, 0, 0);
      cx.font = `${Math.round(W / 26)}px sans-serif`;
      cx.fillStyle = "rgba(0,0,0,0.55)"; cx.fillRect(0, 0, W, Math.round(H / 22)); cx.fillStyle = "#fff"; cx.fillText(title, 10, Math.round(H / 30));
      for (const [id, obs] of Object.entries(linesObj)) {
        if (!obs.path || obs.path.length < 2) continue;
        cx.strokeStyle = COLORS[id]; cx.lineWidth = Math.max(3, W / 240); cx.beginPath();
        obs.path.forEach((pt, i) => { const p = frame.toPhoto(pt); const x = p.x * W, y = p.y * H; i ? cx.lineTo(x, y) : cx.moveTo(x, y); });
        cx.stroke();
        const f = frame.toPhoto(obs.path[0]); cx.fillStyle = COLORS[id]; cx.fillText(`${id} ${obs.status} ${obs.confidence ?? ""}`, f.x * W + 6, f.y * H);
      }
      return cv.toDataURL("image/jpeg", 0.85);
    };
    const geom = frame.geometry;
    return {
      geometry: { handType: geom.handType, ratio: +geom.palmWidthToLengthRatio.toFixed(3) },
      baseline: { lines: baseline.lines, ms: Math.round(baseline.ms), overlay: draw(baseline.lines, "BASELINE corridor " + baseline.detectorVersion) },
      graph: { lines: graph.lines, ms: Math.round(graph.ms), segments: graph.segments, overlay: draw(graph.lines, "GRAPH " + graph.detectorVersion + " segs=" + graph.segments) },
    };
  }, { dataUrl: b64(file), COLORS });

  const base = file.replace(/\.(jpg|jpeg|png)$/i, "");
  if (res.fail) { console.log(`### ${file}: quality fail ${res.fail}`); summary.push({ file, fail: res.fail }); continue; }
  fs.writeFileSync(path.join(OUT, `${base}.baseline.jpg`), Buffer.from(res.baseline.overlay.split(",")[1], "base64"));
  fs.writeFileSync(path.join(OUT, `${base}.graph.jpg`), Buffer.from(res.graph.overlay.split(",")[1], "base64"));
  const rec = (which, o) => Object.fromEntries(Object.entries(o.lines).map(([id, l]) => [id, `${l.status} conf=${l.confidence ?? "-"} pts=${l.path?.length ?? 0}`]));
  const row = { file, handType: res.geometry.handType, ratio: res.geometry.ratio, baselineMs: res.baseline.ms, graphMs: res.graph.ms, graphSegments: res.graph.segments, baseline: rec("b", res.baseline), graph: rec("g", res.graph) };
  summary.push(row);
  console.log(`\n### ${file}  ${res.geometry.handType} ratio=${res.geometry.ratio}  baseline=${res.baseline.ms}ms graph=${res.graph.ms}ms segs=${res.graph.segments}`);
  console.log("  baseline:", JSON.stringify(row.baseline));
  console.log("  graph:   ", JSON.stringify(row.graph));
}
fs.writeFileSync(path.join(OUT, "comparison.json"), JSON.stringify(summary, null, 2));
await browser.close();
console.log("\nOverlays + comparison.json in " + OUT);
