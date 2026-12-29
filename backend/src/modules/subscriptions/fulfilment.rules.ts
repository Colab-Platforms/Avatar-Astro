// What can be done with a parcel, and when. Pure rules: the service asks under the lock, and the screen shows the same answer.
import type { GiftFormStatus, GiftFulfilmentStatus, GiftOrder, GiftOrderItem } from "@prisma/client";

export const STAGES = ["WAITING", "ASKED", "TO_CHECK", "TO_PREPARE", "PREPARING", "READY", "SENT", "PROBLEM", "RETURNED", "DELIVERED", "CANCELLED"] as const;
export type Stage = (typeof STAGES)[number];

const BEFORE: Record<GiftFormStatus, Stage> = { DRAFT: "WAITING", NEEDS_CLARIFICATION: "ASKED", SUBMITTED: "TO_CHECK", VERIFIED: "TO_PREPARE" };
const AFTER: Record<Exclude<GiftFulfilmentStatus, "AWAITING_DETAILS">, Stage> = { PREPARING: "PREPARING", READY: "READY", SHIPPED: "SENT", EXCEPTION: "PROBLEM", RETURNED: "RETURNED", DELIVERED: "DELIVERED", CANCELLED: "CANCELLED" };

type Status = Pick<GiftOrder, "formStatus" | "fulfilmentStatus">;
export const stageOf = (g: Status): Stage => (g.fulfilmentStatus === "AWAITING_DETAILS" ? BEFORE[g.formStatus] : AFTER[g.fulfilmentStatus]);
/** The same thing as a database filter. */
export function stageFilter(stage: Stage): Partial<Status> {
  const form = (Object.keys(BEFORE) as GiftFormStatus[]).find((k) => BEFORE[k] === stage);
  return form ? { fulfilmentStatus: "AWAITING_DETAILS", formStatus: form } : { fulfilmentStatus: (Object.keys(AFTER) as (keyof typeof AFTER)[]).find((k) => AFTER[k] === stage)! };
}

export const TARGETS = ["PREPARING", "READY", "SHIPPED", "DELIVERED", "EXCEPTION", "RETURNED"] as const;
export type Target = (typeof TARGETS)[number];
export type Action = Target | "verify" | "clarify" | "reopen" | "count" | "shipment";

const ACTIONS: Record<Stage, Action[]> = {
  WAITING: ["clarify"], ASKED: ["clarify"], TO_CHECK: ["verify", "clarify"], TO_PREPARE: ["PREPARING", "clarify"],
  PREPARING: ["READY", "count", "reopen"], READY: ["SHIPPED", "reopen"],
  SENT: ["DELIVERED", "EXCEPTION", "RETURNED", "shipment"], PROBLEM: ["SHIPPED", "DELIVERED", "RETURNED", "shipment"], DELIVERED: ["EXCEPTION", "RETURNED", "shipment"],
  RETURNED: ["READY"], CANCELLED: [],
};

/** How many of a gift this parcel needs. Kundalis are printed only for the people the customer confirmed. */
export const neededOf = (g: Pick<GiftOrder, "requestedKundalis">, i: Pick<GiftOrderItem, "requirement" | "quantity">) => (i.requirement === "FAMILY_BIRTH" ? (g.requestedKundalis ?? i.quantity) : i.quantity);

export function actionsOf(g: Status & Pick<GiftOrder, "requestedKundalis"> & { items: GiftOrderItem[] }): Action[] {
  const stage = stageOf(g);
  const allCounted = g.items.every((i) => i.preparedCount === neededOf(g, i));
  return ACTIONS[stage].filter((a) => !(stage === "PREPARING" && a === "READY" && !allCounted));
}
