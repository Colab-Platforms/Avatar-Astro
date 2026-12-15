/**
 * Asks the model to label imported passages so they can be found: a plain-language meaning, themes from the fixed
 * list, and everyday situations. The passage itself (original text and translation) is never changed by a model.
 */
import { THEME_IDS, type ThemeId } from "./themes.js";

export const ENRICH_BATCH = 8;

export interface PassageToLabel {
  key: string;
  citation: string | null;
  translation: string;
  commentary: string | null;
}

export interface PassageLabel {
  key: string;
  meaning: string;
  themes: ThemeId[];
  situations: string[];
}

const SYSTEM = `You label passages from scripture so that a guidance app can find the right one for a person's worry.
For every passage given, return:
- "meaning": one or two simple, everyday English sentences saying what the passage itself teaches. Add no new idea.
- "themes": 1 to 3 ids, only from this list: ${THEME_IDS.join(", ")}.
- "situations": 3 to 6 short phrases for real situations in a person's life where it would help, such as
  "waiting for an exam result" or "a friend stopped talking to me". No predictions, medical advice or remedies.
Return only JSON: {"items":[{"key":"...","meaning":"...","themes":["..."],"situations":["..."]}]}`;

export const enrichMessages = (passages: PassageToLabel[]) => [
  { role: "system" as const, content: SYSTEM },
  {
    role: "user" as const,
    content: JSON.stringify(passages.map((p) => ({
      key: p.key, reference: p.citation, text: p.translation.slice(0, 1200), commentary: p.commentary?.slice(0, 300) ?? undefined,
    }))),
  },
];

/** The usable labels in a model reply. A passage with anything missing is left out and asked about again later. */
export function parseLabels(raw: string, asked: PassageToLabel[]): PassageLabel[] {
  let items: any;
  try {
    items = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1))?.items;
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];
  const wanted = new Set(asked.map((p) => p.key));
  const out: PassageLabel[] = [];
  for (const item of items) {
    const meaning = typeof item?.meaning === "string" ? item.meaning.trim().slice(0, 600) : "";
    const themes = (Array.isArray(item?.themes) ? item.themes : []).filter((t: unknown): t is ThemeId => THEME_IDS.includes(t as ThemeId));
    const situations = (Array.isArray(item?.situations) ? item.situations : [])
      .filter((s: unknown): s is string => typeof s === "string" && !!s.trim())
      .map((s: string) => s.trim().slice(0, 120))
      .slice(0, 6);
    if (!wanted.delete(item?.key) || !meaning || !themes.length || !situations.length) continue;
    out.push({ key: item.key, meaning, themes: [...new Set<ThemeId>(themes)], situations });
  }
  return out;
}
