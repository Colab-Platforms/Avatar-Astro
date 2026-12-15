import { SHLOKAS, type Shloka } from "../guru/shlokaCatalog.js";
import { isInLanguage } from "../guru/guru.language.js";
import { findUnverifiedReferences } from "../guru/guru.scripture.js";
import { languageDirective, languageInfo, tokenBudget, type ResponseLanguage } from "../../utils/responseLanguage.js";

export const MAX_SHLOKA_SITUATION_CHARS = 600;

export interface WisdomResult {
  verified: true;
  id: string;
  source: string;
  chapter: string;
  devanagari: string;
  transliteration: string;
  meaning: string;
  context: string;
  application: string;
  deeperWisdom: string;
  action: string;
  reflectionQuestion: string;
}

export interface ShlokaRequest {
  situation: string;
  scripture: string;
  language?: ResponseLanguage;
}

export interface ShlokaDeps {
  /**
   * Published knowledge base verses closest to the situation (optional). When there are any, the reflection is built on
   * them; the built-in list is used only when there are none.
   */
  searchVerses?: (situation: string, scripture: string) => Promise<Shloka[]>;
  /** Published KB passage overrides keyed by entry key (optional), used with the built-in list. */
  publishedVerses?: () => Promise<Map<string, Partial<Shloka>>>;
  complete: (messages: { role: "system" | "user" | "assistant"; content: string }[], maxTokens: number) => Promise<string>;
  reject: (reason: string) => void;
}

export type ShlokaOutcome =
  | { ok: true; result: WisdomResult }
  | { ok: false; code: "UNAVAILABLE" | "NO_MATCH" | "WRONG_LANGUAGE" | "UNVERIFIED" };

export function parseShlokaRequest(body: unknown, language?: ResponseLanguage): ShlokaRequest | string {
  const b = (body ?? {}) as Record<string, unknown>;
  const situation = typeof b.situation === "string" ? b.situation.trim().slice(0, MAX_SHLOKA_SITUATION_CHARS) : "";
  if (!situation) return "situation is required";
  const scripture = typeof b.scripture === "string" ? b.scripture.trim().slice(0, 60) : "";
  return { situation, scripture, language };
}

const MAX_MEANING_CHARS = 260;

function catalogFor(scripture: string, catalog: Shloka[]): Shloka[] {
  if (!scripture) return catalog;
  const wanted = scripture.toLowerCase();
  const filtered = catalog.filter((s) => s.source.toLowerCase().includes(wanted));
  return filtered.length ? filtered : catalog;
}

export function buildShlokaPrompt(scripture: string, catalog: Shloka[], language?: ResponseLanguage): string {
  const list = catalogFor(scripture, catalog)
    .map((s) => `- id: ${s.id} | ${s.source} ${s.reference} ${s.themes.length ? ` | themes: ${s.themes.join(", ")}` : ""} | ${s.meaning.slice(0, MAX_MEANING_CHARS)}`)
    .join("\n");
  const langRule = language
    ? `${languageDirective(language)}`
    : "Write in the language the person used (English, Hindi in Roman script, or Hinglish).";
  return `You help a person reflect on a situation using one verse from a fixed list. You do NOT write or recall Sanskrit yourself: choose exactly one verse by its id from the list below, then write the reflection.

Verses:
${list}

Rules:
- Pick the verse whose meaning genuinely fits what the person describes. Do not force a fit; choose the closest and be honest about how it applies.
- Explain how the verse's actual meaning (as given above) relates to their situation. Do not attribute ideas to the verse that it does not contain.
- ${langRule} Be specific, warm and concise; no fear, no guaranteed outcomes, no medical, legal or financial advice.

Return ONLY a JSON object:
{
  "id": "one id from the list",
  "application": "2-3 sentences on how this verse speaks to their situation",
  "deeperWisdom": "1-2 sentences on the underlying idea",
  "action": "one concrete, realistic thing they can do today",
  "reflectionQuestion": "one question for journaling"
}`;
}

const str = (v: unknown, max = 700) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function parseShlokaReply(raw: string, byId: Record<string, Shloka>): WisdomResult | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
  const verse = typeof obj.id === "string" ? byId[obj.id.trim()] : undefined;
  const application = str(obj.application);
  if (!verse || !application) return null;
  return {
    verified: true,
    id: verse.id,
    source: verse.source,
    chapter: verse.reference,
    devanagari: verse.devanagari,
    transliteration: verse.transliteration,
    meaning: verse.meaning,
    context: verse.context,
    application,
    deeperWisdom: str(obj.deeperWisdom),
    action: str(obj.action),
    reflectionQuestion: str(obj.reflectionQuestion, 300),
  };
}

/**
 * Chapter and verse numbers the reflection may mention: only the chosen verse itself ("bg-2-47" allows 2.47). Any other
 * reference in the model's own words could be wrong, so such a reflection is not shown.
 */
export function citesOtherVerse(r: WisdomResult): boolean {
  const m = /chapter\s*(\d{1,3})\D+verse\s*(\d{1,3})/i.exec(r.chapter) ?? /^bg-(\d{1,2})-(\d{1,3})$/.exec(r.id);
  const allowed = m ? [`${m[1]}.${m[2]}`] : [];
  const written = [r.application, r.deeperWisdom, r.action, r.reflectionQuestion].filter(Boolean).join("\n");
  return findUnverifiedReferences(written, allowed).length > 0;
}

function inChosenLanguage(r: WisdomResult, language: ResponseLanguage): boolean {
  const written = [r.application, r.deeperWisdom, r.action, r.reflectionQuestion].filter(Boolean).join("\n");
  return isInLanguage(written, language);
}

export async function answerShloka(req: ShlokaRequest, deps: ShlokaDeps): Promise<ShlokaOutcome> {
  const published = ((await deps.searchVerses?.(req.situation, req.scripture).catch(() => [])) ?? []).filter((v) => v.devanagari && v.meaning);
  const overrides = published.length ? undefined : await deps.publishedVerses?.().catch(() => new Map<string, Partial<Shloka>>());
  const catalog = published.length ? published : SHLOKAS.map((s) => {
    const o = overrides?.get(s.id);
    return o
      ? {
          ...s,
          devanagari: o.devanagari ?? s.devanagari,
          transliteration: o.transliteration ?? s.transliteration,
          meaning: o.meaning ?? s.meaning,
          context: o.context ?? s.context,
        }
      : s;
  });
  const byId = Object.fromEntries(catalog.map((s) => [s.id, s]));
  const system = buildShlokaPrompt(req.scripture, catalog, req.language);
  const maxTokens = tokenBudget(900, req.language, 8000);

  const askOnce = async (retryNote: string): Promise<{ ok: true; result: WisdomResult } | { ok: false; code: "UNAVAILABLE" | "NO_MATCH" | "UNVERIFIED" }> => {
    let raw: string;
    try {
      raw = await deps.complete(
        [
          { role: "system", content: system },
          ...(retryNote ? [{ role: "system" as const, content: retryNote }] : []),
          { role: "user", content: `My situation: ${req.situation}` },
        ],
        maxTokens,
      );
    } catch {
      return { ok: false, code: "UNAVAILABLE" };
    }
    const result = parseShlokaReply(raw, byId);
    if (!result) {
      deps.reject("no-match");
      return { ok: false, code: "NO_MATCH" };
    }
    if (citesOtherVerse(result)) {
      deps.reject("unverified-reference");
      return { ok: false, code: "UNVERIFIED" };
    }
    return { ok: true, result };
  };

  let first = await askOnce("");
  // A reflection that quoted another verse is asked for once more, without references.
  if (!first.ok && first.code === "UNVERIFIED") {
    first = await askOnce("Your previous reflection mentioned a chapter or verse number other than the chosen verse. Write it again without naming any chapter or verse.");
  }
  if (!first.ok) return first;
  if (!req.language || inChosenLanguage(first.result, req.language)) return first;

  const info = languageInfo(req.language);
  const second = await askOnce(
    `Your previous reply was not written in ${info.english}. Write the whole reflection again, entirely in ${info.english} (${info.native}), in its own script.`,
  );
  if (!second.ok) return second;
  if (inChosenLanguage(second.result, req.language)) return second;
  deps.reject("wrong-language");
  return { ok: false, code: "WRONG_LANGUAGE" };
}

