import type { ResponseLanguage } from "../../utils/responseLanguage.js";

const SCRIPT_RE: Record<ResponseLanguage, RegExp> = {
  en: /[A-Za-z]/,
  hi: /[ऀ-ॿ]/,
  mr: /[ऀ-ॿ]/,
  ta: /[஀-௿]/,
  te: /[ఀ-౿]/,
  gu: /[઀-૿]/,
  bn: /[ঀ-৿]/,
  kn: /[ಀ-೿]/,
  ml: /[ഀ-ൿ]/,
  pa: /[਀-੿]/,
};

/** Roman-letter Hindi words: tells Hinglish from English when the text is in Latin letters. */
const HINGLISH_WORDS = new Set([
  "hai", "hain", "kya", "kyu", "kyun", "kaise", "kab", "nahi", "nahin", "haan", "mera", "meri", "mere", "tera", "teri", "aap", "aapka",
  "tum", "main", "mujhe", "acha", "accha", "theek", "bahut", "bohot", "karo", "karna", "raha", "rahi", "chahiye", "matlab", "kuch", "koi",
  "abhi", "phir", "bhi", "toh", "yaar", "beta", "ji",
]);

/** Best-effort guess of the language the user TYPED, used only as a hint to the model. The reply language never follows it. */
export function detectInputLanguage(text: string): ResponseLanguage | "hinglish" {
  const letters = [...text].filter((c) => /\p{L}/u.test(c));
  const order: ResponseLanguage[] = ["hi", "ta", "te", "gu", "bn", "kn", "ml", "pa"];
  for (const code of order) {
    if (letters.filter((c) => SCRIPT_RE[code].test(c)).length > letters.length / 3) return code;
  }
  const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
  return words.some((w) => HINGLISH_WORDS.has(w)) ? "hinglish" : "en";
}

/** The share of a text's letters written in the language's own script (0 to 1; 1 when there are no letters). */
export function scriptShare(text: string, lang: ResponseLanguage): number {
  const letters = [...text].filter((c) => /\p{L}/u.test(c));
  if (letters.length === 0) return 1;
  return letters.filter((c) => SCRIPT_RE[lang].test(c)).length / letters.length;
}

/**
 * True when a reply is written in the chosen language: most of it is in that script, and no paragraph of real length is in another.
 * Names, a few Latin words and numbers are allowed.
 */
export function isInLanguage(text: string, lang: ResponseLanguage): boolean {
  if (scriptShare(text, lang) < (lang === "en" ? 0.85 : 0.6)) return false;
  if (lang === "en") return true;
  const paragraphs = text.split(/\n+/);
  const hasEnglishHeading = paragraphs.some((paragraph) => {
    const line = paragraph.trim();
    const isHeading = /^(?:#{1,6}\s+|(?:\*\*|__))[A-Za-z][\p{L}\p{M}\s:!?.,'’()-]{0,80}(?:\*\*|__)?\s*:?\s*$/u.test(line)
      || /^[A-Za-z][A-Za-z\s]{1,50}:\s*$/.test(line);
    return isHeading && scriptShare(line, lang) < 0.6;
  });
  return !hasEnglishHeading && paragraphs
    .filter((paragraph) => [...paragraph].filter((c) => /\p{L}/u.test(c)).length >= 30)
    .every((paragraph) => scriptShare(paragraph, lang) >= 0.35);
}
