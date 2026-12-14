import { Router } from "express";
import prisma from "@root/prisma.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { sendResponse } from "@/utils/responseUtils.js";
import { wrap } from "@/modules/admin/adminPanel.route.js";
import { groqChat } from "@/utils/groqChat.js";
import { KbValidationError, checkStatusChange, checksumOf, parseEntryInput, type KbEntryInput } from "./knowledge.rules.js";
import { holdReason } from "./knowledge.bulk.js";
import { forgetPublished } from "./knowledge.service.js";
import { splitBook, type BookVerse } from "./book.split.js";
import { ENRICH_BATCH, enrichMessages, parseLabels } from "./book.enrich.js";

const bad = (m: string) => new ApiError(m, STATUS_CODES.BAD_REQUEST);
export const BOOK_MAX_CHARS = 3_000_000;

async function sourceOf(slug: string) {
  const source = await prisma.kbSource.findUnique({ where: { slug } });
  if (!source) throw new ApiError("Unknown source. Create the source first.", STATUS_CODES.NOT_FOUND);
  return source;
}

/** "chapter.verse" numbers skipped inside a book, read from its citations. A missing final verse cannot be seen this way. */
export function verseGaps(citations: (string | null)[]): string[] {
  const chapters = new Map<number, Set<number>>();
  for (const c of citations) {
    const m = /chapter (\d+), verse (\d+)/i.exec(c ?? "");
    if (m) chapters.set(+m[1], (chapters.get(+m[1]) ?? new Set()).add(+m[2]));
  }
  if (!chapters.size) return [];
  const gaps: string[] = [];
  for (let c = 1; c <= Math.max(...chapters.keys()); c++) {
    const verses = chapters.get(c);
    if (!verses) { gaps.push(`chapter ${c}`); continue; }
    for (let v = 1; v <= Math.max(...verses); v++) if (!verses.has(v)) gaps.push(`${c}.${v}`);
  }
  return gaps;
}

/** Gita keys are "bg-2-47", which the rest of the app already uses; other books are keyed by their source. */
export function bookEntry(source: { slug: string; title: string }, v: BookVerse): KbEntryInput {
  const prefix = /bhagavad[\s-]*g[iī]ta/i.test(source.title) ? "bg" : source.slug.slice(0, 60);
  const citation = `${source.title}, Chapter ${v.chapter}, Verse ${v.verse}`;
  return parseEntryInput({
    key: `${prefix}-${v.chapter}-${v.verse}`, type: "PASSAGE", sourceSlug: source.slug, title: citation, citation,
    originalText: v.originalText, translation: v.translation, meanings: { en: v.translation }, note: v.commentary,
  });
}

/** Whole-book import, labelling and publishing. Mounted at /api/admin/knowledge/books (guarded by admin.route.ts). */
export function createBookAdminRouter(): Router {
  const router = Router();

  // With dryRun the book is only split, so the admin can see the counts before anything is saved.
  router.post("/:slug/import", wrap(async (req, res) => {
    const source = await sourceOf(req.params.slug);
    const text = req.body?.text;
    if (typeof text !== "string" || !text.trim() || text.length > BOOK_MAX_CHARS) throw bad("Send the text of the book (up to 3 million characters).");
    const { layout, verses, chapters } = splitBook(text);
    if (!verses.length) throw bad("No numbered verses were found. Verses must start with \"1.\" or end with \"(1)\".");
    const entries = verses.map((v) => {
      try { return bookEntry(source, v); } catch (e) { if (e instanceof KbValidationError) throw bad(`Chapter ${v.chapter}, verse ${v.verse}: ${e.message}`); throw e; }
    });
    const summary = { layout, total: entries.length, chapters, withOriginal: verses.filter((v) => v.originalText).length };
    if (req.body?.dryRun !== false) return sendResponse(res, true, { ...summary, imported: 0, samples: verses.slice(0, 3) });

    const taken = await prisma.kbEntry.findMany({ where: { key: { in: entries.map((e) => e.key) } }, include: { source: true }, omit: { embedding: true } });
    const existing = new Map(taken.map((e) => [e.key, e]));
    const data = (e: KbEntryInput) => {
      const { sourceSlug: _slug, ...rest } = e;
      return { ...rest, sourceId: source.id, checksum: checksumOf(e.originalText) };
    };
    // The app's early hand-written drafts have no recorded licence; the book's text takes their place.
    let replaced = 0;
    for (const e of entries) {
      const old = existing.get(e.key);
      if (!old || old.status !== "DRAFT" || !old.source.slug.endsWith("-unverified")) continue;
      const { source: _source, ...before } = old;
      await prisma.$transaction([
        prisma.kbRevision.create({ data: { entryId: old.id, snapshot: JSON.parse(JSON.stringify(before)) } }),
        prisma.kbEntry.update({ where: { id: old.id }, data: data(e) }),
      ]);
      replaced++;
    }
    const { count } = await prisma.kbEntry.createMany({ data: entries.filter((e) => !existing.has(e.key)).map(data), skipDuplicates: true });
    sendResponse(res, true, { ...summary, imported: count + replaced, skipped: entries.length - count - replaced });
  }));

  // Labels one batch; the screen calls again until nothing remains, so a long book never times out.
  router.post("/:slug/enrich", wrap(async (req, res) => {
    const source = await sourceOf(req.params.slug);
    const where = { sourceId: source.id, type: "PASSAGE" as const, status: "DRAFT" as const, translation: { not: null }, situations: { isEmpty: true } };
    const rows = await prisma.kbEntry.findMany({ where, take: ENRICH_BATCH, orderBy: { key: "asc" }, omit: { embedding: true } });
    let done = 0;
    if (rows.length) {
      const asked = rows.map((r) => ({ key: r.key, citation: r.citation, translation: r.translation!, commentary: r.note }));
      let raw: string;
      try {
        raw = await groqChat({ messages: enrichMessages(asked), maxTokens: 4000, temperature: 0.2, json: true });
      } catch (e: any) {
        console.error("Book labelling failed:", e?.message);
        throw new ApiError("The model is not available right now. Try again in a minute.", 502);
      }
      for (const label of parseLabels(raw, asked)) {
        const row = rows.find((r) => r.key === label.key)!;
        await prisma.kbEntry.update({
          where: { id: row.id },
          data: { meanings: { ...(row.meanings as Record<string, string>), en: label.meaning }, themes: label.themes, situations: label.situations, embedding: [], embeddingModel: null },
        });
        done++;
      }
    }
    sendResponse(res, true, { done, remaining: await prisma.kbEntry.count({ where }) });
  }));

  // For the spot check before a book is published.
  router.get("/:slug/sample", wrap(async (req, res) => {
    const source = await sourceOf(req.params.slug);
    const ids = await prisma.kbEntry.findMany({ where: { sourceId: source.id }, select: { id: true } });
    const picked = ids.map((e) => [Math.random(), e.id] as const).sort((a, b) => a[0] - b[0]).slice(0, 20).map((x) => x[1]);
    sendResponse(res, true, await prisma.kbEntry.findMany({ where: { id: { in: picked } }, orderBy: { key: "asc" }, omit: { embedding: true } }));
  }));

  // One named reviewer for the whole book. Entries that fail a check stay drafts and are listed.
  router.post("/:slug/publish", wrap(async (req, res) => {
    const source = await sourceOf(req.params.slug);
    let change: ReturnType<typeof checkStatusChange>;
    try {
      change = checkStatusChange("PUBLISHED", req.body?.reviewedBy, source.licence);
    } catch (e) {
      if (e instanceof KbValidationError) throw bad(e.message);
      throw e;
    }
    const drafts = await prisma.kbEntry.findMany({ where: { sourceId: source.id, status: { not: "PUBLISHED" } }, omit: { embedding: true } });
    const held: { key: string; reason: string }[] = [];
    const ids: string[] = [];
    for (const e of drafts) {
      const reason = holdReason(e, checksumOf(e.originalText));
      if (reason) held.push({ key: e.key, reason });
      else ids.push(e.id);
    }
    if (ids.length) await prisma.kbEntry.updateMany({ where: { id: { in: ids } }, data: { ...change, reviewedAt: new Date() } });
    forgetPublished();
    // Verse numbers missing from the stored book are reported, so an incomplete text is not published unnoticed.
    const numbered = await prisma.kbEntry.findMany({ where: { sourceId: source.id, type: "PASSAGE" }, select: { citation: true } });
    sendResponse(res, true, { changed: ids.length, held, gaps: verseGaps(numbered.map((e) => e.citation)) });
  }));

  router.post("/:slug/unpublish", wrap(async (req, res) => {
    const source = await sourceOf(req.params.slug);
    const { count } = await prisma.kbEntry.updateMany({ where: { sourceId: source.id }, data: { status: "DRAFT", reviewedBy: null, reviewedAt: null } });
    forgetPublished();
    sendResponse(res, true, { changed: count });
  }));

  return router;
}
