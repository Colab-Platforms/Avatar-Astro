import type { RequestHandler } from "express";
import prisma from "@root/prisma.js";
import { sendResponse } from "@/utils/responseUtils.js";

const limit = 20;

const findMessages = (skip: number) =>
  prisma.contactMessage.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take: limit + 1,
  });

export function createListContactMessages(find: (skip: number) => Promise<unknown[]> = findMessages): RequestHandler {
  return async (req, res, next) => {
    const page = req.query.page ?? "1";
    if (typeof page !== "string" || !/^[1-9]\d{0,5}$/.test(page)) {
      res.status(400).json({ status: false, data: null, message: "Invalid page number" });
      return;
    }
    try {
      const items = await find((Number(page) - 1) * limit);
      sendResponse(res, true, { items: items.slice(0, limit), hasMore: items.length > limit });
    } catch (error) {
      next(error);
    }
  };
}
