import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isLiveNow, parseGiftInput, parseOfferInput, parseReorder, safeDestination, safeImageUrl, cleanText } from "../promoOffer.validation.js";
import { buildSnapshot, type OfferWithGifts } from "../promoOffer.service.js";

const expect = (actual: unknown) => ({
  toBe: (e: unknown) => assert.strictEqual(actual, e),
  toEqual: (e: unknown) => assert.deepStrictEqual(actual, e),
  toThrow: () => assert.throws(actual as () => void),
});
const gift = (over: Record<string, unknown>) => ({ id: "g", offerId: "o", name: "G", description: null, imageUrl: null, quantity: 1, giftType: "PHYSICAL", displayOrder: 0, fulfilmentInstructions: "ship", isActive: true, createdAt: new Date(), updatedAt: new Date(), ...over });
const offer = (gifts: unknown[]) => ({ id: "o", subscriptionPlanId: "p", internalName: "n", headline: "Subscribe & Get {count} FREE Gifts", subtitle: null, autoGiftCount: true, ctaText: "Subscribe Now", ctaDestination: null, backgroundImageUrl: null, displayLocation: "HOME_BELOW_HERO", status: "DRAFT", isActive: true, startsAt: null, endsAt: null, version: 0, publishedSnapshot: null, createdBy: null, updatedBy: null, createdAt: new Date(), updatedAt: new Date(), publishedAt: null, gifts }) as unknown as OfferWithGifts;

describe("promo offer validation", () => {
  it("strips markup from text", () => expect(cleanText("<b>Hi</b><script>x</script>", 50)).toBe("Hix"));
  it("allows only safe destinations", () => {
    expect(safeDestination("/subscribe", "d")).toBe("/subscribe");
    expect(safeDestination("https://example.com/x", "d")).toBe("https://example.com/x");
    for (const v of ["javascript:alert(1)", "//evil.com", "data:text/html,x", "http://evil.com"]) expect(() => safeDestination(v, "d")).toThrow();
  });
  it("allows only https or site images", () => {
    expect(safeImageUrl("/images/a.webp", "i")).toBe("/images/a.webp");
    expect(() => safeImageUrl("javascript:1", "i")).toThrow();
    expect(() => safeImageUrl("http://x.com/a.png", "i")).toThrow();
  });
  it("requires plan, name and headline on create, and a sane window", () => {
    expect(() => parseOfferInput({}, "create")).toThrow();
    expect(() => parseOfferInput({ subscriptionPlanId: "p", internalName: "n", headline: "h", startsAt: "2026-02-01", endsAt: "2026-01-01" }, "create")).toThrow();
    expect(parseOfferInput({ ctaText: "Join" }, "update")).toEqual({ ctaText: "Join" });
  });
  it("rejects bad gift input", () => {
    expect(() => parseGiftInput({ name: "" }, "create")).toThrow();
    expect(() => parseGiftInput({ name: "x", quantity: 0 }, "create")).toThrow();
    expect(() => parseGiftInput({ name: "x", giftType: "MAGIC" }, "create")).toThrow();
    expect(parseGiftInput({ name: "Yantra", giftType: "PHYSICAL" }, "create").name).toBe("Yantra");
  });
  it("reorder must list every gift once", () => {
    expect(parseReorder({ ids: ["b", "a"] }, ["a", "b"])).toEqual(["b", "a"]);
    expect(() => parseReorder({ ids: ["a"] }, ["a", "b"])).toThrow();
    expect(() => parseReorder({ ids: ["a", "a"] }, ["a", "b"])).toThrow();
  });
});

describe("offer schedule", () => {
  const base = { status: "PUBLISHED", isActive: true, startsAt: null, endsAt: null };
  const now = new Date("2026-06-01T00:00:00Z");
  it("is live only when published, on and inside the window", () => {
    expect(isLiveNow(base, now)).toBe(true);
    expect(isLiveNow({ ...base, status: "DRAFT" }, now)).toBe(false);
    expect(isLiveNow({ ...base, status: "ARCHIVED" }, now)).toBe(false);
    expect(isLiveNow({ ...base, isActive: false }, now)).toBe(false);
    expect(isLiveNow({ ...base, startsAt: new Date("2026-07-01") }, now)).toBe(false);
    expect(isLiveNow({ ...base, endsAt: new Date("2026-05-01") }, now)).toBe(false);
    expect(isLiveNow({ ...base, startsAt: new Date("2026-05-01"), endsAt: new Date("2026-07-01") }, now)).toBe(true);
  });
});

describe("snapshot", () => {
  it("freezes only active gifts, in display order", () => {
    const s = buildSnapshot(offer([gift({ id: "b", name: "B", displayOrder: 1 }), gift({ id: "a", name: "A", displayOrder: 0 }), gift({ id: "x", name: "Off", isActive: false, displayOrder: 2 })]), 3);
    expect(s.gifts.map((g) => g.id)).toEqual(["a", "b"]);
    expect(s.version).toBe(3);
  });
  it("later edits to the offer do not change an existing snapshot", () => {
    const o = offer([gift({ id: "a", name: "Shri Yantra" })]);
    const s = buildSnapshot(o, 1);
    (o.gifts[0] as { name: string }).name = "Something else";
    expect(s.gifts[0].name).toBe("Shri Yantra");
  });
});
