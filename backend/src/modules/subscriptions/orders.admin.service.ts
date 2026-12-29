// What the team sees of orders. Lists carry no address and no birth details; one order carries everything its work needs.
import type { Request } from "express";
import type { Prisma } from "@prisma/client";
import prisma from "@root/prisma.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { toCsv } from "@/modules/admin/adminPanel.validation.js";
import { writeAudit } from "@/modules/admin/audit.js";
import { emailStatus } from "./email.sender.js";
import { actionsOf, neededOf, stageFilter, stageOf, STAGES, type Stage } from "./fulfilment.rules.js";
import type { Address, BirthDetails, Member, Shipping } from "./gift.validation.js";
import { customerState, type OrderSnapshot } from "./order.service.js";
import { heldBy } from "./review.js";

export const ORDER_ENTITY = "subscription_order";
const EXPORT_LIMIT = 5000;
const VIEW_AGAIN_MS = 60 * 60_000;

function choice<T extends string>(v: unknown, name: string, options: readonly T[]): T | null {
  if (v === undefined || v === "") return null;
  if (!options.includes(v as T)) throw new ApiError(`${name} must be one of ${options.join(", ")}.`, STATUS_CODES.BAD_REQUEST);
  return v as T;
}

/** Order number, name, email, phone or tracking number. A phone number may be typed with spaces or a country code. */
function searchFor(q: string): Prisma.SubscriptionOrderWhereInput {
  const has = { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } as const;
  const digits = /^[\d\s+()-]+$/.test(q) ? q.replace(/\D/g, "").slice(-10) : "";
  return { OR: [{ orderNumber: has }, { contactName: has }, { contactEmail: has }, { user: { email: has } }, { giftOrder: { trackingNumber: has } }, ...(digits.length >= 4 ? [{ contactPhone: { contains: digits } }] : [])] };
}

const listInclude = {
  subscription: { select: { startsAt: true, endsAt: true, cancelledAt: true } },
  giftOrder: { select: { formStatus: true, fulfilmentStatus: true, courier: true, trackingNumber: true, updatedAt: true, createdAt: true, items: { orderBy: { sortOrder: "asc" }, select: { title: true, quantity: true, requirement: true } }, _count: { select: { members: true } } } },
} as const satisfies Prisma.SubscriptionOrderInclude;

export async function listAdminOrders(query: Record<string, unknown>, { page, pageSize }: { page: number; pageSize: number }) {
  const stage = choice(query.stage, "stage", STAGES);
  const payment = choice(query.payment, "payment", ["PAID", "UNPAID"] as const);
  const sort = choice(query.sort, "sort", ["newest", "oldest"] as const) ?? "newest";
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const where: Prisma.SubscriptionOrderWhereInput = {
    ...(stage ? { giftOrder: stageFilter(stage) } : {}), ...(payment ? { paymentState: payment === "PAID" ? "PAID" : "AWAITING" } : {}),
    ...(query.attention === "1" ? { reviewReason: { not: null } } : {}), ...(query.emails === "failed" ? { emails: { some: { state: "FAILED" } } } : {}), ...(q ? { AND: searchFor(q) } : {}),
  };
  const dir = sort === "newest" ? "desc" : "asc";
  const [total, rows, groups, attention, unmatchedEvents, failedEmails] = await Promise.all([
    prisma.subscriptionOrder.count({ where }),
    prisma.subscriptionOrder.findMany({ where, orderBy: [{ createdAt: dir }, { id: dir }], skip: (page - 1) * pageSize, take: pageSize, include: listInclude }),
    prisma.giftOrder.groupBy({ by: ["formStatus", "fulfilmentStatus"], _count: { _all: true } }),
    prisma.subscriptionOrder.count({ where: { reviewReason: { not: null } } }),
    prisma.paymentWebhookEvent.count({ where: { state: "UNMATCHED" } }),
    prisma.subscriptionOrder.count({ where: { emails: { some: { state: "FAILED" } } } }),
  ]);
  const stages = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>;
  for (const g of groups) stages[stageOf(g)] += g._count._all;
  return {
    items: rows.map((o) => ({
      id: o.id, orderNumber: o.orderNumber, createdAt: o.createdAt, paidAt: o.paidAt, amountPaise: o.amountPaise, offerTitle: (o.snapshot as unknown as OrderSnapshot).title,
      customer: { name: o.contactName, email: o.contactEmail, phone: o.contactPhone },
      state: customerState(o), review: o.reviewReason ? { reason: o.reviewReason, detail: o.reviewDetail } : null,
      subscription: o.subscription && !o.subscription.cancelledAt ? { startsAt: o.subscription.startsAt, endsAt: o.subscription.endsAt } : null,
      gift: o.giftOrder && {
        stage: stageOf(o.giftOrder), items: o.giftOrder.items.map(({ title, quantity }) => ({ title, quantity })),
        family: ((max) => (max ? { added: o.giftOrder!._count.members, max } : null))(o.giftOrder.items.find((i) => i.requirement === "FAMILY_BIRTH")?.quantity),
        courier: o.giftOrder.courier, trackingNumber: o.giftOrder.trackingNumber, updatedAt: o.giftOrder.updatedAt ?? o.giftOrder.createdAt,
      },
    })),
    page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)), stages, attention, unmatchedEvents, failedEmails, emailStatus: emailStatus(),
  };
}

const detailInclude = {
  user: { select: { id: true, email: true } }, offerVersion: { select: { versionNumber: true } }, subscription: true,
  payments: { orderBy: { createdAt: "asc" }, include: { refunds: { orderBy: { createdAt: "asc" } } } },
  giftOrder: { include: { items: { orderBy: { sortOrder: "asc" } }, members: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } } },
  emails: { orderBy: { createdAt: "desc" } }, notes: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
} as const satisfies Prisma.SubscriptionOrderInclude;

/** Everything about one order. The amount, plan and gifts come from the purchase itself, so later offer changes never show here. */
export async function getAdminOrder(id: string) {
  const o = await prisma.subscriptionOrder.findUnique({ where: { id }, include: detailInclude });
  if (!o) throw new ApiError("Order not found.", STATUS_CODES.NOT_FOUND);
  const s = o.snapshot as unknown as OrderSnapshot;
  const g = o.giftOrder;
  const audit = await prisma.adminAuditLog.findMany({ where: { entityType: ORDER_ENTITY, entityId: id }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, action: true, actorEmail: true, summary: true, createdAt: true } });
  return {
    id: o.id, orderNumber: o.orderNumber, createdAt: o.createdAt, paidAt: o.paidAt, amountPaise: o.amountPaise, currency: o.currency, termsAcceptedAt: o.termsAcceptedAt, state: customerState(o),
    customer: { userId: o.user.id, accountEmail: o.user.email, name: o.contactName, email: o.contactEmail, phone: o.contactPhone },
    offer: { id: o.offerId, versionNumber: o.offerVersion.versionNumber, title: s.title, plan: s.plan },
    review: o.reviewReason ? { reason: o.reviewReason, detail: o.reviewDetail } : null,
    subscription: o.subscription && { planName: o.subscription.planName, startsAt: o.subscription.startsAt, endsAt: o.subscription.endsAt, cancelledAt: o.subscription.cancelledAt },
    check: { lastCheckedAt: o.lastCheckedAt, nextCheckAt: o.nextCheckAt, attempts: o.checkAttempts },
    payments: o.payments.map((p) => ({
      id: p.id, isExtra: !!p.duplicateOfId, status: p.status, amountPaise: p.amountPaise, provider: p.provider, providerOrderId: p.providerOrderId ?? p.providerOrderRef, providerPaymentId: p.providerPaymentId, createdAt: p.createdAt, completedAt: p.completedAt,
      refunds: p.refunds.map((r) => ({ id: r.providerRefundId ?? r.providerDisputeId, kind: r.kind, amountPaise: r.amountPaise, status: r.providerStatus, createdAt: r.createdAt })),
    })),
    gift: g && {
      stage: stageOf(g), revision: g.revision, actions: actionsOf(g), held: heldBy(o),
      items: g.items.map((i) => ({ id: i.id, title: i.title, quantity: i.quantity, needed: neededOf(g, i), prepared: i.preparedCount, requirement: i.requirement })),
      subscriber: g.subscriber as unknown as BirthDetails | null, shipping: g.shipping as unknown as Shipping | null, billing: g.billing as unknown as Address | null,
      members: g.members.map((m) => ({ id: m.id, name: m.name, relationship: m.relationship, dateOfBirth: m.dateOfBirth, birthTime: m.birthTime, birthTimeUnknown: m.birthTimeUnknown, birthPlace: m.birthPlace as unknown as Member["birthPlace"] })),
      requestedKundalis: g.requestedKundalis, submittedAt: g.submittedAt, familyConsentAt: g.familyConsentAt, clarification: g.clarification,
      shipment: g.shippedAt ? { courier: g.courier, trackingNumber: g.trackingNumber, trackingUrl: g.trackingUrl, shippedAt: g.shippedAt, deliveredAt: g.deliveredAt } : null,
    },
    emails: o.emails.map((e) => ({ id: e.id, type: e.type, recipient: e.recipient, state: e.state, attempts: e.attempts, lastError: e.lastError, sentAt: e.sentAt, nextAttemptAt: e.nextAttemptAt, createdAt: e.createdAt })), emailStatus: emailStatus(),
    notes: o.notes.map((n) => ({ id: n.id, authorEmail: n.authorEmail, body: n.body, createdAt: n.createdAt })),
    audit,
  };
}

/** Opening an order shows personal details, so it is recorded: once an hour for each person, not on every reload. */
export async function openAdminOrder(req: Request, id: string) {
  const order = await getAdminOrder(id);
  const actorId = (req as Request & { user?: { id: string } }).user!.id;
  const recent = await prisma.adminAuditLog.count({ where: { entityType: ORDER_ENTITY, entityId: id, actorId, action: `${ORDER_ENTITY}.view`, createdAt: { gt: new Date(Date.now() - VIEW_AGAIN_MS) } } });
  if (!recent) await writeAudit(req, { action: `${ORDER_ENTITY}.view`, entityType: ORDER_ENTITY, entityId: id, summary: `${order.orderNumber}: opened the order` });
  return order;
}

const HEAD = ["order_number", "paid_at", "name", "phone", "address_line_1", "address_line_2", "landmark", "city", "state", "pincode", "country", "gifts", "courier", "tracking_number"];

/** Delivery details of the parcels at one stage, oldest first, for the courier. No birth details, and never every order at once. */
export async function exportParcels(req: Request, stageValue: unknown): Promise<{ csv: string; stage: Stage }> {
  const stage = choice(stageValue, "stage", STAGES);
  if (!stage) throw new ApiError("Choose a stage to export.", STATUS_CODES.BAD_REQUEST);
  const rows = await prisma.giftOrder.findMany({ where: stageFilter(stage), orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: EXPORT_LIMIT + 1, include: { items: { orderBy: { sortOrder: "asc" } }, order: { select: { orderNumber: true, paidAt: true } } } });
  if (rows.length > EXPORT_LIMIT) throw new ApiError(`There are more than ${EXPORT_LIMIT} parcels at this stage. Export a later stage, or ask a developer.`, STATUS_CODES.BAD_REQUEST);
  const csv = toCsv(HEAD, rows.map((g) => {
    const a = g.shipping as unknown as Shipping | null;
    return [g.order.orderNumber, g.order.paidAt, a?.name, a?.phone, a?.line1, a?.line2, a?.landmark, a?.city, a?.state, a?.pincode, a?.country, g.items.map((i) => ({ i, n: neededOf(g, i) })).filter(({ n }) => n > 0).map(({ i, n }) => `${n} x ${i.title}`).join("; "), g.courier, g.trackingNumber];
  }));
  await writeAudit(req, { action: `${ORDER_ENTITY}.export`, entityType: ORDER_ENTITY, entityId: stage, summary: `Exported delivery details of ${rows.length} ${rows.length === 1 ? "order" : "orders"} at stage ${stage}`, metadata: { orderIds: rows.map((g) => g.orderId) } });
  return { csv, stage };
}
