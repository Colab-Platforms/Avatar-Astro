import prisma from "@root/prisma.js";
import { rankHybrid } from "./search.js";
import { passageBoosts } from "../guru/guru.feedback.js";
import { askedReferences } from "../guru/guru.scripture.js";
import { referencedEntries } from "./reference.js";
import { embedQuery, embedTexts, embeddingModel, embeddingsOn, entryText } from "./embeddings.js";
import type { KbType } from "./knowledge.rules.js";

export interface KnowledgeQuery {
  query: string;
  lang?: string;
  types?: KbType[];
  factKeys?: string[];
  limit?: number;
  perBook?: number;
}

/** One published entry by its stable key, or null. */
export async function publishedByKey(key: string) {
  const e = await prisma.kbEntry.findFirst({ where: { key, status: "PUBLISHED" } });
  if (!e) return null;
  const meanings = e.meanings as Record<string, string>;
  return { key: e.key, originalText: e.originalText, transliteration: e.transliteration, meaning: meanings.en, note: e.note };
}

const loadPublished = () => prisma.kbEntry.findMany({ where: { status: "PUBLISHED" }, include: { source: { select: { title: true, edition: true } } } });
// Changes made here clear the cache at once; this is only for other server instances.
const CACHE_MS = 5 * 60_000;
let published: { at: number; rows: ReturnType<typeof loadPublished> } | null = null;

/** Published entries (with their vectors) are kept in memory briefly, so each question does not re-read them all. */
function publishedEntries() {
  if (!published || Date.now() - published.at > CACHE_MS) {
    const rows = loadPublished();
    published = { at: Date.now(), rows };
    rows.then(undefined, () => { published = null; });
  }
  return published.rows;
}
let ratings: { at: number; boosts: Map<string, number> } | null = null;
async function feedbackBoosts() {
  if (!ratings || Date.now() - ratings.at > CACHE_MS) {
    const rows = await prisma.guruFeedback
      .findMany({ where: { createdAt: { gte: new Date(Date.now() - 180 * 86_400_000) } }, orderBy: { createdAt: "asc" }, select: { userId: true, rating: true, keys: true } })
      // Search works without ratings, for example before the table exists.
      .catch(() => []);
    ratings = { at: Date.now(), boosts: passageBoosts(rows) };
  }
  return ratings.boosts;
}

export const forgetPublished = (): void => { published = null; };

/**
 * Creates missing search vectors for published entries (or only those in `ids`). Returns how many were made and how
 * many still lack one. Does nothing when embeddings are off.
 */
export async function createVectors(ids?: string[], max = 200) {
  forgetPublished();
  if (!embeddingsOn()) return { enabled: false, created: 0, remaining: 0 };
  const missing = { status: "PUBLISHED" as const, OR: [{ embeddingModel: null }, { embeddingModel: { not: embeddingModel() } }] };
  let created = 0;
  const rows = await prisma.kbEntry.findMany({ where: { ...missing, ...(ids ? { id: { in: ids } } : {}) }, take: max, orderBy: { key: "asc" } });
  for (let i = 0; i < rows.length; i += 50) {
    const batch = rows.slice(i, i + 50);
    const vectors = await embedTexts(batch.map(entryText), 60_000);
    if (!vectors) break;
    await Promise.all(batch.map((e, n) => prisma.kbEntry.update({ where: { id: e.id }, data: { embedding: vectors[n], embeddingModel: embeddingModel() } })));
    created += batch.length;
  }
  forgetPublished();
  return { enabled: true, created, remaining: await prisma.kbEntry.count({ where: missing }) };
}

/** Retrieval for every feature. Only PUBLISHED entries are read. */
export async function searchKnowledge({ query, lang = "en", types, factKeys = [], limit = 3, perBook }: KnowledgeQuery) {
  const entries = (await publishedEntries()).filter((e) => !types?.length || types.includes(e.type));
  const vector = entries.some((e) => e.embeddingModel === embeddingModel()) ? await embedQuery(query) : null;
  // Measured for qwen3-embedding-8b on the Gita: fitting verses score about 0.42 to 0.55, unrelated requests under 0.37.
  // Re-measure when the model or the content changes.
  const minimum = Number(process.env.KB_MIN_SIMILARITY) || 0.38;
  const ranked = rankHybrid(entries, query, vector, embeddingModel(), minimum, factKeys, limit, await feedbackBoosts(), perBook);
  // A verse asked for by number is looked up directly: search by meaning cannot read numbers.
  const exact = referencedEntries(entries, askedReferences(query));
  return [...new Set([...exact, ...ranked])].slice(0, Math.max(limit, exact.length)).map((e) => {
    const meanings = e.meanings as Record<string, string>;
    return {
      key: e.key,
      type: e.type,
      factKey: e.factKey,
      title: e.title,
      citation: e.citation,
      originalText: e.originalText,
      transliteration: e.transliteration,
      meaning: meanings[lang] ?? meanings.en,
      meaningLanguage: meanings[lang] ? lang : "en",
      note: e.note,
      translation: e.translation,
      source: e.source,
    };
  });
}
