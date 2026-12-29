// Promotional offers: admin changes, and the one source of truth for what is on sale.
//
// Every admin change locks the offer row, checks the revision the editor was holding, applies the change, raises the revision
// and writes its audit row in ONE transaction. Only DRAFT versions are ever edited; published ones are history.
import type { Request } from "express";
import type { Prisma } from "@prisma/client";
import prisma from "@root/prisma.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { writeAudit, type AuditInput } from "@/modules/admin/audit.js";
import { describeChanges, formatIst, offerStatus, publishProblems, resolveVersions, type OfferStatus } from "./offer.rules.js";
import { invalidFields, type DraftInput } from "./offer.validation.js";
import { findActivePlan } from "./plan.service.js";
import { slugify, withFreeSlug } from "./slug.js";

type Tx = Prisma.TransactionClient;
type Db = Tx | typeof prisma;

const withGifts = { gifts: { orderBy: { sortOrder: "asc" } } } as const satisfies Prisma.PromotionalOfferVersionInclude;
const withVersions = { versions: { include: withGifts, orderBy: { versionNumber: "desc" } } } as const satisfies Prisma.PromotionalOfferInclude;
type Offer = Prisma.PromotionalOfferGetPayload<{ include: typeof withVersions }>;
type Version = Offer["versions"][number];

const conflict = (code: string, message: string) => new ApiError(message, STATUS_CODES.CONFLICT, { code });
const notFound = () => new ApiError("Offer not found.", STATUS_CODES.NOT_FOUND);

// ── admin: changes ────────────────────────────────────────────────────────────────────────────────

async function change(req: Request, offerId: string, revision: unknown, apply: (tx: Tx, offer: Offer, now: Date) => Promise<Omit<AuditInput, "entityType" | "entityId">>) {
  if (!Number.isInteger(revision)) throw new ApiError("revision is required.", STATUS_CODES.BAD_REQUEST);
  await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM promotional_offers WHERE id = ${offerId} FOR UPDATE`;
    if (locked.length === 0) throw notFound();
    const offer = await tx.promotionalOffer.findUniqueOrThrow({ where: { id: offerId }, include: withVersions });
    if (offer.revision !== revision) throw conflict("STALE_REVISION", "This offer was changed somewhere else. Reload it to see the latest version.");
    if (offer.archivedAt) throw conflict("ARCHIVED", "This offer is archived and can no longer be changed.");
    const audit = await apply(tx, offer, new Date());
    await tx.promotionalOffer.update({ where: { id: offerId }, data: { revision: { increment: 1 } } });
    await writeAudit(req, { ...audit, entityType: "promotional_offer", entityId: offerId }, tx);
  });
  dropOfferCache();
  return getOfferDetail(offerId);
}

const draftOf = (offer: Offer) => offer.versions.find((v) => v.state === "DRAFT") ?? null;
const titleOf = (offer: Offer, now: Date) => {
  const { live, scheduled, governing } = resolveVersions(offer, offer.versions, now);
  return (live ?? governing ?? scheduled ?? offer.versions[0]).title;
};

/** Splits validated input into the version's columns and its gift rows. A plan that does not exist is refused by field. */
async function draftData(input: DraftInput, db: Db) {
  const { gifts, ...fields } = input;
  if (fields.planId && !(await db.subscriptionPlan.findUnique({ where: { id: fields.planId }, select: { id: true } }))) {
    throw invalidFields({ planId: "That plan no longer exists. Choose another." });
  }
  return { fields, gifts };
}

export async function createOffer(req: Request, input: DraftInput) {
  const { fields, gifts } = await draftData(input, prisma);
  const id = await withFreeSlug(slugify(input.title, "offer"), (slug) =>
    prisma.$transaction(async (tx) => {
      const offer = await tx.promotionalOffer.create({
        data: { slug, createdById: (req as Request & { user?: { id: string } }).user?.id ?? null, versions: { create: { versionNumber: 1, ...fields, gifts: { create: gifts } } } },
      });
      await writeAudit(req, { action: "subscription_offer.create", entityType: "promotional_offer", entityId: offer.id, summary: `Created offer "${input.title}" as a draft` }, tx);
      return offer.id;
    }),
  );
  return getOfferDetail(id);
}

export const saveDraft = (req: Request, id: string, revision: unknown, input: DraftInput) =>
  change(req, id, revision, async (tx, offer) => {
    const { fields, gifts } = await draftData(input, tx);
    const existing = draftOf(offer);
    const versionNumber = existing?.versionNumber ?? Math.max(...offer.versions.map((v) => v.versionNumber)) + 1;
    if (existing) {
      await tx.promotionalOfferGift.deleteMany({ where: { versionId: existing.id } });
      await tx.promotionalOfferVersion.update({ where: { id: existing.id }, data: { ...fields, gifts: { create: gifts } } });
    } else {
      await tx.promotionalOfferVersion.create({ data: { offerId: id, versionNumber, ...fields, gifts: { create: gifts } } });
    }
    return { action: "subscription_offer.save_draft", summary: `Saved draft v${versionNumber} of "${input.title}"` };
  });

export const publishOffer = (req: Request, id: string, revision: unknown, reasonInput: unknown) =>
  change(req, id, revision, async (tx, offer, now) => {
    const draft = draftOf(offer);
    if (!draft) throw conflict("NO_DRAFT", "There is nothing new to publish.");
    const problems = publishProblems(draft, now);
    const plan = draft.planId ? await findActivePlan(draft.planId, tx) : null;
    if (draft.planId && !plan) problems.planId = "That plan is not available any more. Choose another.";
    if (Object.keys(problems).length || !plan) throw invalidFields(problems);

    const { live, scheduled, governing } = resolveVersions(offer, offer.versions, now);
    const future = Boolean(draft.startsAt && draft.startsAt > now);
    if (future && scheduled) throw conflict("SCHEDULE_EXISTS", `Version ${scheduled.versionNumber} is already scheduled. Cancel that schedule first.`);

    const reason = typeof reasonInput === "string" ? reasonInput.trim().slice(0, 500) || null : null;
    const effectiveFrom = future ? draft.startsAt! : now;
    const frozen = { planName: plan.name, planDurationDays: plan.durationDays };
    await tx.promotionalOfferVersion.update({
      where: { id: draft.id, state: "DRAFT" },
      data: { ...frozen, state: "PUBLISHED", effectiveFrom, publishedAt: now, publishedById: (req as Request & { user?: { id: string } }).user?.id ?? null, changeReason: reason },
    });
    // Publishing is a decision to sell, so it also turns a switched-off offer back on. The review screen says so.
    if (offer.disabledAt) await tx.promotionalOffer.update({ where: { id }, data: { disabledAt: null } });

    const changes = describeChanges(live ?? governing, { ...draft, ...frozen });
    return {
      action: future ? "subscription_offer.schedule" : "subscription_offer.publish",
      summary: `${future ? `Scheduled v${draft.versionNumber} for ${formatIst(effectiveFrom)}` : `Published v${draft.versionNumber}`} of "${draft.title}": ${changes.join("; ") || "no visible changes"}`,
      metadata: { version: draft.versionNumber, pricePaise: draft.pricePaise, effectiveFrom: effectiveFrom.toISOString(), changes: changes.slice(0, 40), reason, turnedBackOn: Boolean(offer.disabledAt) },
    };
  });

export const cancelSchedule = (req: Request, id: string, revision: unknown) =>
  change(req, id, revision, async (tx, offer, now) => {
    const { scheduled } = resolveVersions(offer, offer.versions, now);
    if (!scheduled) throw conflict("NO_SCHEDULE", "There is no scheduled version to cancel.");
    await tx.promotionalOfferVersion.update({ where: { id: scheduled.id }, data: { state: "WITHDRAWN" } });
    return { action: "subscription_offer.cancel_schedule", summary: `Cancelled scheduled v${scheduled.versionNumber} of "${scheduled.title}"`, metadata: { version: scheduled.versionNumber } };
  });

export const disableOffer = (req: Request, id: string, revision: unknown) =>
  change(req, id, revision, async (tx, offer, now) => {
    if (offer.disabledAt) throw conflict("ALREADY_OFF", "This offer is already turned off.");
    await tx.promotionalOffer.update({ where: { id }, data: { disabledAt: now } });
    return { action: "subscription_offer.disable", summary: `Turned off "${titleOf(offer, now)}"` };
  });

export const enableOffer = (req: Request, id: string, revision: unknown) =>
  change(req, id, revision, async (tx, offer, now) => {
    if (!offer.disabledAt) throw conflict("ALREADY_ON", "This offer is already turned on.");
    await tx.promotionalOffer.update({ where: { id }, data: { disabledAt: null } });
    return { action: "subscription_offer.enable", summary: `Turned on "${titleOf(offer, now)}"` };
  });

export const archiveOffer = (req: Request, id: string, revision: unknown) =>
  change(req, id, revision, async (tx, offer, now) => {
    const { live, scheduled } = resolveVersions(offer, offer.versions, now);
    if (live || (scheduled && !offer.disabledAt)) throw conflict("STILL_ON_SALE", "Turn this offer off before archiving it.");
    await tx.promotionalOffer.update({ where: { id }, data: { archivedAt: now } });
    return { action: "subscription_offer.archive", summary: `Archived "${titleOf(offer, now)}"` };
  });

// ── admin: reads ──────────────────────────────────────────────────────────────────────────────────

const adminVersion = (v: Version) => ({
  id: v.id, versionNumber: v.versionNumber, state: v.state, title: v.title, description: v.description, planId: v.planId, planName: v.planName, planDurationDays: v.planDurationDays,
  pricePaise: v.pricePaise, compareAtPaise: v.compareAtPaise, purchaseLimit: v.purchaseLimit, startsAt: v.startsAt, endsAt: v.endsAt, terms: v.terms, shippingPolicy: v.shippingPolicy,
  effectiveFrom: v.effectiveFrom, publishedAt: v.publishedAt, changeReason: v.changeReason, gifts: v.gifts.map(publicGift),
});

export async function getOfferDetail(id: string) {
  const offer = await prisma.promotionalOffer.findUnique({ where: { id }, include: withVersions });
  if (!offer) throw notFound();
  const now = new Date();
  const { live, scheduled, governing } = resolveVersions(offer, offer.versions, now);
  const draft = draftOf(offer);
  // A draft has no frozen plan name yet, so show the change list with the plan as it is today.
  const plan = draft?.planId ? await prisma.subscriptionPlan.findUnique({ where: { id: draft.planId }, select: { name: true, durationDays: true } }) : null;
  const named = draft && { ...draft, planName: plan?.name ?? null, planDurationDays: plan?.durationDays ?? null };
  const show = (v: Version | null) => (v ? adminVersion(v) : null);
  return {
    id: offer.id, slug: offer.slug, revision: offer.revision, status: offerStatus(offer, offer.versions, now), disabledAt: offer.disabledAt, archivedAt: offer.archivedAt,
    createdAt: offer.createdAt, updatedAt: offer.updatedAt,
    live: show(live), scheduled: show(scheduled), draft: named ? adminVersion(named) : null,
    changes: named ? describeChanges(live ?? governing, named) : [],
    problems: named ? publishProblems(named, now) : {},
    history: offer.versions.filter((v) => v.state !== "DRAFT").map(adminVersion),
  };
}

const STATUSES: OfferStatus[] = ["DRAFT", "LIVE", "SCHEDULED", "ENDED", "DISABLED", "ARCHIVED"];

export async function listOffers(query: { q?: unknown; status?: unknown }, { page, pageSize }: { page: number; pageSize: number }) {
  const status = typeof query.status === "string" && query.status ? (query.status as OfferStatus) : null;
  if (status && !STATUSES.includes(status)) throw new ApiError(`status must be one of ${STATUSES.join(", ")}.`, STATUS_CODES.BAD_REQUEST);
  const q = typeof query.q === "string" ? query.q.trim().toLowerCase().slice(0, 100) : "";
  // Status depends on the clock, so it is worked out here rather than in SQL. Offers are created by hand: there are few of them.
  const offers = await prisma.promotionalOffer.findMany({
    include: { versions: { orderBy: { versionNumber: "desc" }, select: { versionNumber: true, state: true, title: true, pricePaise: true, effectiveFrom: true, endsAt: true } } },
    orderBy: { createdAt: "desc" },
    take: 1000,
  });
  const now = new Date();
  const rows = offers.map((o) => {
    const { live, scheduled, governing } = resolveVersions(o, o.versions, now);
    const shown = live ?? governing ?? scheduled ?? o.versions[0];
    return {
      id: o.id, slug: o.slug, title: shown.title, status: offerStatus(o, o.versions, now), hasDraft: o.versions.some((v) => v.state === "DRAFT"), updatedAt: o.updatedAt ?? o.createdAt,
      live: live && { versionNumber: live.versionNumber, pricePaise: live.pricePaise, endsAt: live.endsAt },
      scheduled: scheduled && { versionNumber: scheduled.versionNumber, pricePaise: scheduled.pricePaise, effectiveFrom: scheduled.effectiveFrom },
    };
  }).filter((r) => (status ? r.status === status : r.status !== "ARCHIVED") && (!q || r.title.toLowerCase().includes(q) || r.slug.includes(q)));
  return { items: rows.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: rows.length, totalPages: Math.max(1, Math.ceil(rows.length / pageSize)) };
}

export async function listOfferAudit(id: string, { page, pageSize }: { page: number; pageSize: number }) {
  const where = { entityType: "promotional_offer", entityId: id };
  const [total, items] = await Promise.all([
    prisma.adminAuditLog.count({ where }),
    prisma.adminAuditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize, select: { id: true, action: true, actorEmail: true, summary: true, metadata: true, createdAt: true } }),
  ]);
  return { items, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

// ── what is on sale: the only source for the banner, the checkout and new orders ──────────────────

const publicGift = (g: Version["gifts"][number]) => ({ code: g.code, title: g.title, description: g.description, quantity: g.quantity, imageUrl: g.imageUrl, requirement: g.requirement });

function toPublic(offer: { id: string; slug: string }, v: Version) {
  return {
    id: offer.id, slug: offer.slug, versionId: v.id, version: v.versionNumber, title: v.title, description: v.description,
    pricePaise: v.pricePaise!, compareAtPaise: v.compareAtPaise, currency: "INR" as const, purchaseLimit: v.purchaseLimit,
    plan: { name: v.planName!, durationDays: v.planDurationDays! }, startsAt: v.effectiveFrom, endsAt: v.endsAt,
    gifts: v.gifts.map(publicGift), terms: v.terms, shippingPolicy: v.shippingPolicy,
  };
}
export type PublicOffer = ReturnType<typeof toPublic>;

const CACHE_MS = 30_000;
let cache: { until: number; offers: PublicOffer[] } | null = null;
let cacheEpoch = 0;
/** Called after every admin change, so customers see it on their next request. */
export function dropOfferCache() { cache = null; cacheEpoch++; }

const published = { versions: { where: { state: "PUBLISHED" }, include: withGifts } } as const satisfies Prisma.PromotionalOfferInclude;

/** Offers that can be bought right now, most recently started first. Cached for a page view, never past a start or end time. */
export async function listOffersOnSale(): Promise<PublicOffer[]> {
  const now = new Date();
  if (cache && now.getTime() < cache.until) return cache.offers;
  const epoch = cacheEpoch;
  const rows = await prisma.promotionalOffer.findMany({ where: { disabledAt: null, archivedAt: null, versions: { some: { state: "PUBLISHED" } } }, include: published });
  let until = now.getTime() + CACHE_MS;
  const onSale: { offer: (typeof rows)[number]; live: Version }[] = [];
  for (const offer of rows) {
    for (const v of offer.versions) for (const edge of [v.effectiveFrom, v.endsAt]) if (edge && edge > now) until = Math.min(until, edge.getTime());
    const { live } = resolveVersions(offer, offer.versions, now);
    if (live) onSale.push({ offer, live });
  }
  const offers = onSale.sort((a, b) => b.live.effectiveFrom!.getTime() - a.live.effectiveFrom!.getTime()).map(({ offer, live }) => toPublic(offer, live));
  if (epoch === cacheEpoch) cache = { until, offers }; // an admin change during the read must not be hidden by an older answer
  return offers;
}

/** The same answer for one offer, read straight from the database. Order creation must use this, never the cached list. */
export async function getOfferOnSale(offerId: string, now: Date, db: Db = prisma): Promise<PublicOffer | null> {
  const offer = await db.promotionalOffer.findUnique({ where: { id: offerId }, include: published });
  const live = offer && resolveVersions(offer, offer.versions, now).live;
  return live ? toPublic(offer, live) : null;
}
