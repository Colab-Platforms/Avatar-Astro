import { Router, Request, Response, NextFunction } from "express";
import prisma from "@root/prisma.js";
import type { Prisma } from "@prisma/client";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { sendResponse } from "@/utils/responseUtils.js";
import { uploadSingleImage } from "@/middleware/upload.js";
import { uploadImageBufferWithRetry } from "@/config/cloudinary.js";
import { writeAudit } from "@/modules/admin/audit.js";
import type { MainAdminRequest } from "@/middleware/mainAdmin.js";
import { MAX_GIFTS, parseGiftInput, parseOfferInput, parseReorder } from "./promoOffer.validation.js";
import { OFFER_INCLUDE, buildSnapshot } from "./promoOffer.service.js";
import { getSubscriptionPlanProvider, usingMockPlans } from "./subscriptionPlan.provider.js";

// Mounted at /api/admin/promo-offers, which already applies auth("ADMIN") + requireMainAdmin (re-checked in the database).
// Nothing here reads or writes prices: the plan is referenced by id and the subscription module owns its price.

const wrap =
  (fn: (req: MainAdminRequest, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req as MainAdminRequest, res).catch(next);
const notFound = (what: string) => new ApiError(`${what} not found`, STATUS_CODES.NOT_FOUND);
const bad = (m: string) => new ApiError(m, STATUS_CODES.BAD_REQUEST);

async function loadOffer(id: string) {
  const o = await prisma.promoOffer.findUnique({ where: { id }, include: OFFER_INCLUDE });
  if (!o) throw notFound("Offer");
  return o;
}
function assertEditable(status: string) {
  if (status === "ARCHIVED") throw bad("This offer is archived. Duplicate it to make changes.");
}
async function assertPlan(planId: string) {
  const plan = await getSubscriptionPlanProvider().getPlan(planId);
  if (!plan) throw bad("That subscription plan does not exist.");
  return plan;
}
const touch = (tx: Prisma.TransactionClient, offerId: string, userId: string) =>
  tx.promoOffer.update({ where: { id: offerId }, data: { updatedBy: userId } });

async function present(o: Awaited<ReturnType<typeof loadOffer>>) {
  const plan = await getSubscriptionPlanProvider().getPlan(o.subscriptionPlanId).catch(() => null);
  const { publishedSnapshot: _s, ...rest } = o;
  return {
    ...rest,
    plan,
    giftCount: o.gifts.filter((g) => g.isActive).length,
    hasUnpublishedChanges: o.status === "PUBLISHED" && !!o.publishedAt && o.updatedAt.getTime() - o.publishedAt.getTime() > 1000,
  };
}

export function createPromoOfferAdminRouter(): Router {
  const router = Router();

  router.get("/plans", wrap(async (_req, res) => {
    sendResponse(res, true, { plans: await getSubscriptionPlanProvider().listPlans(), mock: usingMockPlans() });
  }));

  router.post("/images", uploadSingleImage, wrap(async (req, res) => {
    const file = (req as Request & { file?: Express.Multer.File }).file;
    if (!file) throw bad("Choose an image to upload.");
    const uploaded = await uploadImageBufferWithRetry(file.buffer, "bhagya/promo-offers");
    sendResponse(res, true, { url: uploaded.url, publicId: uploaded.publicId }, "Image uploaded", STATUS_CODES.CREATED);
  }));

  // ── Gifts (declared before "/:id" so "gifts" is never read as an offer id) ──
  router.patch("/gifts/:giftId", wrap(async (req, res) => {
    const gift = await prisma.promoOfferGift.findUnique({ where: { id: req.params.giftId }, include: { offer: true } });
    if (!gift) throw notFound("Gift");
    assertEditable(gift.offer.status);
    const input = parseGiftInput(req.body, "update");
    const updated = await prisma.$transaction(async (tx) => {
      const g = await tx.promoOfferGift.update({ where: { id: gift.id }, data: input });
      await touch(tx, gift.offerId, req.user!.id);
      await writeAudit(req, { action: "promo_offer.gift.update", entityType: "promo_offer", entityId: gift.offerId, summary: `Updated gift "${g.name}"`, metadata: { giftId: g.id, fields: Object.keys(input) } }, tx);
      return g;
    });
    sendResponse(res, true, updated);
  }));

  router.delete("/gifts/:giftId", wrap(async (req, res) => {
    const gift = await prisma.promoOfferGift.findUnique({ where: { id: req.params.giftId }, include: { offer: true } });
    if (!gift) throw notFound("Gift");
    assertEditable(gift.offer.status);
    await prisma.$transaction(async (tx) => {
      // Purchases keep their own frozen copy, and the published snapshot keeps this gift until the next publish.
      await tx.promoOfferGift.delete({ where: { id: gift.id } });
      await touch(tx, gift.offerId, req.user!.id);
      await writeAudit(req, { action: "promo_offer.gift.delete", entityType: "promo_offer", entityId: gift.offerId, summary: `Removed gift "${gift.name}"`, metadata: { giftId: gift.id } }, tx);
    });
    sendResponse(res, true, { id: gift.id });
  }));

  // ── Offers ──
  router.get("/", wrap(async (_req, res) => {
    const offers = await prisma.promoOffer.findMany({ orderBy: { updatedAt: "desc" }, include: OFFER_INCLUDE, take: 200 });
    sendResponse(res, true, { items: await Promise.all(offers.map(present)) });
  }));

  router.post("/", wrap(async (req, res) => {
    const input = parseOfferInput(req.body, "create");
    await assertPlan(input.subscriptionPlanId!);
    const created = await prisma.$transaction(async (tx) => {
      const o = await tx.promoOffer.create({
        data: { ...(input as Required<Pick<typeof input, "subscriptionPlanId" | "internalName" | "headline">>), ...input, createdBy: req.user!.id, updatedBy: req.user!.id },
        include: OFFER_INCLUDE,
      });
      await writeAudit(req, { action: "promo_offer.create", entityType: "promo_offer", entityId: o.id, summary: `Created offer "${o.internalName}"`, metadata: { planId: o.subscriptionPlanId } }, tx);
      return o;
    });
    sendResponse(res, true, await present(created), "Offer created", STATUS_CODES.CREATED);
  }));

  router.get("/:id", wrap(async (req, res) => sendResponse(res, true, await present(await loadOffer(req.params.id)))));

  router.patch("/:id", wrap(async (req, res) => {
    const existing = await loadOffer(req.params.id);
    assertEditable(existing.status);
    const input = parseOfferInput(req.body, "update");
    if (input.subscriptionPlanId && input.subscriptionPlanId !== existing.subscriptionPlanId) await assertPlan(input.subscriptionPlanId);
    const startsAt = input.startsAt !== undefined ? input.startsAt : existing.startsAt;
    const endsAt = input.endsAt !== undefined ? input.endsAt : existing.endsAt;
    if (startsAt && endsAt && endsAt <= startsAt) throw bad("The end date must be after the start date.");
    const updated = await prisma.$transaction(async (tx) => {
      const o = await tx.promoOffer.update({ where: { id: existing.id }, data: { ...input, updatedBy: req.user!.id }, include: OFFER_INCLUDE });
      await writeAudit(req, { action: "promo_offer.update", entityType: "promo_offer", entityId: o.id, summary: `Updated offer "${o.internalName}"`, metadata: { fields: Object.keys(input) } }, tx);
      return o;
    });
    sendResponse(res, true, await present(updated));
  }));

  // Archive instead of delete: purchase records refer to offers and must stay explainable.
  router.delete("/:id", wrap(async (req, res) => {
    const existing = await loadOffer(req.params.id);
    const o = await prisma.$transaction(async (tx) => {
      const a = await tx.promoOffer.update({ where: { id: existing.id }, data: { status: "ARCHIVED", isActive: false, updatedBy: req.user!.id }, include: OFFER_INCLUDE });
      await writeAudit(req, { action: "promo_offer.archive", entityType: "promo_offer", entityId: a.id, summary: `Archived offer "${a.internalName}"` }, tx);
      return a;
    });
    sendResponse(res, true, await present(o));
  }));

  router.post("/:id/publish", wrap(async (req, res) => {
    const existing = await loadOffer(req.params.id);
    assertEditable(existing.status);
    const plan = await assertPlan(existing.subscriptionPlanId);
    if (!plan.isActive) throw bad("That subscription plan is not active, so its offer cannot be published.");
    const version = existing.version + 1;
    const snapshot = buildSnapshot(existing, version);
    const o = await prisma.$transaction(async (tx) => {
      const p = await tx.promoOffer.update({
        where: { id: existing.id },
        data: { status: "PUBLISHED", version, publishedAt: new Date(), publishedSnapshot: snapshot as unknown as Prisma.InputJsonValue, updatedBy: req.user!.id },
        include: OFFER_INCLUDE,
      });
      await writeAudit(req, { action: "promo_offer.publish", entityType: "promo_offer", entityId: p.id, summary: `Published offer "${p.internalName}" v${version} (${snapshot.gifts.length} gifts)`, metadata: { version, giftCount: snapshot.gifts.length, planId: plan.id } }, tx);
      return p;
    });
    sendResponse(res, true, await present(o));
  }));

  router.post("/:id/unpublish", wrap(async (req, res) => {
    const existing = await loadOffer(req.params.id);
    assertEditable(existing.status);
    const o = await prisma.$transaction(async (tx) => {
      const p = await tx.promoOffer.update({ where: { id: existing.id }, data: { status: "DRAFT", updatedBy: req.user!.id }, include: OFFER_INCLUDE });
      await writeAudit(req, { action: "promo_offer.unpublish", entityType: "promo_offer", entityId: p.id, summary: `Unpublished offer "${p.internalName}"` }, tx);
      return p;
    });
    sendResponse(res, true, await present(o));
  }));

  router.post("/:id/gifts", wrap(async (req, res) => {
    const offer = await loadOffer(req.params.id);
    assertEditable(offer.status);
    if (offer.gifts.length >= MAX_GIFTS) throw bad(`An offer can have at most ${MAX_GIFTS} gifts.`);
    const input = parseGiftInput(req.body, "create");
    const next = offer.gifts.reduce((m, g) => Math.max(m, g.displayOrder), -1) + 1;
    const gift = await prisma.$transaction(async (tx) => {
      const g = await tx.promoOfferGift.create({ data: { name: input.name!, ...input, offerId: offer.id, displayOrder: next } });
      await touch(tx, offer.id, req.user!.id);
      await writeAudit(req, { action: "promo_offer.gift.create", entityType: "promo_offer", entityId: offer.id, summary: `Added gift "${g.name}"`, metadata: { giftId: g.id, giftType: g.giftType } }, tx);
      return g;
    });
    sendResponse(res, true, gift, "Gift added", STATUS_CODES.CREATED);
  }));

  router.patch("/:id/gifts/reorder", wrap(async (req, res) => {
    const offer = await loadOffer(req.params.id);
    assertEditable(offer.status);
    const ids = parseReorder(req.body, offer.gifts.map((g) => g.id));
    await prisma.$transaction(async (tx) => {
      await Promise.all(ids.map((id, i) => tx.promoOfferGift.update({ where: { id }, data: { displayOrder: i } })));
      await touch(tx, offer.id, req.user!.id);
      await writeAudit(req, { action: "promo_offer.gift.reorder", entityType: "promo_offer", entityId: offer.id, summary: `Reordered gifts of "${offer.internalName}"` }, tx);
    });
    sendResponse(res, true, await present(await loadOffer(offer.id)));
  }));

  return router;
}
