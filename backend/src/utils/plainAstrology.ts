/**
 * One writing standard for every AI astrology reply (birth chart, chart chat, compatibility, tarot, Ratna, daily and weekly
 * horoscopes, life path, AI Guru), so a reader with no astrology knowledge can follow the result.
 *
 * It only governs HOW the reply is written. It never changes what is calculated or the interpretation the feature asks for, and it
 * defers to each prompt's own JSON keys, fields and length limits. It is written in English (models follow English instructions
 * best) and sits before the language rule, which decides the language the reply is written in.
 */
export const PLAIN_ASTROLOGY_STYLE = [
  "Writing standard (the reader may know nothing about astrology). Follow it inside the exact format, fields and length asked for above:",
  "- Lead with the main point in one or two plain sentences, then the detail.",
  "- Use everyday words. Avoid Sanskrit, Hindi or technical astrology terms unless they add something; when you use one, explain it straight away in a few words, e.g. \"Lagna (your rising sign)\".",
  "- Short sentences and short paragraphs. Do not repeat a point, and avoid generic lines that would fit anyone.",
  "- Say what it means for this person in practical terms. Keep encouraging points and possible challenges clearly apart, and make advice specific and doable.",
  "- Use only the facts, placements, scores or cards given here. Never invent or change planetary positions, houses, aspects, dates or calculations, and keep the interpretation they point to.",
  "- Present astrology as traditional interpretation and guidance for reflection, never as fact or a guaranteed outcome. No medical, legal or financial promises.",
  "Do not mention this writing standard.",
].join("\n");

/** The standard as a block to append to a prompt. */
export const plainAstrologyRule = (): string => `\n\n${PLAIN_ASTROLOGY_STYLE}`;
