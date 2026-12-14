/**
 * Search by meaning finds passages on a similar topic, not necessarily passages that answer the question. A second model
 * call reads the candidates and says which ones speak to it directly. It only chooses among keys it was given, so it can
 * reorder or drop passages but never add or rewrite one.
 */
export interface Candidate {
  key: string;
  meaning: string;
  translation?: string | null;
}

export interface Judged {
  /** Keys whose own words address the question, best first. */
  direct: string[];
  /** Keys on a nearby idea only, best first. */
  related: string[];
}

const SYSTEM = `You check which scripture passages really answer a person's question. The question may be in any language; if it holds several messages, the last one matters most.
"direct": the passage's own words are about the same problem or behaviour that is asked about, even when an old translation uses other words for it.
"related": only a nearby or general idea (for example devotion or the self in general, when the question is about one particular fault).
Judge by what the passage says, not by shared words. Leave out passages that are neither. Do not force a "direct" choice: an empty list is a good answer.
Return only JSON: {"direct":["key"],"related":["key"]}, best first, at most 3 keys in each.`;

export const judgeMessages = (question: string, candidates: Candidate[]) => [
  { role: "system" as const, content: SYSTEM },
  {
    role: "user" as const,
    content: `Question: ${question}\n\nPassages:\n${candidates.map((c) => `[${c.key}] ${(c.translation ?? c.meaning).replace(/\s+/g, " ").slice(0, 400)}`).join("\n")}`,
  },
];

/** The judge's choice, limited to the keys it was shown; null when the reply cannot be read. */
export function parseJudged(raw: string, keys: string[]): Judged | null {
  let body: any;
  try {
    body = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
  if (!Array.isArray(body?.direct) || !Array.isArray(body?.related)) return null;
  const known = new Set(keys);
  const pick = (list: unknown[], taken: string[] = []) =>
    [...new Set(list.map((k) => String(k).replace(/^\[|\]$/g, "")))].filter((k) => known.has(k) && !taken.includes(k)).slice(0, 3);
  const direct = pick(body.direct);
  return { direct, related: pick(body.related, direct) };
}
