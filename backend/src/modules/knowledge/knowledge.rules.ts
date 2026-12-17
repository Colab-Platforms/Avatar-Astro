import { createHash } from "node:crypto";
import { THEME_IDS, type ThemeId } from "./themes.js";

export const KB_TYPES = ["PASSAGE", "STORY", "MANTRA", "ASTRO_RULE", "REMEDY"] as const;
export const KB_STATUSES = ["DRAFT", "REVIEWED", "PUBLISHED"] as const;
export type KbType = (typeof KB_TYPES)[number];
export type KbStatusName = (typeof KB_STATUSES)[number];

export const checksumOf = (text: string | null | undefined): string | null =>
  text ? createHash("sha256").update(text.normalize("NFC")).digest("hex") : null;

export class KbValidationError extends Error {}

export interface KbEntryInput {
  key: string;
  type: KbType;
  sourceSlug: string;
  title: string;
  citation: string | null;
  originalText: string | null;
  transliteration: string | null;
  meanings: Record<string, string>;
  note: string | null;
  themes: ThemeId[];
  factKey: string | null;
  translation?: string;
  situations?: string[];
}

const text = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export function parseEntryInput(body: any): KbEntryInput {
  const fail = (m: string): never => { throw new KbValidationError(m); };
  const key = text(body?.key, 80);
  if (!key || !/^[a-z0-9][a-z0-9-]*$/.test(key)) fail("key must use lower-case letters, numbers and hyphens.");
  if (!KB_TYPES.includes(body?.type)) fail(`type must be one of ${KB_TYPES.join(", ")}.`);
  const sourceSlug = text(body?.sourceSlug, 80) ?? fail("sourceSlug is required: every entry must name its source.");
  const title = text(body?.title, 200) ?? fail("title is required.");
  const meanings: Record<string, string> = {};
  for (const [lang, value] of Object.entries(body?.meanings ?? {})) {
    const v = text(value, 4000);
    if (/^[a-z]{2}$/.test(lang) && v) meanings[lang] = v;
  }
  if (!meanings.en) fail("meanings.en is required.");
  const themes = Array.isArray(body?.themes) ? body.themes : [];
  const unknown = themes.filter((t: unknown) => !THEME_IDS.includes(t as ThemeId));
  if (unknown.length) fail(`Unknown theme: ${unknown.join(", ")}.`);
  return {
    key: key!, type: body.type, sourceSlug: sourceSlug as string, title: title as string,
    citation: text(body.citation, 200),
    originalText: text(body.originalText, 4000),
    transliteration: text(body.transliteration, 4000),
    meanings,
    note: text(body.note, 1000),
    themes: [...new Set(themes as ThemeId[])],
    factKey: text(body.factKey, 120),
    // Only set when given, so an edit that does not send them keeps what a book import stored.
    ...(text(body.translation, 4000) ? { translation: text(body.translation, 4000)! } : {}),
    ...(Array.isArray(body.situations) ? { situations: body.situations.map((s: unknown) => text(s, 120)).filter(Boolean).slice(0, 6) as string[] } : {}),
  };
}

/** Publishing (and marking reviewed) needs a named reviewer and, for scripture, a source licence. */
export function checkStatusChange(next: unknown, reviewedBy: unknown, licence: string | null): { status: KbStatusName; reviewedBy: string | null } {
  if (!KB_STATUSES.includes(next as KbStatusName)) throw new KbValidationError(`status must be one of ${KB_STATUSES.join(", ")}.`);
  const status = next as KbStatusName;
  if (status === "DRAFT") return { status, reviewedBy: null };
  const reviewer = text(reviewedBy, 120);
  if (!reviewer) throw new KbValidationError("reviewedBy is required to review or publish an entry.");
  if (status === "PUBLISHED" && !licence) throw new KbValidationError("Record the source licence before publishing.");
  return { status, reviewedBy: reviewer };
}
