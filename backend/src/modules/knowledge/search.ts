import { classifyThemes, type ThemeId } from "./themes.js";
import type { KbType } from "./knowledge.rules.js";

export interface SearchableEntry {
  key: string;
  type: string;
  themes: string[];
  factKey: string | null;
}

/**
 * Ranks entries for a question. An entry is returned only if it shares a theme with the question or applies to
 * one of the computed chart facts; chart-fact matches come first. Nothing is returned when nothing fits.
 */
export function rankEntries<T extends SearchableEntry>(entries: T[], query: string, factKeys: string[] = [], limit = 3): T[] {
  const themes: ThemeId[] = classifyThemes(query);
  const facts = new Set(factKeys);
  return entries
    .map((e) => {
      const fact = e.factKey && facts.has(e.factKey) ? 100 : 0;
      // Earlier themes matched the question more strongly, so they weigh more.
      const theme = themes.reduce((sum, t, i) => sum + (e.themes.includes(t) ? themes.length - i : 0), 0);
      // An astrology rule is only valid for its own computed fact, never because of a shared theme.
      const score = e.type === ("ASTRO_RULE" satisfies KbType) ? fact : fact + theme;
      return { e, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.e.key.localeCompare(b.e.key))
    .slice(0, limit)
    .map((x) => x.e);
}

export const cosine = (a: number[], b: number[]): number => {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
};

/**
 * Chart-fact rules first, then entries close in meaning to the question (never below `minimum`), then theme matches.
 * Astrology rules are never chosen by similarity: they are valid only for their own computed fact.
 */
export function rankHybrid<T extends SearchableEntry & { embedding: number[]; embeddingModel: string | null }>(
  entries: T[], query: string, vector: number[] | null, model: string, minimum: number, factKeys: string[] = [], limit = 3,
): T[] {
  const byTheme = rankEntries(entries, query, factKeys, limit);
  if (!vector) return byTheme;
  const near = entries
    .filter((e) => e.type !== ("ASTRO_RULE" satisfies KbType) && e.embeddingModel === model)
    .map((e) => ({ e, score: cosine(vector, e.embedding) }))
    .filter((x) => x.score >= minimum)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.e);
  const facts = byTheme.filter((e) => e.factKey && factKeys.includes(e.factKey));
  return [...new Set([...facts, ...near, ...byTheme])].slice(0, limit);
}
