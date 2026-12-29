// The details a customer gives for one parcel: saved piece by piece, confirmed once, and fixed when preparation starts.
//
// Every change takes the order's lock, which refunds and the team's screen take as well, and re-reads the parcel under it. So a
// change can never slip in after "Start preparing", and two devices cannot overwrite each other or pass the family limit.
import { Prisma, type GiftFamilyMember } from "@prisma/client";
import prisma from "@root/prisma.js";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { detailsReceived, waitForDetails } from "./email.queue.js";
import { giftStatus, publicItem } from "./gift.service.js";
import { missingBilling, missingBirth, missingShipping, type Address, type BirthDetails, type Confirmation, type Member, type SectionSave, type Shipping } from "./gift.validation.js";
import { lockOrder, type Tx } from "./locks.js";
import { invalidFields } from "./offer.validation.js";
import type { OrderSnapshot } from "./order.service.js";

const include = {
  items: { orderBy: { sortOrder: "asc" } }, members: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  order: { select: { id: true, orderNumber: true, snapshot: true, contactName: true, contactPhone: true, contactEmail: true } },
} as const satisfies Prisma.GiftOrderInclude;
type Gift = Prisma.GiftOrderGetPayload<{ include: typeof include }>;

const conflict = (code: string, message: string) => new ApiError(message, STATUS_CODES.CONFLICT, { code });
const notFound = () => new ApiError("Gift details not found.", STATUS_CODES.NOT_FOUND);

/** What this parcel needs, from the gifts that were bought. */
const needsOf = (g: Gift) => ({ subscriberBirth: g.items.some((i) => i.requirement === "SUBSCRIBER_BIRTH"), family: g.items.find((i) => i.requirement === "FAMILY_BIRTH")?.quantity ?? 0 });
const missingOf = (g: Gift) => ({
  subscriber: needsOf(g).subscriberBirth ? missingBirth(g.subscriber as unknown as BirthDetails | null) : [],
  shipping: missingShipping(g.shipping as unknown as Shipping | null),
  billing: missingBilling(g.billing as unknown as Address | null),
});
const isLocked = (g: Gift) => g.fulfilmentStatus !== "AWAITING_DETAILS";
const isConfirmed = (g: Gift) => g.formStatus === "SUBMITTED" || g.formStatus === "VERIFIED";

const publicMember = (m: GiftFamilyMember) => ({ id: m.id, name: m.name, relationship: m.relationship, dateOfBirth: m.dateOfBirth, birthTime: m.birthTime, birthTimeUnknown: m.birthTimeUnknown, birthPlace: m.birthPlace as unknown as Member["birthPlace"] });
const view = (g: Gift) => ({
  orderId: g.order.id, orderNumber: g.order.orderNumber, offerTitle: (g.order.snapshot as unknown as OrderSnapshot).title, status: giftStatus(g), revision: g.revision, editable: !isLocked(g) && !isConfirmed(g),
  clarification: g.clarification, needs: needsOf(g), missing: missingOf(g), items: g.items.map(publicItem),
  subscriber: g.subscriber as unknown as BirthDetails | null, members: g.members.map(publicMember), shipping: g.shipping as unknown as Shipping | null, billing: g.billing as unknown as Address | null,
  shipment: g.shippedAt && !["READY", "RETURNED", "CANCELLED"].includes(g.fulfilmentStatus) ? { courier: g.courier, trackingNumber: g.trackingNumber, trackingUrl: g.trackingUrl } : null,
  contact: { name: g.order.contactName, phone: g.order.contactPhone }, submittedAt: g.submittedAt, requestedKundalis: g.requestedKundalis,
});
export type GiftDetails = ReturnType<typeof view>;

export async function getDetails(userId: string, orderId: string): Promise<GiftDetails> {
  const g = await prisma.giftOrder.findFirst({ where: { orderId, order: { userId } }, include });
  if (!g) throw notFound();
  return view(g);
}

/** Runs one change under the lock. `fn` returns the new values, or null when there is nothing to change. */
async function change(userId: string, orderId: string, fn: (tx: Tx, g: Gift) => Promise<Prisma.GiftOrderUpdateInput | null>): Promise<GiftDetails> {
  return prisma.$transaction(async (tx) => {
    await lockOrder(tx, orderId);
    const g = await tx.giftOrder.findFirst({ where: { orderId, order: { userId } }, include });
    if (!g) throw notFound();
    if (isLocked(g)) throw conflict("DETAILS_LOCKED", "Your gifts are already being prepared, so the details can no longer be changed here. Please contact us.");
    const data = await fn(tx, g);
    return view(data ? await tx.giftOrder.update({ where: { id: g.id }, data: { ...data, revision: { increment: 1 } }, include }) : g);
  });
}
const mustBeOpen = (g: Gift) => { if (isConfirmed(g)) throw conflict("DETAILS_CONFIRMED", "You have already confirmed these details. Press Change details first."); };
const mustBeCurrent = (g: Gift, revision: number) => { if (g.revision !== revision) throw conflict("STALE_REVISION", "These details were changed in another window or on another device. Please check them again."); };

export const saveSections = (userId: string, orderId: string, input: SectionSave) =>
  change(userId, orderId, async (_tx, g) => {
    mustBeOpen(g);
    mustBeCurrent(g, input.revision);
    return {
      // Birth details that no gift needs are not kept.
      ...(input.subscriber && needsOf(g).subscriberBirth ? { subscriber: input.subscriber as unknown as Prisma.InputJsonValue } : {}),
      ...(input.shipping ? { shipping: input.shipping as unknown as Prisma.InputJsonValue } : {}),
      ...(input.billing !== undefined ? { billing: input.billing ? (input.billing as unknown as Prisma.InputJsonValue) : Prisma.DbNull } : {}),
    };
  });

const samePerson = (a: { name: string; dateOfBirth: string }, b: { name: string; dateOfBirth: string }) => a.name.toLowerCase() === b.name.toLowerCase() && a.dateOfBirth === b.dateOfBirth;
const duplicate = (m: Member) => conflict("DUPLICATE_MEMBER", `You have already added ${m.name} with this date of birth.`);
const row = (m: Member) => ({ name: m.name, relationship: m.relationship, dateOfBirth: m.dateOfBirth, birthTime: m.birthTime, birthTimeUnknown: m.birthTimeUnknown, birthPlace: m.birthPlace as unknown as Prisma.InputJsonValue });

/** `added` is false when this exact person was already there, which happens when the answer to the first try was lost. */
export async function addMember(userId: string, orderId: string, m: Member): Promise<{ added: boolean; gift: GiftDetails }> {
  let added = true;
  const gift = await change(userId, orderId, async (tx, g) => {
    mustBeOpen(g);
    const known = g.members.find((x) => samePerson(x, m));
    if (known) {
      const { id: _id, birthPlace, ...rest } = publicMember(known);
      const { birthPlace: place, ...mine } = m;
      const same = Object.entries(rest).every(([k, v]) => mine[k as keyof typeof mine] === v) && birthPlace.latitude === place.latitude && birthPlace.longitude === place.longitude;
      if (!same) throw duplicate(m);
      added = false;
      return null;
    }
    const { family } = needsOf(g);
    if (g.members.length >= family) throw conflict("FAMILY_LIMIT", family ? `You can add up to ${family} family members.` : "This order has no printed Kundalis.");
    await tx.giftFamilyMember.create({ data: { giftOrderId: g.id, ...row(m) } });
    return {};
  });
  return { added, gift };
}

export const changeMember = (userId: string, orderId: string, memberId: string, revision: number, m: Member) =>
  change(userId, orderId, async (tx, g) => {
    mustBeOpen(g);
    if (!g.members.some((x) => x.id === memberId)) throw notFound();
    mustBeCurrent(g, revision);
    if (g.members.some((x) => x.id !== memberId && samePerson(x, m))) throw duplicate(m);
    await tx.giftFamilyMember.update({ where: { id: memberId }, data: row(m) });
    return {};
  });

export const removeMember = (userId: string, orderId: string, memberId: string) =>
  change(userId, orderId, async (tx, g) => {
    mustBeOpen(g);
    if (!g.members.some((x) => x.id === memberId)) throw notFound();
    await tx.giftFamilyMember.delete({ where: { id: memberId } });
    return {};
  });

/** The customer has seen everything and confirms it. The revision and the count prove they saw what is stored now. */
export const submitDetails = (userId: string, orderId: string, c: Confirmation) =>
  change(userId, orderId, async (tx, g) => {
    if (isConfirmed(g) && c.revision === g.revision - 1) return null; // the same confirmation again, after a lost answer
    mustBeOpen(g);
    mustBeCurrent(g, c.revision);
    if (Object.values(missingOf(g)).some((m) => m.length)) throw conflict("DETAILS_MISSING", "Some details are still missing.");
    const { family } = needsOf(g);
    const count = g.members.length;
    const errors: Record<string, string> = {};
    if (family) {
      if (c.kundaliCount !== count) errors.kundaliCount = "Check the number of printed Kundalis.";
      if (count < family && !c.acceptFewer) errors.acceptFewer = "Please confirm this, or add more family members.";
      if (count > 0 && !c.familyConsent) errors.familyConsent = "Please confirm that you may share these details.";
    }
    if (Object.keys(errors).length) throw invalidFields(errors);
    const now = new Date();
    await detailsReceived(tx, g.order, g.revision + 1);
    return { formStatus: "SUBMITTED", submittedAt: now, clarification: null, requestedKundalis: family ? count : null, familyConsentAt: count > 0 ? now : null };
  });

/** Back to draft, so the customer can change something. They have to confirm again. */
export const reopenDetails = (userId: string, orderId: string) =>
  change(userId, orderId, async (tx, g) => {
    if (!isConfirmed(g)) return null;
    await waitForDetails(tx, g.order, g.revision + 1);
    return { formStatus: "DRAFT", submittedAt: null, requestedKundalis: null, familyConsentAt: null };
  });
