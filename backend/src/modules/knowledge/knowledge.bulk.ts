import { KbValidationError, parseEntryInput, type KbEntryInput } from "./knowledge.rules.js";
import { classifyThemes } from "./themes.js";

export interface RowProblem {
  row: number;
  key: string;
  reason: string;
}

const referenceOf = (citation: string | null): string | null => {
  const m = /chapter\s*(\d+)\D+verse\s*(\d+)/i.exec(citation ?? "");
  return m ? `${m[1]}.${m[2]}` : null;
};

/**
 * Validates an import. Rows with a problem are reported and left out; the rest can be saved as drafts. Duplicate keys and
 * duplicate chapter/verse references (within the file or against the same source) are problems. Themes are guessed from
 * the English meaning when none are given.
 */
export function checkImport(sourceSlug: string, rows: unknown[], existingKeys: Set<string>, existingCitations: string[]) {
  const valid: KbEntryInput[] = [];
  const problems: RowProblem[] = [];
  const keys = new Set(existingKeys);
  const references = new Set(existingCitations.map(referenceOf).filter(Boolean));
  rows.forEach((raw: any, i) => {
    const key = typeof raw?.key === "string" ? raw.key : "";
    const problem = (reason: string) => problems.push({ row: i + 1, key, reason });
    try {
      const entry = parseEntryInput({ ...raw, sourceSlug });
      if (keys.has(entry.key)) return problem("An entry with this key already exists.");
      if (entry.type === "PASSAGE" && (!entry.originalText || !entry.citation)) return problem("A passage needs its original text and a citation.");
      const reference = entry.type === "PASSAGE" ? referenceOf(entry.citation) : null;
      // The same chapter and verse numbers may exist in another work, so the work name is part of the identity.
      if (reference && references.has(reference)) return problem(`Chapter and verse ${reference} is already present in this source.`);
      keys.add(entry.key);
      if (reference) references.add(reference);
      valid.push(entry.themes.length ? entry : { ...entry, themes: classifyThemes(`${entry.meanings.en} ${entry.note ?? ""}`) });
    } catch (e) {
      if (!(e instanceof KbValidationError)) throw e;
      problem(e.message);
    }
  });
  return { valid, problems };
}

export interface Publishable {
  type: string;
  themes: string[];
  originalText: string | null;
  translation?: string | null;
  checksum: string | null;
}

/** Why an entry must be held back from a bulk status change, or null when it is fine. */
export function holdReason(e: Publishable, checksum: string | null): string | null {
  if (e.type === "PASSAGE" && !e.originalText && !e.translation) return "No original text.";
  // Passages are found by meaning, so their themes are optional. Other entries are still found by theme.
  if (e.type !== "PASSAGE" && e.type !== "ASTRO_RULE" && !e.themes.length) return "No themes, so it would never be found.";
  if (e.checksum !== checksum) return "The original text does not match its checksum.";
  return null;
}
