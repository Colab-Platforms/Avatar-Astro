export type Status = "DRAFT" | "REVIEWED" | "PUBLISHED";
export interface Source { slug: string; title: string; edition: string | null; licence: string | null; url: string | null; _count?: { entries: number } }
export interface Entry {
  id: string; key: string; type: string; title: string; citation: string | null; originalText: string | null; transliteration: string | null;
  meanings: Record<string, string>; note: string | null; themes: string[]; factKey: string | null; situations?: string[]; status: Status; reviewedBy: string | null; source: Source;
}
export type Run = (action: () => Promise<unknown>) => Promise<boolean>;

export const TYPE_LABELS: Record<string, string> = { PASSAGE: "Verse", STORY: "Story", ASTRO_RULE: "Astrology rule", MANTRA: "Mantra", REMEDY: "Remedy" };
export const label = (s: string) => TYPE_LABELS[s] ?? s[0] + s.slice(1).toLowerCase();
