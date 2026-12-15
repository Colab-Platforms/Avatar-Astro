/**
 * Ratings on AI Guru replies. They do not train the model: they only nudge which passages are picked for later questions.
 */
export const FEEDBACK_REASONS = ["off-topic", "not-useful", "wrong"] as const;

export interface FeedbackInput {
  rating: 1 | -1;
  reason: (typeof FEEDBACK_REASONS)[number] | null;
  keys: string[];
  question: string | null;
  reply: string | null;
}

const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, 2000) : null);

/** The request body, or an error message. */
export function parseFeedback(body: any): FeedbackInput | string {
  if (body?.rating !== 1 && body?.rating !== -1) return "rating must be 1 or -1.";
  const down = body.rating === -1;
  return {
    rating: body.rating,
    reason: down && FEEDBACK_REASONS.includes(body.reason) ? body.reason : null,
    keys: Array.isArray(body.keys) ? [...new Set<string>(body.keys.filter((k: unknown): k is string => typeof k === "string" && /^[a-z0-9-]{1,80}$/.test(k)))].slice(0, 6) : [],
    // Message text is only ever stored with a thumbs down that the user chose to send it with.
    question: down ? text(body.question) : null,
    reply: down ? text(body.reply) : null,
  };
}

export const MIN_RATERS = 5;
export const MAX_BOOST = 0.03;

/**
 * A small score change per passage, from -MAX_BOOST to +MAX_BOOST. Each user counts once per passage (their latest
 * rating), and a passage is left alone until MIN_RATERS users have rated it. `rows` are oldest first.
 */
export function passageBoosts(rows: { userId: string; rating: number; keys: string[] }[]): Map<string, number> {
  const votes = new Map<string, Map<string, number>>();
  for (const row of rows) {
    for (const key of row.keys) {
      if (!votes.has(key)) votes.set(key, new Map());
      votes.get(key)!.set(row.userId, row.rating);
    }
  }
  const out = new Map<string, number>();
  for (const [key, byUser] of votes) {
    if (byUser.size < MIN_RATERS) continue;
    const average = [...byUser.values()].reduce((a, b) => a + b, 0) / byUser.size;
    out.set(key, average * MAX_BOOST);
  }
  return out;
}
