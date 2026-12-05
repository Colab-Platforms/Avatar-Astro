/** Reads a knowledge import file (JSON array, or CSV with a header row) and splits it into requests the server accepts. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (quoted) throw new Error("The CSV file has a quote that is never closed.");
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

export const CSV_COLUMNS = ["key", "type", "title", "citation", "originalText", "transliteration", "meaning_en", "meaning_hi", "note", "themes", "factKey"];

export function readImportFile(name: string, text: string): object[] {
  if (/\.json$/i.test(name)) {
    const data = JSON.parse(text);
    if (!Array.isArray(data)) throw new Error("The JSON file must contain a list of entries.");
    return data;
  }
  const [header, ...rows] = parseCsv(text);
  const names = (header ?? []).map((h) => h.trim());
  const missing = ["key", "type", "title", "meaning_en"].filter((c) => !names.includes(c));
  if (missing.length) throw new Error(`The CSV file is missing these columns: ${missing.join(", ")}.`);
  return rows.map((r) => {
    const v: Record<string, string> = Object.fromEntries(names.map((n, i) => [n, (r[i] ?? "").trim()]));
    const { meaning_en, meaning_hi, themes, ...rest } = v;
    return { ...rest, type: v.type.toUpperCase(), meanings: { en: meaning_en, hi: meaning_hi ?? "" }, themes: (themes ?? "").split(";").map((t) => t.trim()).filter(Boolean) };
  });
}

/** The server limits each request to 200 KB, so large files are sent in parts. */
export function inBatches<T>(rows: T[], maxBytes = 150_000, maxRows = 100): T[][] {
  const batches: T[][] = [];
  let batch: T[] = [];
  let size = 0;
  for (const row of rows) {
    const bytes = new TextEncoder().encode(JSON.stringify(row)).length;
    if (batch.length && (size + bytes > maxBytes || batch.length >= maxRows)) { batches.push(batch); batch = []; size = 0; }
    batch.push(row); size += bytes;
  }
  if (batch.length) batches.push(batch);
  return batches;
}
