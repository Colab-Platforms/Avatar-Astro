/**
 * Text embeddings for knowledge search, through OpenRouter. Off unless KB_EMBEDDINGS=on, so nothing is spent or sent
 * to the provider by default. Every failure returns null and the caller falls back to theme search.
 */
const URL = "https://openrouter.ai/api/v1/embeddings";
const CACHE_LIMIT = 500;

// Read when used, because the environment file is loaded after this module is imported.
export const embeddingModel = (): string => process.env.KB_EMBEDDING_MODEL?.trim() || "qwen/qwen3-embedding-8b";
export const embeddingsOn = (): boolean => process.env.KB_EMBEDDINGS === "on" && !!process.env.OPENROUTER_API_KEY;

export async function embedTexts(texts: string[], timeoutMs = 20_000): Promise<number[][] | null> {
  if (!embeddingsOn() || !texts.length) return null;
  try {
    const res = await fetch(URL, {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` },
      body: JSON.stringify({ model: embeddingModel(), input: texts }),
    });
    const body: any = await res.json().catch(() => null);
    const rows = body?.data;
    if (!res.ok || !Array.isArray(rows) || rows.length !== texts.length) {
      console.error("Embedding request failed:", res.status);
      return null;
    }
    const vectors = [...rows].sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map((r) => r.embedding);
    return vectors.every((v) => Array.isArray(v) && v.length && v.every((n: unknown) => typeof n === "number")) ? vectors : null;
  } catch (err: any) {
    console.error("Embedding request failed:", err?.name);
    return null;
  }
}

const cache = new Map<string, number[]>();

/** Qwen embedding models match a question to passages better when the task is stated. Passages are embedded as they are. */
export const queryText = (query: string): string =>
  embeddingModel().startsWith("qwen/") ? `Instruct: Given a personal worry or question, retrieve the scripture verse that addresses it\nQuery: ${query}` : query;

/** The vector for a question; repeated questions are answered from memory. Kept short so search stays quick. */
export async function embedQuery(query: string): Promise<number[] | null> {
  if (!embeddingsOn()) return null;
  const key = `${embeddingModel()}\n${query.trim().toLowerCase()}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const vector = (await embedTexts([queryText(query)], 4_000))?.[0] ?? null;
  if (vector) {
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
    cache.set(key, vector);
  }
  return vector;
}

/**
 * What an entry is searched by: its title, citation, the book's own translation and its meaning in every language, plus
 * the note, themes and situations when there are any. A passage that was never labelled is searched by its own words.
 */
export const entryText = (e: { title: string; citation: string | null; translation?: string | null; meanings: unknown; note: string | null; themes: string[]; situations?: string[] }): string =>
  [...new Set([e.title, e.citation, e.translation, ...Object.values((e.meanings ?? {}) as Record<string, string>), e.note, e.themes.join(", "), e.situations?.join(", ")])].filter(Boolean).join("\n");
