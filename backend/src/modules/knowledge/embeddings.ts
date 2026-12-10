/**
 * Text embeddings for knowledge search, through OpenRouter. Off unless KB_EMBEDDINGS=on, so nothing is spent or sent
 * to the provider by default. Every failure returns null and the caller falls back to theme search.
 */
const URL = "https://openrouter.ai/api/v1/embeddings";
const CACHE_LIMIT = 500;

// Read when used, because the environment file is loaded after this module is imported.
export const embeddingModel = (): string => process.env.KB_EMBEDDING_MODEL?.trim() || "baai/bge-m3";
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

/** The vector for a question; repeated questions are answered from memory. Kept short so search stays quick. */
export async function embedQuery(query: string): Promise<number[] | null> {
  if (!embeddingsOn()) return null;
  const key = `${embeddingModel()}\n${query.trim().toLowerCase()}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const vector = (await embedTexts([query], 2_500))?.[0] ?? null;
  if (vector) {
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value as string);
    cache.set(key, vector);
  }
  return vector;
}

/** What an entry is searched by: its meaning in every language, plus its title, citation, note and themes. */
export const entryText = (e: { title: string; citation: string | null; meanings: unknown; note: string | null; themes: string[] }): string =>
  [e.title, e.citation, ...Object.values((e.meanings ?? {}) as Record<string, string>), e.note, e.themes.join(", ")].filter(Boolean).join("\n");
