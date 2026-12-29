import type { Prisma } from "@prisma/client";

export type Tx = Prisma.TransactionClient;

/** One purchase decision at a time per customer and offer. Always taken before any order row. Released when the transaction ends. */
export const lockPurchases = (tx: Tx, userId: string, offerId: string) =>
  tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`subscription:${userId}:${offerId}`}, 0))`;

export const lockOrder = (tx: Tx, orderId: string) => tx.$queryRaw`SELECT id FROM subscription_orders WHERE id = ${orderId} FOR UPDATE`;
