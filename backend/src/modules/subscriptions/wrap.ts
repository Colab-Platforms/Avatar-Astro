import type { NextFunction, Request, Response } from "express";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";

/**
 * Runs a route and hands any error to the error handler. An unexpected one is logged without its message: a database error can
 * quote the row, and these rows hold birth details and addresses.
 */
export const wrapFor = <R extends Request = Request>(label: string) => (fn: (req: R, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
  fn(req as R, res).catch((err) => {
    if (err instanceof ApiError) return next(err);
    console.error(`[${label}] unexpected error:`, req.method, req.path, (err as { code?: string })?.code ?? "", err instanceof Error ? err.name : "", err instanceof Error ? err.stack?.split("\n").filter((l) => /^\s+at /.test(l)).slice(0, 4).join("\n") : "");
    next(new ApiError("Something went wrong. Please try again.", STATUS_CODES.SERVER_ERROR));
  });
