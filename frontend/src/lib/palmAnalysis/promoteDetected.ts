// Promote user-accepted auto-detected palm lines to definitive evidence.
//
// WHY: the auto-detector (creaseDetector.ts) deliberately caps its confidence below the engine's 0.6
// evidence gate (isDefinitiveEvidence), so raw AUTOMATICALLY_DETECTED lines never yield interpretations.
// The directive's sanctioned escape hatch is an EXPLICIT user confirmation. When the user accepts the
// detected lines (clicks Generate), we treat that as the confirmation: derive length/shape/direction from
// each detected path via the existing measureTrace, mark the line USER_CONFIRMED, and drop the now-forbidden
// confidence. The unchanged engine then interprets it. Only status === "DETECTED" + AUTOMATICALLY_DETECTED
// lines are promoted; UNCERTAIN and already-confirmed/traced lines pass through untouched.
import { measureTrace } from "./tracing";
import type { LineId, PalmObservation } from "../../../../backend/src/modules/palmistry/observation";

export function promoteDetectedLines(
  lines: PalmObservation["lines"],
  palmAspect: number,
): PalmObservation["lines"] {
  const out: PalmObservation["lines"] = {};
  for (const [key, line] of Object.entries(lines)) {
    const id = key as LineId;
    if (!line || line.status !== "DETECTED" || line.provenance !== "AUTOMATICALLY_DETECTED" || !line.path) {
      out[id] = line;
      continue;
    }
    try {
      const m = measureTrace(line.path, palmAspect);
      const characteristics: NonNullable<typeof line.characteristics> = { length: m.length, shape: m.shape };
      if (id === "head") characteristics.direction = m.direction; // direction is only interpreted for the head line
      out[id] = { status: "DETECTED", provenance: "USER_CONFIRMED", path: line.path, characteristics };
    } catch {
      out[id] = line; // unmeasurable path → leave as the original auto-detection, un-promoted
    }
  }
  return out;
}
