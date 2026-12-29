import { ApiError } from "@/utils/ApiError.js";
import STATUS_CODES from "@/utils/statusCodes.js";

export const OFFER_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export const GIFT_TYPES = ["PHYSICAL", "DIGITAL", "ENTITLEMENT"] as const;
export const DISPLAY_LOCATIONS = ["HOME_BELOW_HERO", "SUBSCRIBE_PAGE"] as const;
export type GiftType = (typeof GIFT_TYPES)[number];

export const MAX_GIFTS = 24;
const bad = (m: string) => new ApiError(m, STATUS_CODES.BAD_REQUEST);

/** Plain text only: control characters removed, tags and angle brackets stripped, length capped. */
export function cleanText(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/<[^>]*>/g, "").replace(/[<>]/g, "").trim().slice(0, max);
}

/** Internal path, or an https URL (http allowed only for localhost). Blocks javascript:, data:, protocol-relative. */
export function safeDestination(v: unknown, field: string): string | null {
  if (v === undefined || v === null || v === "") return null;
  const s = cleanText(v, 500);
  if (s.startsWith("/") && !s.startsWith("//") && !s.includes("\\")) return s;
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || (u.protocol === "http:" && /^(localhost|127\.0\.0\.1)$/.test(u.hostname))) return s;
  } catch {
    /* fall through */
  }
  throw bad(`${field} must be an internal path such as /subscribe, or an https URL.`);
}

/** Image URLs come from our own upload endpoint (Cloudinary https) or a site-relative asset. */
export function safeImageUrl(v: unknown, field: string): string | null {
  if (v === undefined || v === null || v === "") return null;
  const s = cleanText(v, 600);
  if (s.startsWith("/") && !s.startsWith("//") && !s.includes("\\")) return s;
  try {
    if (new URL(s).protocol === "https:") return s;
  } catch {
    /* fall through */
  }
  throw bad(`${field} must be an https image URL or a site path.`);
}

function date(v: unknown, field: string): Date | null {
  if (v === undefined || v === null || v === "") return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw bad(`${field} is not a valid date.`);
  return d;
}

export interface OfferInput {
  subscriptionPlanId?: string;
  internalName?: string;
  headline?: string;
  subtitle?: string | null;
  autoGiftCount?: boolean;
  ctaText?: string;
  ctaDestination?: string | null;
  backgroundImageUrl?: string | null;
  displayLocation?: (typeof DISPLAY_LOCATIONS)[number];
  isActive?: boolean;
  startsAt?: Date | null;
  endsAt?: Date | null;
}

export function parseOfferInput(body: unknown, mode: "create" | "update"): OfferInput {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const out: OfferInput = {};
  const has = (k: string) => b[k] !== undefined;

  if (has("subscriptionPlanId") || mode === "create") {
    const id = cleanText(b.subscriptionPlanId, 100);
    if (!id) throw bad("Choose the subscription plan this offer belongs to.");
    out.subscriptionPlanId = id;
  }
  if (has("internalName") || mode === "create") {
    const n = cleanText(b.internalName, 120);
    if (!n) throw bad("Give the offer an internal name.");
    out.internalName = n;
  }
  if (has("headline") || mode === "create") {
    const h = cleanText(b.headline, 120);
    if (!h) throw bad("The promotional headline cannot be empty.");
    out.headline = h;
  }
  if (has("subtitle")) out.subtitle = cleanText(b.subtitle, 160) || null;
  if (has("autoGiftCount")) out.autoGiftCount = b.autoGiftCount === true;
  if (has("ctaText")) {
    const t = cleanText(b.ctaText, 40);
    if (!t) throw bad("The button text cannot be empty.");
    out.ctaText = t;
  }
  if (has("ctaDestination")) out.ctaDestination = safeDestination(b.ctaDestination, "Button destination");
  if (has("backgroundImageUrl")) out.backgroundImageUrl = safeImageUrl(b.backgroundImageUrl, "Background image");
  if (has("displayLocation")) {
    if (!DISPLAY_LOCATIONS.includes(b.displayLocation as never)) throw bad("Unknown display location.");
    out.displayLocation = b.displayLocation as OfferInput["displayLocation"];
  }
  if (has("isActive")) out.isActive = b.isActive === true;
  if (has("startsAt")) out.startsAt = date(b.startsAt, "Start date");
  if (has("endsAt")) out.endsAt = date(b.endsAt, "End date");
  if (out.startsAt && out.endsAt && out.endsAt <= out.startsAt) throw bad("The end date must be after the start date.");
  return out;
}

export interface GiftInput {
  name?: string;
  description?: string | null;
  imageUrl?: string | null;
  quantity?: number;
  giftType?: GiftType;
  fulfilmentInstructions?: string | null;
  isActive?: boolean;
}

export function parseGiftInput(body: unknown, mode: "create" | "update"): GiftInput {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const out: GiftInput = {};
  const has = (k: string) => b[k] !== undefined;
  if (has("name") || mode === "create") {
    const n = cleanText(b.name, 80);
    if (!n) throw bad("Give the gift a name.");
    out.name = n;
  }
  if (has("description")) out.description = cleanText(b.description, 200) || null;
  if (has("imageUrl")) out.imageUrl = safeImageUrl(b.imageUrl, "Gift image");
  if (has("quantity")) {
    const q = Number(b.quantity);
    if (!Number.isInteger(q) || q < 1 || q > 100) throw bad("Quantity must be a whole number from 1 to 100.");
    out.quantity = q;
  }
  if (has("giftType") || mode === "create") {
    const t = (b.giftType ?? "PHYSICAL") as GiftType;
    if (!GIFT_TYPES.includes(t)) throw bad("Unknown gift type.");
    out.giftType = t;
  }
  if (has("fulfilmentInstructions")) out.fulfilmentInstructions = cleanText(b.fulfilmentInstructions, 500) || null;
  if (has("isActive")) out.isActive = b.isActive === true;
  return out;
}

export function parseReorder(body: unknown, existingIds: string[]): string[] {
  const ids = (body as { ids?: unknown })?.ids;
  if (!Array.isArray(ids) || ids.some((i) => typeof i !== "string")) throw bad("Send the gift ids in their new order.");
  const set = new Set(ids as string[]);
  if (set.size !== ids.length || set.size !== existingIds.length || existingIds.some((i) => !set.has(i))) {
    throw bad("The order must list every gift of this offer exactly once.");
  }
  return ids as string[];
}

/** An offer is live when published, switched on and inside its optional schedule window. */
export function isLiveNow(o: { status: string; isActive: boolean; startsAt: Date | string | null; endsAt: Date | string | null }, now = new Date()): boolean {
  if (o.status !== "PUBLISHED" || !o.isActive) return false;
  if (o.startsAt && new Date(o.startsAt) > now) return false;
  if (o.endsAt && new Date(o.endsAt) <= now) return false;
  return true;
}
