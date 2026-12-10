/**
 * ASTRO-CP6-AUTO — Playwright experiment runner.
 * Launches real Chromium, loads each private test image, runs REAL MediaPipe hand landmarks +
 * the classical-CV crease detector (page.html), and writes the 8 debug PNGs + results.json per image.
 * Outputs go to ./out (gitignored). No network except the MediaPipe CDN (model + wasm).
 *
 * Run from anywhere:  node run.mjs
 */
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../../../../..");
const IMAGES_DIR = path.resolve(HERE, "../test-images");
const OUT = path.resolve(HERE, "out");
const PW = pathToFileURL(path.join(REPO, "frontend", "node_modules", "playwright", "index.js")).href;

const IMAGES = ["left-hand.jpg", "right-hand.jpg", "back-side.jpg"];
const MIME = { ".html": "text/html", ".mjs": "text/javascript", ".js": "text/javascript" };

async function main() {
  const pw = await import(PW);
  const chromium = pw.chromium ?? pw.default?.chromium;
  await mkdir(OUT, { recursive: true });

  // tiny static server for page.html + detector.mjs (needs an http origin for ESM + wasm)
  const server = createServer(async (req, res) => {
    try {
      const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\//, "") || "page.html";
      const file = path.join(HERE, rel);
      if (!file.startsWith(HERE) || !existsSync(file)) { res.writeHead(404); return res.end("nf"); }
      res.writeHead(200, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream" });
      res.end(await readFile(file));
    } catch (e) { res.writeHead(500); res.end(String(e)); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}/page.html`;

  const exe = process.env.LOCALAPPDATA + "\\ms-playwright\\chromium-1254\\chrome-win64\\chrome.exe";
  const browser = await chromium.launch({ headless: true, executablePath: existsSync(exe) ? exe : undefined });
  const page = await browser.newPage();
  page.on("console", (m) => console.log("  [page]", m.type(), m.text()));
  page.on("pageerror", (e) => console.log("  [pageerror]", e.message));
  await page.goto(base, { waitUntil: "load" });
  await page.waitForFunction("window.__ready === true", { timeout: 30000 });

  const summary = [];
  for (const name of IMAGES) {
    const file = path.join(IMAGES_DIR, name);
    if (!existsSync(file)) { console.log(`SKIP ${name} (missing)`); continue; }
    console.log(`\n=== ${name} ===`);
    const dataUrl = `data:image/jpeg;base64,${(await readFile(file)).toString("base64")}`;
    const t0 = Date.now();
    const r = await page.evaluate((u) => window.runPipeline(u), dataUrl);
    if (!r || r.error) { console.log("  ERROR:", r?.error ?? "no result"); summary.push({ name, error: r?.error }); continue; }
    const stem = name.replace(/\.jpg$/, "");
    for (const [key, url] of Object.entries(r.images)) {
      const buf = Buffer.from(url.split(",")[1], "base64");
      await writeFile(path.join(OUT, `${stem}__${key}.png`), buf);
    }
    const meta = { name, sourceWH: r.sourceWH, workWH: r.workWH, detectorVersion: r.detectorVersion,
      detectMs: r.ms, wallMs: Date.now() - t0, threshold: r.threshold, numPolylines: r.numPolylines, lines: r.lines };
    await writeFile(path.join(OUT, `${stem}__results.json`), JSON.stringify(meta, null, 2));
    summary.push(meta);
    console.log(`  detectMs=${r.ms} polylines=${r.numPolylines}`);
    for (const id of ["heart", "head", "life", "fate"]) {
      const L = r.lines[id];
      console.log(`  ${id.padEnd(5)}: ${L.status.padEnd(14)} contrast=${L.meanContrast} coverage=${L.coverage} lenUV=${L.lengthUV ?? "-"}`);
    }
  }
  await writeFile(path.join(OUT, "summary.json"), JSON.stringify(summary, null, 2));
  await browser.close();
  server.close();
  console.log(`\nWrote PNGs + JSON to ${OUT}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
