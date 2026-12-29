// Shared set-up for the subscription order suites. Synthetic people only; the disposable local database only.
import jwt from "jsonwebtoken";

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
