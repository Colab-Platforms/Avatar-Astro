// ─── Palm Analysis Engine (default implementation) ────────────────────────────
// Real browser-local MediaPipe landmarks and canvas image quality checks.

import i18n from "@/i18n";
import type {
  HandLandmarks, ImageQualityCheck, PalmAnalysisEngine, PreprocessedImage,
} from "./types";
import { detectHandLandmarks, ensureHandLandmarker } from "./handLandmarkDetector";
import { computeBlurScore, isTooBlurry, isHandTooSmall, landmarksBoundingBox, preprocessPalmImage } from "./imagePreprocessing";

class DefaultPalmAnalysisEngine implements PalmAnalysisEngine {
  async ensureReady(onProgress?: (pct: number) => void): Promise<void> {
    await ensureHandLandmarker(onProgress);
  }

  async checkQuality(
    source: HTMLImageElement | HTMLCanvasElement,
    onProgress?: (pct: number) => void,
  ): Promise<ImageQualityCheck & { landmarks: HandLandmarks | null }> {
    const blurScore = computeBlurScore(source);
    const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    if (Math.min(width, height) < 320) {
      return { ok: false, issue: "low_resolution", message: i18n.t("palm.standard.lowResolution"), blurScore, landmarks: null };
    }
    if (isTooBlurry(blurScore)) {
      return { ok: false, issue: "too_blurry", message: i18n.t("palm.quality.blurry"), blurScore, landmarks: null };
    }
    const hands = await detectHandLandmarks(source, onProgress);
    if (hands.length > 1) {
      return { ok: false, issue: "multiple_hands", message: i18n.t("palm.standard.multipleHands"), blurScore, landmarks: null };
    }
    const [landmarks] = hands;

    if (!landmarks) {
      return { ok: false, issue: "no_hand_detected", message: i18n.t("palm.quality.noHand"), blurScore, landmarks: null };
    }
    if (landmarks.handednessCertain === false) {
      return { ok: false, issue: "low_confidence", message: i18n.t("palm.quality.handednessUnsure"), blurScore, landmarks };
    }
    const box = landmarksBoundingBox(landmarks);
    if (box.minX <= 0.01 || box.minY <= 0.01 || box.maxX >= 0.99 || box.maxY >= 0.99) {
      return { ok: false, issue: "cropped_hand", message: i18n.t("palm.standard.croppedHand"), blurScore, landmarks };
    }
    if (isHandTooSmall(landmarks)) {
      return { ok: false, issue: "hand_too_small", message: i18n.t("palm.quality.tooSmall"), blurScore, landmarks };
    }
    return { ok: true, blurScore, landmarks };
  }

  async preprocess(source: HTMLImageElement | HTMLCanvasElement, landmarks: HandLandmarks): Promise<PreprocessedImage> {
    if (!(source instanceof HTMLImageElement)) {
      // Camera frames arrive as canvases already; wrap for the shared pipeline.
      const dataUrl = source.toDataURL("image/jpeg", 0.95);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error(i18n.t("palm.errors.frameLoad")));
        img.src = dataUrl;
      });
      return preprocessPalmImage(img, landmarks, true);
    }
    return preprocessPalmImage(source, landmarks, true);
  }
}

export const defaultPalmAnalysisEngine: PalmAnalysisEngine = new DefaultPalmAnalysisEngine();

export * from "./types";
