// The only file that knows the plan table. The Subscription Plans module (another branch) may own it later; if its shape
// differs, change this file. See docs/mybhagya-subscription/API_CONTRACT.md.
import type { Request } from "express";
import type { Prisma } from "@prisma/client";
import prisma from "@root/prisma.js";
import { writeAudit } from "@/modules/admin/audit.js";
import { slugify, withFreeSlug } from "./slug.js";
import type { PlanInput } from "./offer.validation.js";

type Db = Prisma.TransactionClient | typeof prisma;
const PLAN = { id: true, code: true, name: true, description: true, durationDays: true, isActive: true } as const;

export const listPlans = () => prisma.subscriptionPlan.findMany({ select: PLAN, orderBy: [{ isActive: "desc" }, { name: "asc" }], take: 200 });

export const findActivePlan = (id: string, db: Db = prisma) => db.subscriptionPlan.findFirst({ where: { id, isActive: true }, select: PLAN });

export const createPlan = (req: Request, input: PlanInput) =>
  withFreeSlug(slugify(input.name, "plan"), (code) =>
    prisma.$transaction(async (tx) => {
      const plan = await tx.subscriptionPlan.create({ data: { ...input, code }, select: PLAN });
      await writeAudit(req, { action: "subscription_plan.create", entityType: "subscription_plan", entityId: plan.id, summary: `Created plan "${plan.name}" (${plan.durationDays} days)` }, tx);
      return plan;
    }),
  );
