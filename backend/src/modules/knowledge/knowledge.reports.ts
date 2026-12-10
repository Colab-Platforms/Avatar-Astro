export const REJECTION_FEATURES = ["guru", "karma"] as const;

/** A refused model reply to count, or null when unusable. Only a short reason code is accepted, never message text. */
export function parseRejection(body: unknown): { feature: (typeof REJECTION_FEATURES)[number]; reason: string } | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const feature = REJECTION_FEATURES.find((f) => f === b.feature);
  if (!feature || typeof b.reason !== "string" || !/^[a-z-]{1,40}$/.test(b.reason)) return null;
  return { feature, reason: b.reason };
}
