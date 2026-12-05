import { API_BASE_URL } from "@/lib/api";
import { authedFetch } from "@/lib/authedFetch";
import { MAX_VERSES, type Grounding, type VerifiedVerse } from "@/lib/guruScripture";

/** Replaces a built-in verse's text with the published, reviewed version when one exists. */
export async function withPublishedVerse<T extends { id: string; devanagari: string; transliteration: string; meaning: string; context: string }>(verse: T): Promise<T> {
  try {
    const res = await authedFetch(`${API_BASE_URL}/knowledge/entries/${encodeURIComponent(verse.id)}`, { signal: AbortSignal.timeout?.(3000) });
    const data = await res.json();
    const e = res.ok && data?.success ? data.data : null;
    if (!e) return verse;
    return { ...verse, devanagari: e.originalText ?? verse.devanagari, transliteration: e.transliteration ?? verse.transliteration, meaning: e.meaning ?? verse.meaning, context: e.note ?? verse.context };
  } catch {
    return verse;
  }
}

interface Hit { key: string; type: string; title: string; citation: string | null; meaning: string; note: string | null }

/**
 * Prefers published knowledge base entries over the built-in lists. When nothing is published for the question,
 * or the service cannot be reached, the grounding is returned unchanged.
 */
export async function withKnowledge(question: string, base: Grounding): Promise<Grounding> {
  try {
    const res = await authedFetch(`${API_BASE_URL}/knowledge/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout?.(3000), // missing in older browsers and in jsdom
      body: JSON.stringify({ query: question, types: ["PASSAGE", "STORY"], limit: 5 }),
    });
    const data = await res.json();
    if (!res.ok || !data?.success || !Array.isArray(data.data)) return base;
    const hits = data.data as Hit[];
    const verses: VerifiedVerse[] = [];
    for (const h of hits) {
      // Only Gita verses: the reply checker recognises their "chapter.verse" references.
      const m = h.type === "PASSAGE" ? /bhagavad gita, (chapter (\d+), verse (\d+))/i.exec(h.citation ?? "") : null;
      if (m && verses.length < MAX_VERSES) verses.push({ id: h.key, reference: m[1], key: `${m[2]}.${m[3]}`, meaning: h.meaning, context: h.note ?? "", themes: [] });
    }
    const story = hits.find((h) => h.type === "STORY");
    return {
      ...base,
      verses: verses.length ? verses : base.verses,
      story: story ? { id: story.key, title: story.title, summary: story.meaning, lesson: story.note ?? "", cues: [] } : base.story,
    };
  } catch {
    return base;
  }
}

async function search(body: Record<string, unknown>): Promise<(Hit & { factKey?: string | null })[]> {
  try {
    const res = await authedFetch(`${API_BASE_URL}/knowledge/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout?.(3000),
      body: JSON.stringify(body),
    });
    const data = await res.json();
    return res.ok && data?.success && Array.isArray(data.data) ? data.data : [];
  } catch {
    return [];
  }
}

/** One published verse on the subject of a question, or null. The app shows it as stored; no model writes it. */
export async function relatedVerse(question: string, lang: string): Promise<{ citation: string; meaning: string } | null> {
  const hit = (await search({ query: question, lang, types: ["PASSAGE"], limit: 1 }))[0];
  return hit?.citation ? { citation: hit.citation, meaning: hit.meaning } : null;
}

/** Reviewed wording for chart facts (at most five), keyed by fact. Facts without a published rule are absent. */
export async function publishedRules(factKeys: string[], lang: string): Promise<Record<string, string>> {
  if (!factKeys.length) return {};
  const hits = await search({ query: "kundali", lang, types: ["ASTRO_RULE"], factKeys, limit: 5 });
  return Object.fromEntries(hits.filter((h) => h.factKey && h.meaning).map((h) => [h.factKey as string, h.meaning]));
}
