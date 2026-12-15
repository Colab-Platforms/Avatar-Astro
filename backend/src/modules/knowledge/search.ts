import { classifyThemes, type ThemeId } from "./themes.js";
import type { KbType } from "./knowledge.rules.js";

export interface SearchableEntry {
  key: string;
  type: string;
  themes: string[];
  factKey: string | null;
  sourceId?: string;
}

/** The most passages one book may supply to a question, so a large book cannot crowd out the others. */
export const MAX_PER_BOOK = 3;

/** How much a shared theme lifts a passage that is already close in meaning. Small, so unlabelled passages still compete. */
export const THEME_BOOST = 0.02;

/**
 * Ranks entries for a question. An entry is returned only if it shares a theme with the question or applies to
 * one of the computed chart facts; chart-fact matches come first. Nothing is returned when nothing fits.
 * Equal theme matches are ordered by `closeness` to the question when it is known.
 */
export function rankEntries<T extends SearchableEntry>(entries: T[], query: string, factKeys: string[] = [], limit = 3, closeness: (e: T) => number = () => 0): T[] {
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
    .sort((a, b) => b.score - a.score || closeness(b.e) - closeness(a.e) || a.e.key.localeCompare(b.e.key))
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
 * Chart-fact rules first, then entries close in meaning to the question (never below `minimum`; a shared theme only
 * lifts an entry that already passed). Theme matches alone are used
 * when nothing is close enough, or for entries that have no vector yet. No book supplies more than MAX_PER_BOOK entries.
 * Astrology rules are never chosen by similarity: they are valid only for their own computed fact.
 */
export function rankHybrid<T extends SearchableEntry & { embedding: number[]; embeddingModel: string | null }>(
  entries: T[], query: string, vector: number[] | null, model: string, minimum: number, factKeys: string[] = [], limit = 3,
  boosts: Map<string, number> = new Map(), maxPerBook = MAX_PER_BOOK,
): T[] {
  const comparable = (e: T) => !!vector && e.embeddingModel === model;
  const closeness = (e: T) => (comparable(e) ? cosine(vector!, e.embedding) : 0);
  const byTheme = rankEntries(entries, query, factKeys, entries.length, closeness);
  const themed = new Set(byTheme);
  const isFact = (e: T) => !!e.factKey && factKeys.includes(e.factKey);
  const near = entries
    .filter((e) => e.type !== ("ASTRO_RULE" satisfies KbType) && comparable(e))
    .map((e) => ({ e, score: closeness(e) }))
    // The cut-off is on closeness alone; themes and user ratings only reorder what already passed it.
    .filter((x) => x.score >= minimum)
    .map((x) => ({ e: x.e, score: x.score + (themed.has(x.e) ? THEME_BOOST : 0) + (boosts.get(x.e.key) ?? 0) }))
    .sort((a, b) => b.score - a.score)
    .map((x) => x.e);
  const filler = near.length ? byTheme.filter((e) => !comparable(e)) : byTheme;
  const perBook = new Map<string, number>();
  return [...new Set([...byTheme.filter(isFact), ...near, ...filler])]
    .filter((e) => {
      // Chart-fact rules are all wanted, however many come from one source.
      if (isFact(e) || !e.sourceId) return true;
      const used = perBook.get(e.sourceId) ?? 0;
      perBook.set(e.sourceId, used + 1);
      return used < maxPerBook;
    })
    .slice(0, limit);
}
