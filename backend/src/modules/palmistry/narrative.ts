/**
 * Palmistry AI-narrative support: a pure, deterministic prompt builder + a strict response validator.
 * NO network, NO provider call, NO DB — so both are unit-testable. The route calls these around the
 * single LLM request.
 *
 * Grounding + safety (design §"Safety leash"): the prompt feeds the AI ONLY the items the deterministic
 * engine produced plus the report's own limitations, and instructs it to rephrase — never to add a line,
 * characteristic, or claim the rules did not make, and never to assert health, lifespan, medical, or
 * guaranteed-future outcomes.
 */
import type { StandardReport } from "./report.js";

export interface PalmNarrative {
  overview: string;
  sections: { title: string; body: string }[];
  closing: string;
}

export function buildNarrativePrompt(report: StandardReport): string {
  const items = report.sections.flatMap((s) => s.items.map((i) => `- [${s.category}] ${i.text} (source: ${i.source})`));
  const findings = items.length ? items.join("\n") : "- (no definitive line interpretations were produced)";
  const limitations = report.limitations.map((l) => `- ${l}`).join("\n");

  return `You are a warm, articulate palmistry writer producing a short, readable reading for the user.

You are given the ONLY interpretations a deterministic rule engine derived from the user's palm. Rewrite and
connect THESE findings into flowing, encouraging prose. Do not add any line, trait, number, or claim that is
not present below.

FINDINGS (use ONLY these):
${findings}

LIMITATIONS you must respect and reflect:
${limitations}

RULES:
- Use ONLY the findings above. Never invent lines, mounts, characteristics, or events.
- Phrase everything as reflection and possibility ("may", "tends to", "can suggest") — never a guarantee.
- Never make health, medical, lifespan, or guaranteed-future claims. Palmistry here is for reflection only.
- Write in simple, everyday language — short sentences, no jargon. Explain each point plainly, as if to a friend.
- Keep it concise and kind.

Respond ONLY with valid JSON (no markdown, no code fences) in EXACTLY this structure:
{
  "overview": "2-3 sentence warm opening grounded in the findings",
  "sections": [{ "title": "short theme title", "body": "2-4 sentences expanding one finding" }],
  "closing": "1-2 sentence reflective close"
}`;
}

/**
 * Whether the canned-narrative test seam may run. DEVELOPMENT-ONLY by construction: it is gated on
 * NODE_ENV === "development", so it can NEVER activate in production — not even when Palmistry is served
 * publicly via PALMISTRY_PUBLIC_ENABLED=1 (which would make the broader preview gate return true). This keeps
 * the money/LLM path real in production while letting DB-backed integration tests exercise billing offline.
 */
export function narrativeStubAllowed(env: NodeJS.ProcessEnv, stubHeader: unknown): boolean {
  return env.NODE_ENV === "development" && Boolean(stubHeader);
}

/** Strict validator: strips ```json fences, parses, and confirms the fixed PalmNarrative shape. */
export function parseNarrative(raw: string): { ok: true; value: PalmNarrative } | { ok: false } {
  const clean = raw.replace(/```json|```/g, "").trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(clean);
  } catch {
    return { ok: false };
  }
  if (typeof parsed !== "object" || parsed === null) return { ok: false };
  const p = parsed as Record<string, unknown>;
  if (typeof p.overview !== "string" || typeof p.closing !== "string" || !Array.isArray(p.sections)) return { ok: false };
  const sections: { title: string; body: string }[] = [];
  for (const s of p.sections) {
    if (typeof s !== "object" || s === null) return { ok: false };
    const sec = s as Record<string, unknown>;
    if (typeof sec.title !== "string" || typeof sec.body !== "string") return { ok: false };
    sections.push({ title: sec.title, body: sec.body });
  }
  return { ok: true, value: { overview: p.overview, sections, closing: p.closing } };
}
