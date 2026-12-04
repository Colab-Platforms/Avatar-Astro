# 06 — Recommended Palmistry Architecture

> ## CP4 FINAL ARCHITECTURE (supersedes the CP3 draft below) — three independent engines
> Per the master requirements (knowledge-driven, line-first, two report levels, TypeScript/browser-first, no
> Python, no new service, no RAG). Engines are independent so CV improvements don't touch the knowledge engine.
>
> **Engine A — Observation & measurement (frontend, TypeScript/WASM).** Reuse MediaPipe landmarks +
> `imagePreprocessing` + palm-frame. Add: palm-facing/back-of-hand + multi-hand gating (§22 #1/#2); real line
> detection via **Approach B/C** (ONNX `palm-line-reader` in ONNX Runtime Web, landmark-anchored
> classification) with **Approach D user-assisted tracing** (PoC built, `poc/tracing/`) as the guaranteed
> fallback; per-line `status`+`provenance`+`confidence`; fix dominance≠handedness (§22 #4); mark mount values as
> geometric proxies (§22 #6). Outputs the authoritative versioned `PalmObservation`. Browser-local (no upload).
>
> **Engine B — Deterministic knowledge (TypeScript, NO LLM).** The CP4C rule engine (`poc/rule-engine/`):
> source-grounded versioned rules, matching/priority/conflict/school logic, deterministic standard report with
> source traceability. Versioned TS/JSON rule modules; **no DB schema change, no RAG** (§17/§18).
>
> **Engine C — Premium AI (backend, existing provider).** Consumes Engine A+B authoritative output; deepens/
> synthesizes/translates only; cannot invent/overwrite facts (reuse `analysisResult.ts` guards). Server-side
> premium authorization + existing wallet settlement after output validation; standard report survives AI failure.
>
> **Integration (no new infra):** Frontend (React/Vercel) = Engine A + report display. Backend (Express/Render)
> = premium authorization + Engine C + wallet; it re-validates client-submitted observations (schema/bounds/
> provenance) — schema validity ≠ proof the photo was real (§20). Knowledge = in-repo versioned TS/JSON.
>
> **Costs:** Engine A/B = **$0 extra** (client compute, no upload, no new service). Engine C = existing AI
> token cost (premium only). Possible one-time ⚖️ cost later: commercial licence for `palm-line-reader` weights
> /data if they prove non-commercial, OR an in-house consented dataset (CP5A gate) — neither incurred now.
>
> **Deployment compatibility:** all TypeScript/WASM; runs on current Vercel (frontend) + Render (Express). ONNX
> Runtime Web is browser WASM/WebGPU (no server GPU). **No Python, no FastAPI/Flask, no extra microservice,
> no vector DB** — satisfies Decision 2 / §26.
>
> **Remaining blockers (gated on approval):** (1) verify `palm-line-reader` weight+training-data commercial
> rights ⚖️; (2) real-image benchmark before claiming automatic detection production-ready; (3) palmistry-expert
> review of rules 👁️. Until (1)+(2) clear, **Approach D (tracing) is the shippable line-analysis path.**
>
> ---
> _CP3 draft architecture retained below for history._

# 06 (CP3 draft) — Recommended Palmistry Architecture (ASTRO-CP3)

Decision grounded in the audit (`01`), research (`02`-`04`) and PoCs (`05`). Compares the four required
options and recommends the fastest **reliable** path.

## Options compared
| Criterion | **A. Browser/TS-first** | B. Node backend | C. Python CV service | **D. Hybrid (browser detect + Express orchestrate)** |
|---|---|---|---|---|
| Palm-line detection capability | MediaPipe + classical + **ONNX U-Net in browser (WebGPU/WASM)** | Node ONNX (weak CV ecosystem) | Python ONNX/PyTorch (strongest) | browser detect; Python only if needed |
| Accuracy ceiling | medium-high (same ONNX model) | medium | highest (GPU, heavy models) | high |
| **Privacy** (palm image) | **best — image never leaves device** | image uploaded | image uploaded | **best if detection stays in browser** |
| Dev time | low (reuse current pipeline) | medium | high (new service + infra) | low–medium |
| Hosting cost | **$0 extra** (client compute) | low | **new Render CPU/GPU service** | $0 now; service only if required |
| Deploy complexity | low | low | high (2nd runtime, scaling, timeouts) | low now |
| Existing-codebase fit | **native (current code is this)** | partial | foreign (approved only if justified) | **native** |
| Model-size limit | ~5–30 MB (ONNX web) | n/a | unlimited | staged |

## Recommendation: **A → D (browser-first, Express for auth/billing; Python service only if proven necessary)**
- **Keep the current browser pipeline** (MediaPipe + canvas preprocessing + landmark palm-frame) — it already
  runs locally, is privacy-preserving (no upload), and is Apache-2.0 clean.
- **Add real major-line detection as a browser ONNX model** (U-Net → ONNX, run via ONNX Runtime Web), with
  pixel→line classification using the existing landmark-anchored regions. This replaces `lineEstimator`'s
  templated lines at the `engine.analyze()` seam the code already defines — **no architecture rewrite**.
- **Express backend stays** for auth, tool-billing/metering (`/palm-reading/check`), feature flag, and report
  persistence — **not** for image analysis. No palm image upload by default ⇒ privacy requirements (CP6) are
  mostly satisfied by construction.
- **Python CV microservice (Option C) is NOT adopted for launch.** The approved decision allows it only if
  feasibility shows it is the most suitable; feasibility (`05`) shows **browser ONNX inference is viable**, so
  Python is not justified now. Revisit only if: (a) the trained model is too large/slow for browser, or (b)
  accuracy needs a heavy GPU model. If adopted later, keep auth/billing in Express, authenticated internal
  calls, bounded timeouts, no public unauthenticated analysis endpoint (per directive §9).

## Target data contract (versioned `PalmAnalysisResult`, extends current `types.ts`)
Add per the CP2 `analysisResult` vocabulary:
- `engineVersion`, `modelVersion`; overall `status` + `confidence`.
- `imageQuality` result (reuse current gate).
- `geometry` (keep: handType, dominance, thumbAngle, fingerRatios, palmWidth:length).
- `lines[]`: `{ id, status: DETECTED|LOW_CONFIDENCE|NOT_VISIBLE|NOT_SUPPORTED, coordinates, length, curvature,
  position, confidence, limitations }` — **authoritative; AI cannot overwrite** (`assertAuthoritativePreserved`).
- `mounts[]`: position (landmark region) + only measurable prominence proxies, each labelled.
- `warnings[]`, `computedAtUtc`.
- Overlay coordinates derive **only** from detected/authoritative geometry (no generic paths).

## Why this is the fastest reliable path
Reuses ~80% of the existing, honest pipeline; the only genuinely new piece is the trained line model, which is
gated on a compliant dataset (`04`). Until that lands, the same architecture ships a **staged release** (hand
shape + measurements + illustrative-only lines), then upgrades the `analyze()` seam in place when the model is
validated — with zero change to components, billing, or privacy posture.
