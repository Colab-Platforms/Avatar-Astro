// Shared set-up for the subscription order suites. Synthetic people only; the disposable local database only.
import jwt from "jsonwebtoken";

// Set before anything loads the developer's .env, which holds a real mail key. Already-set values win, so no test can send a real email.
for (const k of ["RESEND_API_KEY", "SMTP_FROM_EMAIL", "SUPPORT_EMAIL", "SUBSCRIPTION_EMAILS_ENABLED", "SUBSCRIPTION_REMINDER_HOURS"]) process.env[k] = "";

export const DAY = 86_400_000;
export type Db = any;

export const GIFTS = [
  { code: "jap_meter", title: "Jap Meter", quantity: 1, requirement: "SHIPPING_ONLY", sortOrder: 0 },
  { code: "horoscope_bracelet", title: "Horoscope Bracelet", quantity: 1, requirement: "SUBSCRIBER_BIRTH", sortOrder: 1 },
  { code: "printed_kundali", title: "Printed Kundali", quantity: 5, requirement: "FAMILY_BIRTH", sortOrder: 2 },
  { code: "shri_yantra", title: "Shri Yantra", quantity: 1, requirement: "SHIPPING_ONLY", sortOrder: 3 },
];

export async function wipe(prisma: Db, dom: string) {
  const mine = { user: { email: { endsWith: dom } } };
  await prisma.paymentRefund.deleteMany({ where: { paymentOrder: mine } });
  await prisma.paymentOrder.deleteMany({ where: { ...mine, duplicateOfId: { not: null } } });
  await prisma.paymentOrder.deleteMany({ where: mine });
  await prisma.emailOutbox.deleteMany({ where: { order: mine } });
  await prisma.subscriptionOrderNote.deleteMany({ where: { order: mine } });
  await prisma.giftFamilyMember.deleteMany({ where: { giftOrder: { order: mine } } });
  await prisma.giftOrderItem.deleteMany({ where: { giftOrder: { order: mine } } });
  await prisma.giftOrder.deleteMany({ where: { order: mine } });
  await prisma.userSubscription.deleteMany({ where: mine });
  await prisma.subscriptionOrder.deleteMany({ where: mine });
  await prisma.promotionalOfferGift.deleteMany();
  await prisma.promotionalOfferVersion.deleteMany();
  await prisma.promotionalOffer.deleteMany();
  await prisma.subscriptionPlan.deleteMany();
}

export async function makeUser(prisma: Db, email: string, role = "USER") {
  const r = await prisma.role.upsert({ where: { name: role }, update: {}, create: { name: role } });
  const u = await prisma.user.create({ data: { email, firstName: "Test", isActive: true, userRoleMappings: { create: { roleId: r.id } } } });
  return { id: u.id as string, token: jwt.sign({ id: u.id, role }, process.env.JWT_SECRET!) };
}

let n = 0;
/** Adds a published version straight to the database, so tests can place it in the past. */
export async function publishVersion(prisma: Db, offerId: string | null, pricePaise: number, over: Record<string, unknown> = {}) {
  const plan = await prisma.subscriptionPlan.upsert({ where: { code: "test-yearly" }, update: {}, create: { code: "test-yearly", name: "Yearly", durationDays: 365 } });
  const offer = offerId ? { id: offerId } : await prisma.promotionalOffer.create({ data: { slug: `test-offer-${++n}-${Date.now()}` } });
  const last = await prisma.promotionalOfferVersion.count({ where: { offerId: offer.id } });
  const now = new Date();
  return prisma.promotionalOfferVersion.create({
    data: {
      offerId: offer.id, versionNumber: last + 1, state: "PUBLISHED", title: "Test offer", planId: plan.id, planName: plan.name, planDurationDays: plan.durationDays, pricePaise, terms: "Test terms", shippingPolicy: "Test shipping",
      effectiveFrom: now, publishedAt: now, gifts: { create: GIFTS }, ...over,
    },
    include: { offer: true },
  });
}

/** A paid and activated order made straight in the database: the real activation code, without any payment provider. */
export async function paidOrder(prisma: Db, userId: string, over: Record<string, unknown> = {}) {
  const { allocateOrder } = await import("../../modules/subscriptions/payment.finalize.js");
  const v = await publishVersion(prisma, null, 49900, over);
  const gifts = await prisma.promotionalOfferGift.findMany({ where: { versionId: v.id }, orderBy: { sortOrder: "asc" } });
  const now = new Date();
  const o = await prisma.subscriptionOrder.create({
    data: {
      orderNumber: `MB-T${++n}${Date.now()}`, userId, offerId: v.offerId, offerVersionId: v.id, amountPaise: 49900, contactName: "Test Buyer", contactEmail: "buyer@example.com", contactPhone: "9876543210",
      snapshot: { title: v.title, purchaseLimit: 1, plan: { name: "Yearly", durationDays: 365 }, gifts: gifts.map((g: any) => ({ code: g.code, title: g.title, description: "", quantity: g.quantity, imageUrl: null, requirement: g.requirement })) },
      termsAcceptedAt: now, idempotencyKey: `k${n}-${Date.now()}`, checkoutExpiresAt: now, paymentState: "PAID", paidAt: now, activationState: "PENDING",
      payments: { create: { userId, amountPaise: 49900, provider: "RAZORPAY", purpose: "SUBSCRIPTION_OFFER", status: "SUCCESS", providerPaymentId: `pay_t${n}_${Date.now()}` } },
    },
  });
  await allocateOrder(o.id);
  return { id: o.id as string, v };
}
