// Client-side check that a profile photo contains exactly one human face.
// Runs in the browser with MediaPipe FaceDetector (WASM); the photo is not sent anywhere for this.
// The module + model are fetched lazily on first use.

const WASM_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.17/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let detectorPromise: Promise<any> | null = null;

async function loadDetector() {
  const { FilesetResolver, FaceDetector } = await import("@mediapipe/tasks-vision");
  const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
  const make = (delegate: "GPU" | "CPU") =>
    FaceDetector.createFromOptions(vision, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: "IMAGE",
      minDetectionConfidence: 0.6,
    });
  return make("GPU").catch(() => make("CPU"));
}

export type FaceCheckResult = { ok: true } | { ok: false; reason: string };

/** Resolves ok only when exactly one reasonably large, confident face is found. */
export async function checkProfilePhotoFace(file: File): Promise<FaceCheckResult> {
  let bitmap: ImageBitmap | null = null;
  try {
    detectorPromise ??= loadDetector().catch((e) => {
      detectorPromise = null;
      throw e;
    });
    const detector = await detectorPromise;
    bitmap = await createImageBitmap(file);
    const { detections } = detector.detect(bitmap);
    const faces = (detections as { boundingBox?: { width: number } }[]).filter((d) => d.boundingBox);
    if (faces.length === 0) {
      return { ok: false, reason: "No face found in this photo. Please upload a clear photo of your face." };
    }
    if (faces.length > 1) {
      return { ok: false, reason: "More than one face found. Please upload a photo of only yourself." };
    }
    if (faces[0].boundingBox!.width / bitmap.width < 0.12) {
      return { ok: false, reason: "Your face is too small in this photo. Please upload a closer photo." };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "Couldn't verify the photo right now. Check your connection and try again." };
  } finally {
    bitmap?.close();
  }
}
