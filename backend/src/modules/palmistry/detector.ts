/**
 * ASTRO-CP5A — Replaceable palm-line DETECTOR interface (directive §4.3).
 *
 * Keeps detection pluggable so a validated model can be swapped in later WITHOUT touching Engine B or the UI.
 * Three concrete sources of a line observation, each with honest provenance:
 *   - UserTracingAdapter        : USER_TRACED (the shipping fallback; geometry from a user-confirmed polyline).
 *   - AutoDetectAdapter (ONNX)  : AUTOMATICALLY_DETECTED — GATED OFF and NOT bundled until licence + real-image
 *                                 validation clear (see below). Documents the palm-line-reader I/O contract.
 *
 * The browser (Engine A) owns the actual pixels/tensors; this backend-side interface documents the contract
 * and the production gate. Nothing here runs a model in production.
 */
import type { LineId, LineObservation } from "./observation.js";

export interface DetectorImage {
  /** Normalized palm-frame polyline(s) OR a reference to a browser-decoded tensor. Backend never decodes photos. */
  tracedPaths?: Partial<Record<LineId, { u: number; v: number }[]>>;
}

export interface PalmLineDetector {
  readonly id: string;
  readonly provenance: LineObservation["provenance"];
  /** Returns per-line observations for the lines this detector can supply. Pure w.r.t. inputs. */
  detect(input: DetectorImage): Partial<Record<LineId, LineObservation>>;
}

/**
 * palm-line-reader (samuelwbarber/palm-line-reader) model contract — RECORDED FROM THE ACTUAL REPO (CP5A.2):
 *   framework/format : ONNX (segmentation_models_pytorch UNet, mit_b0 encoder, 5.55M params)
 *   input            : RGB, 512x512, ImageNet-normalised, NCHW
 *   output           : 4-class logits [background, heart, head, life]; argmax -> mask (NO fate/sun)
 *   files            : student_fp16.onnx (11 MB, deploy), student_int8.onnx (5.7 MB), student_fp32.onnx (22 MB)
 *   code+weights lic : MIT (commercial OK for the artifacts)
 *   TRAINING DATA    : "scraped a few thousand palm photos from r/PalmReading" — NO consent/licence cleared;
 *                      author excludes source photos "for provenance reasons".
 *   => PRODUCTION GATE: training-data provenance is UNRESOLVED. Per directive §4.3 the model is kept OUT of
 *      the production bundle until legal review + a real-image benchmark pass. Do NOT ship it enabled.
 */
export const PALM_LINE_READER = {
  repo: "samuelwbarber/palm-line-reader",
  codeLicense: "MIT",
  weightsLicense: "MIT (artifact)",
  trainingDataCleared: false,
  input: { layout: "NCHW", size: 512, channels: "RGB", normalization: "imagenet" },
  outputClasses: ["background", "heart", "head", "life"] as const,
  files: { fp16Mb: 11, int8Mb: 5.7, fp32Mb: 22 },
  runtime: "onnxruntime-web (WASM/WebGPU)",
  productionGate: "BLOCKED: training-data provenance unresolved (scraped r/PalmReading, no consent). Legal review + real-image benchmark required before enabling.",
} as const;

/** The auto-detect adapter is intentionally a NON-FUNCTIONAL stub in production: it must not run until cleared. */
export class AutoDetectAdapter implements PalmLineDetector {
  readonly id = "onnx:palm-line-reader";
  readonly provenance = "AUTOMATICALLY_DETECTED" as const;
  constructor(private readonly enabled = false) {}
  detect(): Partial<Record<LineId, LineObservation>> {
    if (!this.enabled) throw new Error(`AutoDetectAdapter is disabled: ${PALM_LINE_READER.productionGate}`);
    // Real inference happens in the browser (ONNX Runtime Web) once cleared; this backend stub never decodes images.
    throw new Error("AutoDetectAdapter.detect() must be driven by the browser Engine-A ONNX pipeline, not the backend.");
  }
}

/** Converts user-confirmed traced polylines into DETECTED/USER_TRACED line observations (characteristics are
 *  filled by the frontend tracing measurer; this is the backend-side contract shape). */
export class UserTracingAdapter implements PalmLineDetector {
  readonly id = "user-tracing";
  readonly provenance = "USER_TRACED" as const;
  detect(input: DetectorImage): Partial<Record<LineId, LineObservation>> {
    const out: Partial<Record<LineId, LineObservation>> = {};
    for (const [id, path] of Object.entries(input.tracedPaths ?? {})) {
      if (path && path.length >= 2) out[id as LineId] = { status: "DETECTED", provenance: "USER_TRACED", path };
    }
    return out;
  }
}
