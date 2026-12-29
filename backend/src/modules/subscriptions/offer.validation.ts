// Turns what the admin typed into clean values, or one error that names every field that needs attention.
import type { OfferGiftRequirement } from "@prisma/client";
import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";
import { safeUrl } from "@/modules/admin/adminPanel.validation.js";
import { parseRupeesToPaise } from "./money.js";

export const GIFT_REQUIREMENTS = ["SHIPPING_ONLY", "SUBSCRIBER_BIRTH", "FAMILY_BIRTH"] as const satisfies readonly OfferGiftRequirement[];
const MAX_GIFTS = 20;
const GIFT_CODE = /^[a-z][a-z0-9_]{1,39}$/;

export interface GiftInput { code: string; title: string; description: string; quantity: number; imageUrl: string | null; requirement: OfferGiftRequirement; sortOrder: number }
export interface DraftInput {
  title: string; description: string; planId: string | null; pricePaise: number | null; compareAtPaise: number | null; purchaseLimit: number;
  startsAt: Date | null; endsAt: Date | null; terms: string; shippingPolicy: string; gifts: GiftInput[];
}
export interface PlanInput { name: string; description: string; durationDays: number }

export const invalidFields = (fields: Record<string, string>) =>
  new ApiError("Please check the highlighted fields.", STATUS_CODES.BAD_REQUEST, { code: "INVALID_FIELDS", fields });

type Fields = Record<string, string>;
const object = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const blank = (v: unknown) => v === undefined || v === null || v === "";

export function text(fields: Fields, key: string, v: unknown, max: number, min = 0): string {
  const s = typeof v === "string" ? v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim() : "";
  if (s.length < min) fields[key] = min <= 1 ? "This is required." : `Enter at least ${min} characters.`;
  else if (s.length > max) fields[key] = `Use at most ${max.toLocaleString("en-IN")} characters.`;
  return s;
}

function whole(fields: Fields, key: string, v: unknown, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) fields[key] = `Enter a whole number from ${min} to ${max.toLocaleString("en-IN")}.`;
  return v as number;
}

function date(fields: Fields, key: string, v: unknown): Date | null {
  if (blank(v)) return null;
  const d = new Date(typeof v === "string" ? v : NaN);
  if (Number.isNaN(d.getTime())) { fields[key] = "Enter a valid date and time."; return null; }
  return d;
}

function price(fields: Fields, key: string, v: unknown): number | null {
  if (blank(v)) return null;
  const r = parseRupeesToPaise(v);
  if (r.ok) return r.paise;
  fields[key] = r.error;
  return null;
}

/** "Shri Yantra (Brass)" -> "shri_yantra_brass". Falls back to gift_N when the title has no Latin letters. */
function codeFromTitle(title: string, position: number, taken: Set<string>): string {
  const slug = title.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^[^a-z]+|_+$/g, "").slice(0, 36).replace(/_+$/, "");
  const base = GIFT_CODE.test(slug) ? slug : `gift_${position}`;
  let code = base;
  for (let n = 2; taken.has(code); n++) code = `${base}_${n}`;
  return code;
}

function parseGifts(fields: Fields, v: unknown): GiftInput[] {
  if (blank(v)) return [];
  if (!Array.isArray(v)) { fields.gifts = "The gift list is not valid."; return []; }
  if (v.length > MAX_GIFTS) { fields.gifts = `An offer can have at most ${MAX_GIFTS} gifts.`; return []; }
  const given = v.map(object);
  const taken = new Set(given.map((g) => g.code).filter((c): c is string => typeof c === "string" && c !== ""));
  const seen = new Set<string>();
  let familyGift = false;
  return given.map((g, i) => {
    const at = (k: string) => `gifts.${i}.${k}`;
    const title = text(fields, at("title"), g.title, 80, 1);
    let code: string;
    if (blank(g.code)) {
      code = codeFromTitle(title, i + 1, taken);
      taken.add(code);
    } else {
      code = String(g.code);
      if (!GIFT_CODE.test(code)) fields[at("code")] = "Use lowercase letters, numbers and underscores.";
      else if (seen.has(code)) fields[at("code")] = "Another gift already uses this code.";
    }
    seen.add(code);
    const requirement = g.requirement as OfferGiftRequirement;
    if (!GIFT_REQUIREMENTS.includes(requirement)) fields[at("requirement")] = "Choose what this gift needs from the customer.";
    else if (requirement === "FAMILY_BIRTH") {
      if (familyGift) fields[at("requirement")] = "Only one gift per offer can use family members' birth details.";
      familyGift = true;
    }
    let imageUrl: string | null = null;
    if (typeof g.imageUrl === "string" && g.imageUrl.trim().length > 500) fields[at("imageUrl")] = "Use at most 500 characters.";
    else try { imageUrl = safeUrl(g.imageUrl, "Image"); } catch { fields[at("imageUrl")] = "Use a path like /images/gift.jpg or an https:// address."; }
    return { code, title, description: text(fields, at("description"), g.description, 300), quantity: whole(fields, at("quantity"), g.quantity, 1, 50), imageUrl, requirement, sortOrder: i };
  });
}

/** A draft may be unfinished: only the title is required. What publishing needs is checked by publishProblems(). */
export function parseDraft(body: unknown): DraftInput {
  const b = object(body);
  const fields: Fields = {};
  const out: DraftInput = {
    title: text(fields, "title", b.title, 120, 2),
    description: text(fields, "description", b.description, 500),
    planId: typeof b.planId === "string" && b.planId ? b.planId.slice(0, 60) : null,
    pricePaise: price(fields, "price", b.price),
    compareAtPaise: price(fields, "compareAt", b.compareAt),
    purchaseLimit: b.purchaseLimit === undefined ? 1 : whole(fields, "purchaseLimit", b.purchaseLimit, 1, 100),
    startsAt: date(fields, "startsAt", b.startsAt),
    endsAt: date(fields, "endsAt", b.endsAt),
    terms: text(fields, "terms", b.terms, 10_000),
    shippingPolicy: text(fields, "shippingPolicy", b.shippingPolicy, 4_000),
    gifts: parseGifts(fields, b.gifts),
  };
  if (out.compareAtPaise !== null && out.pricePaise !== null && out.compareAtPaise <= out.pricePaise) fields.compareAt = "The original price must be higher than the offer price.";
  if (out.startsAt && out.endsAt && out.endsAt <= out.startsAt) fields.endsAt = "The end must be after the start.";
  if (Object.keys(fields).length) throw invalidFields(fields);
  return out;
}

/** Shown to customers in emails and orders when the admin gives a plan no name. */
const DEFAULT_PLAN_NAME = "MyBhagya subscription";

export function parsePlan(body: unknown): PlanInput {
  const b = object(body);
  const fields: Fields = {};
  const out = { name: text(fields, "name", b.name, 80) || DEFAULT_PLAN_NAME, description: text(fields, "description", b.description, 500), durationDays: whole(fields, "durationDays", b.durationDays, 1, 3650) };
  if (Object.keys(fields).length) throw invalidFields(fields);
  return out;
}
