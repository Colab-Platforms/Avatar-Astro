/**
 * Controlled theme vocabulary. Retrieval matches on theme ids, so a question in Hindi or Hinglish finds the
 * same entry as one in English. Cues cover English, Hinglish and Hindi; other languages are not covered yet.
 */
export const THEMES = {
  work: ["career", "job", "work", "office", "business", "boss", "promotion", "naukri", "kaam", "vyapar", "नौकरी", "काम", "व्यापार", "करियर"],
  effort: ["effort", "result", "outcome", "exam", "study", "mehnat", "pariksha", "parinaam", "मेहनत", "परीक्षा", "परिणाम", "पढ़ाई"],
  failure: ["failure", "fail", "failed", "success", "setback", "loss", "asafal", "nuksan", "असफल", "हार", "नुकसान", "सफलता"],
  anxiety: ["anxiety", "anxious", "stress", "worry", "worried", "tension", "overthinking", "pareshan", "chinta", "चिंता", "तनाव", "परेशान"],
  fear: ["fear", "afraid", "scared", "courage", "brave", "dar", "himmat", "डर", "भय", "हिम्मत"],
  grief: ["grief", "death", "died", "mourning", "lost someone", "dukh", "maut", "दुख", "शोक", "मृत्यु"],
  patience: ["patience", "hardship", "difficult time", "pain", "suffering", "sabr", "dheeraj", "mushkil", "धैर्य", "कठिनाई", "मुश्किल"],
  mind: ["mind", "focus", "concentration", "distraction", "restless", "man", "dhyan", "मन", "ध्यान", "एकाग्रता"],
  discipline: ["discipline", "habit", "routine", "sleep", "food", "health", "balance", "aadat", "आदत", "अनुशासन", "संतुलन", "नींद"],
  selfworth: ["self worth", "confidence", "doubt", "give up", "giving up", "hopeless", "lonely", "himmat haar", "आत्मविश्वास", "निराश", "अकेला"],
  faith: ["faith", "god", "devotion", "pray", "prayer", "surrender", "trust", "bhagwan", "bhakti", "भगवान", "भक्ति", "विश्वास", "प्रार्थना"],
  growth: ["growth", "spiritual", "truth", "knowledge", "learning", "purpose", "meaning of life", "satya", "gyan", "सत्य", "ज्ञान", "उद्देश्य"],
  money: ["money", "poor", "debt", "finance", "paisa", "karz", "पैसा", "कर्ज", "गरीब"],
  relationship: ["relationship", "friend", "friendship", "marriage", "family", "partner", "shaadi", "parivar", "dost", "रिश्ता", "शादी", "परिवार", "दोस्त"],
} as const;

export type ThemeId = keyof typeof THEMES;
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

const LATIN = /^[a-z ]+$/;
/** Lower-case words with a plural "s" removed, so "exams" and "exam" match. */
const normalise = (s: string): string =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w)).join(" ");

/** Theme ids named in the text, strongest first. Empty when nothing matches: nothing is forced. */
export function classifyThemes(text: string): ThemeId[] {
  const latin = ` ${normalise(text)} `;
  // "man" is a Hindi word for the mind but an English noun; count it only in text that reads as Hinglish.
  const hinglish = /\b(mera|meri|mere|hai|nahi|kya|kaise)\b/i.test(text);
  return THEME_IDS.map((id) => {
    const score = THEMES[id].filter((cue) => {
      if (cue === "man" && !hinglish) return false;
      return LATIN.test(cue) ? latin.includes(` ${normalise(cue)} `) : text.includes(cue);
    }).length;
    return { id, score };
  })
    .filter((t) => t.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((t) => t.id);
}
