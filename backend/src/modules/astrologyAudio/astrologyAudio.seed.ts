import type { ToolSlug } from "./astrologyAudio.config.js";

/**
 * English narration for each tool, copied verbatim from the intro block of the About section on the
 * tool page (title + first block heading + its paragraphs). It is only used to create the English
 * row the first time; after that the database row (editable in the admin) is the narration source.
 * src/__tests__/astrologyAudio.test.ts fails if any of this stops matching the page components.
 */
export interface SeedEntry {
  title: string;
  heading: string;
  paragraphs: string[];
  /** Frontend component (relative to frontend/src) the text comes from; used by the verbatim-match test. */
  source: string;
}

export const ENGLISH_SEED: Record<ToolSlug, SeedEntry> = {
  tarot: {
    title: "About Tarot Drishti",
    heading: "What Is Tarot Reading?",
    paragraphs: [
      "Tarot is a deck of illustrated cards used for reflection and storytelling. Each card carries traditional themes such as new beginnings, choices, endings or support. It is an aid for thinking a question through, not a way of proving what will happen.",
    ],
    source: "components/tarot/TarotEducation.tsx",
  },
  zodiac: {
    title: "About Rashi Chakra",
    heading: "What Are the Twelve Rashis?",
    paragraphs: [
      "The Rashis are the twelve equal parts of 30 degrees into which Vedic (Indian) astrology divides the zodiac, the belt of sky that the Sun, Moon and planets appear to travel through: Mesha, Vrishabha, Mithuna, Karka, Simha, Kanya, Tula, Vrishchika, Dhanu, Makara, Kumbha and Meena. Each Rashi is associated with an element, a lord among the grahas and a traditional set of themes.",
      "In Vedic astrology your Rashi is your Janma Rashi: the sidereal sign the Moon was in when you were born. It can only be found from your birth details. This page shows each Rashi's traditional profile and a daily reading written from today's calculated planet positions (Gochar).",
    ],
    source: "components/ZodiacEducation.tsx",
  },
  "birth-chart": {
    title: "About Janma Kundali",
    heading: "What Is a Janma Kundali?",
    paragraphs: [
      "A Janma Kundali is the Vedic birth chart: a map of the sky at the exact moment and place you were born. Vedic astrologers read it from the signs (Rashis), lunar mansions (Nakshatras) and houses that the Sun, Moon and planets occupied.",
      "This Seva calculates the key parts of that chart: your Surya Rashi (Sun sign), Chandra Rashi (Moon sign), Janma Nakshatra and its pada, the Lagna (ascendant) with the planets in their Rashis and houses when you give an exact birth time, and the Panchang of your birth. It also shows a numerology Life Path number, which is a separate tradition.",
    ],
    source: "components/BirthChartEducation.tsx",
  },
  compatibility: {
    title: "About Jodi Jyotish",
    heading: "What Is Vedic Compatibility Matching?",
    paragraphs: [
      "In Vedic astrology, compatibility is traditionally judged by Ashtakoota Guna Milan, also called Kundali Matching. It compares the Moon sign (Rashi) and Janma Nakshatra of the two people and scores eight factors, called Kootas, out of a total of 36 points.",
      "The Moon is used because it stands for the mind and moves into a new Nakshatra about every day, so the result depends on the exact birth time and place of both people. This Seva also checks Mangal Dosha from Mars in each chart.",
    ],
    source: "components/CompatibilityEducation.tsx",
  },
  "palm-reading": {
    title: "About Hasta Rekha",
    heading: "What Is Palm Reading?",
    paragraphs: [
      "Palm reading, or palmistry, is a traditional practice of interpreting the shape of the hand, the lines on the palm and the raised areas called mounts. It is found in many cultures, including the Indian tradition often called Hasta Samudrika Shastra.",
      "Palm reading is a belief system and is not scientifically proven. People use it for reflection and conversation. This Seva covers one small part of it, which is hand shape.",
    ],
    source: "components/palm/PalmEducation.tsx",
  },
  "name-numerology": {
    title: "About Naamank Jyotish",
    heading: "What Is Name Numerology?",
    paragraphs: [
      "Name numerology is a traditional practice that turns the letters of a name, and the digits of a birth date, into numbers, then reads each number as a symbol for personality themes. Different cultures have used it for centuries, including in India and the Greek and Hebrew traditions.",
      "The adding-up part is plain arithmetic that anyone can check. The meanings attached to the numbers are traditional beliefs, and they are not scientifically proven. Naamank Jyotish is useful if you are curious about the numbers in your name and birth date, and what numerologists say about them.",
    ],
    source: "components/NameNumerologyEducation.tsx",
  },
};

export const seedNarrationText = (e: SeedEntry): string => [`${e.title}.`, e.heading, ...e.paragraphs].join("\n\n");
