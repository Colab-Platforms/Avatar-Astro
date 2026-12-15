import { Router } from "express";
import prisma from "@root/prisma.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { sendResponse } from "@/utils/responseUtils.js";
import { wrap } from "@/modules/admin/adminPanel.route.js";
import { KB_STATUSES, KB_TYPES, KbValidationError, checkStatusChange, checksumOf, parseEntryInput } from "./knowledge.rules.js";
import { checkImport, holdReason } from "./knowledge.bulk.js";
import { createVectors, forgetPublished } from "./knowledge.service.js";
import { THEME_IDS } from "./themes.js";
import { createBookAdminRouter } from "./book.admin.route.js";

const bad = (m: string) => new ApiError(m, STATUS_CODES.BAD_REQUEST);
const checked = <T>(fn: () => T): T => {
  try { return fn(); } catch (e) { if (e instanceof KbValidationError) throw bad(e.message); throw e; }
};

async function toData(body: unknown) {
  const { sourceSlug, ...input } = checked(() => parseEntryInput(body));
  const source = await prisma.kbSource.findUnique({ where: { slug: sourceSlug } });
  if (!source) throw bad("Unknown sourceSlug. Create the source first.");
  return { ...input, sourceId: source.id, checksum: checksumOf(input.originalText) };
}

/** Main-admin authoring and review. Mounted at /api/admin/knowledge (guarded by admin.route.ts). */
export function createKnowledgeAdminRouter(): Router {
  const router = Router();

  router.use("/books", createBookAdminRouter());

  router.get("/themes", (_req, res) => sendResponse(res, true, THEME_IDS));

  router.get("/sources", wrap(async (_req, res) => sendResponse(res, true, await prisma.kbSource.findMany({ orderBy: { title: "asc" }, include: { _count: { select: { entries: true } } } }))));

  router.put("/sources/:slug", wrap(async (req, res) => {
    const slug = req.params.slug;
    const field = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 500) : null);
    const title = field(req.body?.title);
    if (!/^[a-z0-9-]{1,80}$/.test(slug) || !title) throw bad("A lower-case slug and a title are required.");
    const data = { title, edition: field(req.body.edition), licence: field(req.body.licence), url: field(req.body.url) };
    sendResponse(res, true, await prisma.kbSource.upsert({ where: { slug }, create: { slug, ...data }, update: data }));
  }));

  // A source that still has entries is refused unless the caller says the entries go too (the screen asks first).
  // The entries' edit history goes with them.
  router.delete("/sources/:slug", wrap(async (req, res) => {
    const source = await prisma.kbSource.findUnique({ where: { slug: req.params.slug }, include: { _count: { select: { entries: true } } } });
    if (!source) throw new ApiError("Source not found", STATUS_CODES.NOT_FOUND);
    const entries = source._count.entries;
    if (entries > 0 && req.query.withEntries !== "true") {
      throw bad(`This source still has ${entries} entries. Delete them with the source, or remove them first.`);
    }
    await prisma.$transaction([
      prisma.kbEntry.deleteMany({ where: { sourceId: source.id } }),
      prisma.kbSource.delete({ where: { id: source.id } }),
    ]);
    forgetPublished();
    sendResponse(res, true, { deleted: true, entries });
  }));

  router.delete("/entries/:id", wrap(async (req, res) => {
    const existing = await prisma.kbEntry.findUnique({ where: { id: req.params.id }, select: { id: true } });
    if (!existing) throw new ApiError("Entry not found", STATUS_CODES.NOT_FOUND);
    await prisma.kbEntry.delete({ where: { id: existing.id } });
    forgetPublished();
    sendResponse(res, true, { deleted: true });
  }));

  router.get("/entries", wrap(async (req, res) => {
    const status = KB_STATUSES.find((s) => s === req.query.status);
    const type = KB_TYPES.find((t) => t === req.query.type);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const source = typeof req.query.source === "string" && req.query.source ? req.query.source.slice(0, 80) : null;
    const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
    const where = {
      ...(status ? { status } : {}),
      ...(type ? { type } : {}),
      ...(source ? { source: { slug: source } } : {}),
      // The comma keeps "Chapter 1," from also matching chapters 10 to 18.
      ...(q ? { OR: [{ citation: { contains: q, mode: "insensitive" as const } }, { key: { contains: q, mode: "insensitive" as const } }] } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.kbEntry.findMany({ where, include: { source: true }, omit: { embedding: true }, orderBy: { key: "asc" }, skip: (page - 1) * 50, take: 50 }),
      prisma.kbEntry.count({ where }),
    ]);
    sendResponse(res, true, { items, total, page });
  }));

  // Bulk import: every accepted row is a DRAFT. With dryRun nothing is saved; the problems are only reported.
  router.post("/import", wrap(async (req, res) => {
    const slug = typeof req.body?.sourceSlug === "string" ? req.body.sourceSlug : "";
    const rows = req.body?.entries;
    if (!Array.isArray(rows) || !rows.length || rows.length > 200) throw bad("Send between 1 and 200 entries at a time.");
    const source = await prisma.kbSource.findUnique({ where: { slug } });
    if (!source) throw bad("Unknown sourceSlug. Create the source first.");
    const keys = rows.map((r: any) => r?.key).filter((k: unknown): k is string => typeof k === "string");
    const [taken, inSource] = await Promise.all([
      prisma.kbEntry.findMany({ where: { key: { in: keys } }, select: { key: true } }),
      prisma.kbEntry.findMany({ where: { sourceId: source.id, type: "PASSAGE" }, select: { citation: true } }),
    ]);
    const { valid, problems } = checkImport(slug, rows, new Set(taken.map((e) => e.key)), inSource.map((e) => e.citation ?? ""));
    if (req.body?.dryRun === true) return sendResponse(res, true, { imported: 0, valid: valid.length, problems });
    const { count } = await prisma.kbEntry.createMany({
      data: valid.map(({ sourceSlug: _slug, ...e }) => ({ ...e, sourceId: source.id, checksum: checksumOf(e.originalText) })),
      skipDuplicates: true,
    });
    sendResponse(res, true, { imported: count, valid: valid.length, problems });
  }));

  // One reviewer name for a selected set. Entries that fail a check are left unchanged and listed.
  router.post("/entries/bulk-status", wrap(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((i: unknown) => typeof i === "string") : [];
    if (!ids.length || ids.length > 200) throw bad("Select between 1 and 200 entries.");
    const found = await prisma.kbEntry.findMany({ where: { id: { in: ids } }, include: { source: true } });
    const accepted: string[] = [];
    const held: { key: string; reason: string }[] = [];
    let change = { status: "DRAFT" as ReturnType<typeof checkStatusChange>["status"], reviewedBy: null as string | null };
    for (const e of found) {
      try {
        change = checkStatusChange(req.body?.status, req.body?.reviewedBy, e.source.licence);
        const reason = change.status === "DRAFT" ? null : holdReason(e, checksumOf(e.originalText));
        if (reason) held.push({ key: e.key, reason });
        else accepted.push(e.id);
      } catch (err) {
        if (!(err instanceof KbValidationError)) throw err;
        held.push({ key: e.key, reason: err.message });
      }
    }
    if (accepted.length) {
      await prisma.kbEntry.updateMany({ where: { id: { in: accepted } }, data: { ...change, reviewedAt: change.reviewedBy ? new Date() : null } });
    }
    if (accepted.length) await createVectors(accepted).catch((e) => console.error("Vector creation failed:", e?.code ?? e?.name));
    sendResponse(res, true, { changed: accepted.length, held });
  }));

  router.post("/vectors", wrap(async (_req, res) => sendResponse(res, true, await createVectors())));

  // One entry added by hand gets the same checks as an imported row, including duplicates and automatic themes.
  router.post("/entries", wrap(async (req, res) => {
    const { sourceId, key } = await toData(req.body);
    const [taken, inSource] = await Promise.all([
      prisma.kbEntry.findMany({ where: { key }, select: { key: true } }),
      prisma.kbEntry.findMany({ where: { sourceId, type: "PASSAGE" }, select: { citation: true } }),
    ]);
    const { valid, problems } = checkImport(String(req.body.sourceSlug).trim(), [req.body], new Set(taken.map((e) => e.key)), inSource.map((e) => e.citation ?? ""));
    if (!valid.length) throw bad(problems[0].reason);
    const { sourceSlug: _slug, ...entry } = valid[0];
    sendResponse(res, true, await prisma.kbEntry.create({ data: { ...entry, sourceId, checksum: checksumOf(entry.originalText) }, omit: { embedding: true } }));
  }));

  // Any content edit returns the entry to DRAFT: a review covers only the text the reviewer saw.
  router.put("/entries/:id", wrap(async (req, res) => {
    const existing = await prisma.kbEntry.findUnique({ where: { id: req.params.id } });
    if (!existing) throw new ApiError("Entry not found", STATUS_CODES.NOT_FOUND);
    const data = await toData(req.body);
    const { embedding: _vector, ...before } = existing;
    const [, saved] = await prisma.$transaction([
      prisma.kbRevision.create({ data: { entryId: existing.id, snapshot: JSON.parse(JSON.stringify(before)) } }),
      prisma.kbEntry.update({
        where: { id: existing.id },
        data: { ...data, status: "DRAFT", reviewedBy: null, reviewedAt: null, embedding: [], embeddingModel: null },
        omit: { embedding: true },
      }),
    ]);
    forgetPublished();
    sendResponse(res, true, saved);
  }));

  router.get("/entries/:id/revisions", wrap(async (req, res) => {
    sendResponse(res, true, await prisma.kbRevision.findMany({ where: { entryId: req.params.id }, orderBy: { createdAt: "desc" }, take: 20 }));
  }));

  // How often the app refused a model reply in the last 30 days.
  router.get("/rejections", wrap(async (_req, res) => {
    const rows = await prisma.kbRejection.groupBy({ by: ["feature", "reason"], where: { createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } }, _count: { _all: true } });
    sendResponse(res, true, rows.map((r) => ({ feature: r.feature, reason: r.reason, count: r._count._all })));
  }));

  // Disliked replies, newest first, without who sent them.
  router.get("/feedback", wrap(async (_req, res) => {
    sendResponse(res, true, await prisma.guruFeedback.findMany({ where: { rating: -1 }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, reason: true, keys: true, question: true, reply: true, createdAt: true } }));
  }));

  router.patch("/entries/:id/status", wrap(async (req, res) => {
    const existing = await prisma.kbEntry.findUnique({ where: { id: req.params.id }, include: { source: true } });
    if (!existing) throw new ApiError("Entry not found", STATUS_CODES.NOT_FOUND);
    const next = checked(() => checkStatusChange(req.body?.status, req.body?.reviewedBy, existing.source.licence));
    if (next.status === "PUBLISHED" && existing.checksum !== checksumOf(existing.originalText)) {
      throw bad("The original text does not match its checksum. Save the entry again and re-review it.");
    }
    const updated = await prisma.kbEntry.update({
      where: { id: existing.id },
      data: { ...next, reviewedAt: next.reviewedBy ? new Date() : null },
      omit: { embedding: true },
    });
    // A vector that cannot be made now does not block publishing; the "Create search vectors" button retries.
    await createVectors([existing.id]).catch((e) => console.error("Vector creation failed:", e?.code ?? e?.name));
    sendResponse(res, true, updated);
  }));

  return router;
}
