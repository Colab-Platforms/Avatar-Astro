import crypto from "node:crypto";

/** "Diwali Offer 2027!" -> "diwali-offer-2027". `fallback` is used when nothing Latin is left. */
export const slugify = (title: string, fallback: string): string =>
  title.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || fallback;

/** Runs `create` with the slug, and again with a short random suffix if the database says it is taken. */
export async function withFreeSlug<T>(slug: string, create: (slug: string) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await create(attempt === 0 ? slug : `${slug}-${crypto.randomBytes(3).toString("hex")}`);
    } catch (err) {
      if ((err as { code?: string })?.code !== "P2002" || attempt >= 4) throw err;
    }
  }
}
