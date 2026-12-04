/**
 * ASTRO-CP5A — Production PalmObservation contract + backend validation.
 *
 * This is the AUTHORITATIVE, versioned contract between Engine A (browser observation/CV, client-side) and
 * Engine B (deterministic knowledge, this module). Browser-produced observations are CLIENT DATA: the backend
 * re-validates schema/bounds/enums/internal consistency here. Schema validity does NOT prove the data came
 * from a real photograph (directive §20) — it only guarantees a well-formed, bounded, self-consistent object.
 *
 * Provenance and confidence are SEPARATE axes (directive §4.7): provenance = how the observation was obtained;
 * confidence = an empirically-justified detector score (only meaningful for AUTOMATICALLY_DETECTED).
 */

import { measurePath } from "./measure.js";

export const OBSERVATION_SCHEMA_VERSION = "palm-obs@1.0.0";

export type Provenance =
  | "AUTOMATICALLY_DETECTED" | "USER_CONFIRMED" | "USER_TRACED" | "EXPERT_CONFIRMED"
  | "UNCERTAIN" | "NOT_VISIBLE" | "NOT_SUPPORTED";

export type LineId = "heart" | "head" | "life" | "fate";
export type HandType = "Earth" | "Air" | "Fire" | "Water";
export type School = "western-classical" | "indian-samudrika";

/** Discrete, source-matchable characteristics. All optional: absent = not measured (never fabricate). */
export interface LineCharacteristics {
  length?: "short" | "average" | "long";
  shape?: "straight" | "curved" | "wavy";
  direction?: "across" | "sloping";              // head line: toward Mars (across) vs Moon (sloping)
  originWithLife?: "joined" | "separated";        // head line vs life line at origin
  terminationRegion?: "Jupiter" | "Saturn" | "between" | "Mars" | "other";
  originRegion?: "wrist" | "life" | "moon" | "other";     // fate line start region
  continuity?: "continuous" | "broken" | "chained";
  branching?: "none" | "forked-end" | "branched";
  sweep?: "narrow" | "moderate" | "wide";          // life line: how far it curves out into the palm
  /** Reserved for a genuinely-observed merged head+heart transverse crease (Simian). Engine A does NOT
   *  produce this yet; rules depending on it stay inactive-unsupported until real detection exists. */
  mergedHeadHeart?: boolean;
}

export interface LineObservation {
  /** DETECTED only when there is real image/user evidence; UNCERTAIN when evidence is weak. */
  status: "DETECTED" | "UNCERTAIN" | "NOT_VISIBLE" | "NOT_SUPPORTED";
  provenance: Provenance;
  /** Empirically-justified detector score in [0,1]; REQUIRED for AUTOMATICALLY_DETECTED, forbidden otherwise. */
  confidence?: number;
  characteristics?: LineCharacteristics;
  /** Normalized polyline (palm-frame u,v in [0,1]); present for detected/traced lines; used only for overlays. */
  path?: { u: number; v: number }[];
  limitations?: string[];
}

export interface PalmObservation {
  schemaVersion: string;
  /** Which hand is in the photo (geometry-derived). NOT the person's dominant hand. */
  handedness: "Left" | "Right";
  /** The person's dominant hand — MUST be supplied explicitly (never inferred from handedness, §22 #4). */
  handDominance?: "Left" | "Right";
  handType?: HandType;
  /** Reliable geometric measurements (finger ratios, thumb angle, palm ratio) — Engine A fills these. */
  geometry?: { thumbAngleDeg?: number; palmWidthToLengthRatio?: number; fingerLengthRatios?: Record<string, number> };
  lines: Partial<Record<LineId, LineObservation>>;
  schools?: School[];
  /** Mount prominence is NOT measurable from a 2-D photo; only anatomical region positions may be reported. */
  mountsSupported: false;
  imageQuality?: { ok: boolean; issues?: string[] };
}

export interface ValidationResult { ok: boolean; errors: string[]; warnings: string[]; value?: PalmObservation; }

const LINE_IDS: LineId[] = ["heart", "head", "life", "fate"];
const PROV: Provenance[] = ["AUTOMATICALLY_DETECTED", "USER_CONFIRMED", "USER_TRACED", "EXPERT_CONFIRMED", "UNCERTAIN", "NOT_VISIBLE", "NOT_SUPPORTED"];
const DETECTED_PROV = ["AUTOMATICALLY_DETECTED", "USER_CONFIRMED", "USER_TRACED", "EXPERT_CONFIRMED"];
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const inRange = (v: unknown, lo: number, hi: number): v is number => isNum(v) && v >= lo && v <= hi;
const CHAR_ENUMS: Record<string, readonly string[]> = {
  length: ["short", "average", "long"], shape: ["straight", "curved", "wavy"], direction: ["across", "sloping"],
  originWithLife: ["joined", "separated"], terminationRegion: ["Jupiter", "Saturn", "between", "Mars", "other"],
  originRegion: ["wrist", "life", "moon", "other"],
  continuity: ["continuous", "broken", "chained"], branching: ["none", "forked-end", "branched"], sweep: ["narrow", "moderate", "wide"],
};
const MEASURED_FROM_PATH = ["length", "shape", "direction"]; // recomputed from path; never trusted from client when a path exists

const MAX_LINES = 4, MAX_PATH = 400, MAX_ISSUES = 12, MAX_LIMITATIONS = 20, MAX_RATIO_KEYS = 8;

/**
 * STRICT runtime validation (master req §4). CONSTRUCTS a fresh, allow-listed PalmObservation — it never
 * returns the raw client object, never throws, caps array sizes, validates every enum/number, enforces
 * status/provenance/confidence consistency, and (when a path is present) RECOMPUTES length/shape/direction
 * from the coordinates, overriding any conflicting client label (recorded as a warning). Unverifiable discrete
 * facts (originWithLife/terminationRegion/sweep/continuity/branching) keep their client-reported value with
 * provenance preserved. Schema validity does NOT prove the data came from a real photo.
 */
export function validateObservation(raw: unknown): ValidationResult {
  const errors: string[] = []; const warnings: string[] = [];
  try {
    const o = raw as any;
    if (!o || typeof o !== "object" || Array.isArray(o)) return { ok: false, errors: ["observation must be an object"], warnings };
    if (o.schemaVersion !== OBSERVATION_SCHEMA_VERSION) errors.push(`schemaVersion must be ${OBSERVATION_SCHEMA_VERSION}`);
    if (o.handedness !== "Left" && o.handedness !== "Right") errors.push("handedness must be Left|Right");
    if (o.handDominance !== undefined && o.handDominance !== "Left" && o.handDominance !== "Right") errors.push("handDominance must be Left|Right when present");
    if (o.handType !== undefined && !["Earth", "Air", "Fire", "Water"].includes(o.handType)) errors.push("handType invalid");
    if (o.mountsSupported !== false) errors.push("mountsSupported must be false (mount prominence is not measurable from a 2-D photo)");

    // geometry (optional, bounded)
    let geometry: PalmObservation["geometry"];
    if (o.geometry !== undefined) {
      if (typeof o.geometry !== "object" || o.geometry === null) errors.push("geometry must be an object");
      else {
        const g = o.geometry;
        if (g.thumbAngleDeg !== undefined && !inRange(g.thumbAngleDeg, 0, 90)) errors.push("geometry.thumbAngleDeg must be 0..90");
        if (g.palmWidthToLengthRatio !== undefined && !inRange(g.palmWidthToLengthRatio, 0.3, 2)) errors.push("geometry.palmWidthToLengthRatio out of range");
        if (g.fingerLengthRatios !== undefined) {
          if (typeof g.fingerLengthRatios !== "object" || Object.keys(g.fingerLengthRatios).length > MAX_RATIO_KEYS) errors.push("geometry.fingerLengthRatios invalid/too large");
          else for (const [k, v] of Object.entries(g.fingerLengthRatios)) if (!inRange(v, 0, 2)) errors.push(`fingerLengthRatios.${k} out of range`);
        }
        geometry = { thumbAngleDeg: g.thumbAngleDeg, palmWidthToLengthRatio: g.palmWidthToLengthRatio, fingerLengthRatios: g.fingerLengthRatios };
      }
    }
    const palmAspect = isNum(geometry?.palmWidthToLengthRatio) ? geometry!.palmWidthToLengthRatio! : 1;

    // lines
    const outLines: Partial<Record<LineId, LineObservation>> = {};
    if (!o.lines || typeof o.lines !== "object") errors.push("lines object required");
    else {
      const entries = Object.entries(o.lines);
      if (entries.length > MAX_LINES) errors.push("too many lines");
      for (const [id, lnRaw] of entries) {
        if (!LINE_IDS.includes(id as LineId)) { errors.push(`unknown line '${id}'`); continue; }
        const l = lnRaw as any;
        if (!l || typeof l !== "object") { errors.push(`${id} must be an object`); continue; }
        if (!["DETECTED", "UNCERTAIN", "NOT_VISIBLE", "NOT_SUPPORTED"].includes(l.status)) { errors.push(`${id}.status invalid`); continue; }
        if (!PROV.includes(l.provenance)) { errors.push(`${id}.provenance invalid`); continue; }
        if (l.status === "DETECTED" && !DETECTED_PROV.includes(l.provenance)) errors.push(`${id}: DETECTED needs detected/confirmed/traced/expert provenance`);
        if (l.status === "NOT_VISIBLE" && l.provenance !== "NOT_VISIBLE") errors.push(`${id}: NOT_VISIBLE needs NOT_VISIBLE provenance`);
        if (l.status === "NOT_SUPPORTED" && l.provenance !== "NOT_SUPPORTED") errors.push(`${id}: NOT_SUPPORTED needs NOT_SUPPORTED provenance`);
        // confidence (only for AUTOMATICALLY_DETECTED)
        let confidence: number | undefined;
        if (l.provenance === "AUTOMATICALLY_DETECTED") {
          if (!inRange(l.confidence, 0, 1)) errors.push(`${id}.confidence required in [0,1] for AUTOMATICALLY_DETECTED`);
          else confidence = l.confidence;
        } else if (l.confidence !== undefined) errors.push(`${id}.confidence forbidden unless AUTOMATICALLY_DETECTED (provenance != confidence)`);

        // characteristics (allow-listed enums)
        const chars: LineCharacteristics = {};
        if (l.characteristics !== undefined) {
          if (typeof l.characteristics !== "object" || l.characteristics === null) errors.push(`${id}.characteristics must be an object`);
          else for (const [k, v] of Object.entries(l.characteristics)) {
            if (k === "mergedHeadHeart") { if (typeof v !== "boolean") errors.push(`${id}.characteristics.mergedHeadHeart must be boolean`); else (chars as any)[k] = v; continue; }
            if (!CHAR_ENUMS[k]) { warnings.push(`${id}.characteristics.${k} ignored (unknown field)`); continue; }
            if (!CHAR_ENUMS[k].includes(v as string)) errors.push(`${id}.characteristics.${k} invalid value`);
            else (chars as any)[k] = v;
          }
        }
        // path validation + RECOMPUTE path-derived chars (override client labels)
        let path: { u: number; v: number }[] | undefined;
        if (l.path !== undefined) {
          const m = measurePath(l.path, palmAspect);
          if (m.ok === false) errors.push(`${id}.path invalid: ${m.error}`);
          else {
            if (Array.isArray(l.path) && l.path.length > MAX_PATH) errors.push(`${id}.path too many points`);
            path = (l.path as any[]).map((p) => ({ u: p.u, v: p.v }));
            for (const f of MEASURED_FROM_PATH) {
              const recomputed = (m as any)[f];
              if (f === "direction" && id !== "head") continue; // direction only meaningful for head line
              if ((chars as any)[f] !== undefined && (chars as any)[f] !== recomputed) warnings.push(`${id}.${f} client='${(chars as any)[f]}' overridden by recomputed='${recomputed}'`);
              (chars as any)[f] = recomputed;
            }
          }
        }
        // limitations
        let limitations: string[] | undefined;
        if (l.limitations !== undefined) {
          if (!Array.isArray(l.limitations) || l.limitations.length > MAX_LIMITATIONS || l.limitations.some((x: unknown) => typeof x !== "string")) errors.push(`${id}.limitations invalid`);
          else limitations = l.limitations.map((s: string) => s.slice(0, 300));
        }
        outLines[id as LineId] = { status: l.status, provenance: l.provenance, ...(confidence !== undefined ? { confidence } : {}), ...(Object.keys(chars).length ? { characteristics: chars } : {}), ...(path ? { path } : {}), ...(limitations ? { limitations } : {}) };
      }
    }

    // schools
    let schools: School[] | undefined;
    if (o.schools !== undefined) {
      if (!Array.isArray(o.schools) || o.schools.length > 2 || o.schools.some((s: string) => !["western-classical", "indian-samudrika"].includes(s))) errors.push("schools invalid");
      else schools = [...new Set(o.schools)] as School[];
    }
    // image quality
    let imageQuality: PalmObservation["imageQuality"];
    if (o.imageQuality !== undefined) {
      if (typeof o.imageQuality !== "object" || o.imageQuality === null || typeof o.imageQuality.ok !== "boolean") errors.push("imageQuality.ok must be boolean");
      else {
        if (o.imageQuality.issues !== undefined && (!Array.isArray(o.imageQuality.issues) || o.imageQuality.issues.length > MAX_ISSUES || o.imageQuality.issues.some((x: unknown) => typeof x !== "string"))) errors.push("imageQuality.issues invalid");
        imageQuality = { ok: o.imageQuality.ok, ...(Array.isArray(o.imageQuality.issues) ? { issues: o.imageQuality.issues.map((s: string) => s.slice(0, 120)) } : {}) };
      }
    }

    if (errors.length) return { ok: false, errors, warnings };
    const value: PalmObservation = {
      schemaVersion: OBSERVATION_SCHEMA_VERSION, handedness: o.handedness,
      ...(o.handDominance ? { handDominance: o.handDominance } : {}), ...(o.handType ? { handType: o.handType } : {}),
      ...(geometry ? { geometry } : {}), lines: outLines, ...(schools ? { schools } : {}), mountsSupported: false,
      ...(imageQuality ? { imageQuality } : {}),
    };
    return { ok: true, errors: [], warnings, value };
  } catch (err) {
    return { ok: false, errors: [`validation crashed safely: ${(err as Error)?.message ?? "unknown"}`], warnings };
  }
}

/** A line counts as usable EVIDENCE for a definitive interpretation only when detected/confirmed AND, for
 *  automatic detection, confidence clears the bar. UNCERTAIN/NOT_VISIBLE/NOT_SUPPORTED never are. (directive §9.1) */
export function isDefinitiveEvidence(l: LineObservation | undefined, minConfidence: number): boolean {
  if (!l || l.status !== "DETECTED") return false;
  if (l.provenance === "AUTOMATICALLY_DETECTED") return isNum(l.confidence) && l.confidence >= minConfidence;
  return ["USER_CONFIRMED", "USER_TRACED", "EXPERT_CONFIRMED"].includes(l.provenance);
}
