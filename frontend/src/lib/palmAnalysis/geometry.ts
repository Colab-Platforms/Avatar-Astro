import type { HandLandmarks, HandType, PalmGeometry, Point } from "./types";
import type { TracePoint } from "./tracing";

export const SQUARE_PALM_MIN = 0.85;
export const LONG_FINGERS_MIN = 0.78;

export type MeasuredPalmGeometry = Omit<PalmGeometry, "dominance">;

const subtract = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function measureLandmarkGeometry(
  landmarks: HandLandmarks, palmLength: number, palmWidth: number,
): MeasuredPalmGeometry {
  const fingerLengthRatios = {
    index: distance(landmarks.index[0], landmarks.index[3]) / palmLength,
    middle: distance(landmarks.middle[0], landmarks.middle[3]) / palmLength,
    ring: distance(landmarks.ring[0], landmarks.ring[3]) / palmLength,
    pinky: distance(landmarks.pinky[0], landmarks.pinky[3]) / palmLength,
  };
  const { index, middle, ring, pinky } = fingerLengthRatios;
  const squarePalm = palmWidth / palmLength >= SQUARE_PALM_MIN;
  const longFingers = (index + middle + ring + pinky) / 4 >= LONG_FINGERS_MIN;
  const handType: HandType = squarePalm
    ? (longFingers ? "Air" : "Earth")
    : (longFingers ? "Water" : "Fire");
  const thumb = subtract(landmarks.thumb[3], landmarks.thumb[1]);
  const width = subtract(landmarks.pinky[0], landmarks.thumb[0]);
  const magnitudes = Math.hypot(thumb.x, thumb.y) * Math.hypot(width.x, width.y);
  const cosine = magnitudes > 0 ? Math.min(1, Math.abs(dot(thumb, width)) / magnitudes) : 0;
  return {
    handType,
    thumbAngleDeg: Math.acos(cosine) * 180 / Math.PI,
    fingerLengthRatios,
    palmWidthToLengthRatio: palmWidth / palmLength,
  };
}

export interface PalmFrame {
  geometry: MeasuredPalmGeometry;
  toPalm(point: Point): TracePoint;
  toPhoto(point: TracePoint): Point;
}

/** Both transforms use the same pixel-space basis, even on rotated or non-square images. */
export function buildPalmFrame(hand: HandLandmarks, width: number, height: number): PalmFrame {
  const pixel = ({ x, y }: Point): Point => ({ x: x * width, y: y * height });
  const fingers = (points: HandLandmarks["thumb"]) => points.map(pixel) as typeof points;
  const landmarks: HandLandmarks = {
    ...hand,
    wrist: pixel(hand.wrist),
    thumb: fingers(hand.thumb),
    index: fingers(hand.index),
    middle: fingers(hand.middle),
    ring: fingers(hand.ring),
    pinky: fingers(hand.pinky),
  };
  const { wrist, middle, thumb, index, pinky } = landmarks;
  const up = subtract(middle[0], wrist);
  const length = Math.hypot(up.x, up.y);
  const ux = up.x / length;
  const uy = up.y / length;
  const across = { x: -uy, y: ux };
  if (dot(across, subtract(pinky[0], index[0])) < 0) {
    across.x *= -1;
    across.y *= -1;
  }
  const start = Math.min(dot(across, subtract(thumb[0], wrist)), dot(across, subtract(index[0], wrist)));
  const end = dot(across, subtract(pinky[0], wrist));
  const palmWidth = end - start;
  if (!Number.isFinite(palmWidth / length) || palmWidth / length < 0.3 || palmWidth / length > 2) {
    throw new Error("Unusable palm frame");
  }
  return {
    geometry: measureLandmarkGeometry(landmarks, length, palmWidth),
    toPalm(point) {
      const rel = subtract(pixel(point), wrist);
      return { u: (rel.x * ux + rel.y * uy) / length, v: (dot(rel, across) - start) / palmWidth };
    },
    toPhoto({ u, v }) {
      const offset = v * palmWidth + start;
      return { x: (wrist.x + ux * u * length + across.x * offset) / width,
        y: (wrist.y + uy * u * length + across.y * offset) / height };
    },
  };
}
