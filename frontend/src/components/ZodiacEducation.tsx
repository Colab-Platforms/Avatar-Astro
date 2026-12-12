import { useTranslation } from "react-i18next";
import EducationSection, { EducationBlock } from "@/components/EducationSection";
import { FEATURE_FAQS } from "@/data/featureFaqs";
import { zodiacSigns, useZodiacText } from "@/data/zodiacData";
import { currentIstYear, useSunIngress } from "@/lib/sunIngress";
import { useSunTransitRange } from "@/components/zodiac/SunTransit";

// English source text. Each piece is looked up by key (zodiac.education.b<block>.<part>) with this English as the default.
const blocks: EducationBlock[] = [
  {
    heading: "What Are the Twelve Rashis?",
    paragraphs: [
      "The Rashis are the twelve equal parts of 30 degrees into which Vedic (Indian) astrology divides the zodiac, the belt of sky that the Sun, Moon and planets appear to travel through: Mesha, Vrishabha, Mithuna, Karka, Simha, Kanya, Tula, Vrishchika, Dhanu, Makara, Kumbha and Meena. Each Rashi is associated with an element, a lord among the grahas and a traditional set of themes.",
      "In Vedic astrology your Rashi is your Janma Rashi: the sidereal sign the Moon was in when you were born. It can only be found from your birth details. This page shows each Rashi's traditional profile and a daily reading written from today's calculated planet positions (Gochar).",
    ],
  },
  {
    heading: "How Does the Daily Horoscope Work?",
    list: [
      "Explore the wheel. Tap any Rashi to see when the Sun transits it, its element, lord and a short description. The wheel also cycles through the Rashis by itself until you tap one.",
      "Filter by element if you want to compare Fire, Earth, Air or Water Rashis side by side.",
      "Open a Rashi's card to read its full profile and today's horoscope: core traits, strengths, areas to watch and friendly Rashis.",
    ],
    ordered: true,
    after: [
      "Each reading is written from planet positions calculated for that day. The positions are placed in houses counted from the Rashi and read with the classical Gochar rules. It is a general reading for everyone with that Janma Rashi, not a personal prediction. The profile text is fixed text written for Bhagya Astro, so the same Rashi always shows the same profile.",
    ],
  },
  {
    heading: "How Is Your Rashi Determined?",
    paragraphs: [
      "Your Janma Rashi comes from the Moon's position at your exact birth time and place, measured in the sidereal zodiac with the Lahiri ayanamsa. The Moon changes Rashi about every two and a quarter days, so the date alone is not enough: Janma Kundali calculates it for you. The table below is different: it lists when the Sun transits each Rashi.",
    ],
    table: {
      caption: "Approximate dates on which the Sun transits each Rashi",
      head: ["Rashi", "Sun transits", "Element", "Lord"],
      // Rebuilt in the component so Rashi, element and planet names follow the chosen language.
      rows: [],
    },
    after: [
      "These dates are approximate. The Sun changes Rashi on a slightly different date and time from year to year, and the clock time depends on your time zone. They describe the Sun's Rashi (Surya Rashi), which is not your Janma Rashi.",
      "Each Rashi has one classical lord. Mars, Venus, Mercury, Jupiter and Saturn each rule two Rashis; the Sun and the Moon rule one each.",
    ],
  },
  {
    heading: "How to Understand a Rashi Profile",
    list: [
      "Element: Fire, Earth, Air or Water groups the twelve Rashis into four families of traditional themes, such as energy, practicality, ideas and feeling.",
      "Lord: the graha traditionally associated with the Rashi. It is part of the symbolism of the Rashi and does not tell you where any planet is today.",
      "Traits, strengths and areas to watch: general themes astrologers associate with the Rashi. Most people recognise some of them and not others, which is normal.",
      "Friendly Rashis: Rashis whose lords are the same graha or natural friends. They are a traditional pointer, not a prediction about any friendship or relationship; Kundali Matching compares two people properly.",
    ],
    after: [
      "A Rashi is one part of a birth chart. It does not account for your Lagna, the other planets, the houses or your Dasha, so it cannot give a complete or personal picture. Use it as a prompt for reflection and test it against your own experience.",
    ],
  },
];

const faqs = FEATURE_FAQS.zodiac;

const DISCLAIMER =
  "Rashi profiles are offered for personal interest, cultural exploration and reflection. They describe traditional symbolism, are not scientifically proven, and are not predictions or professional advice.";

export default function ZodiacEducation() {
  const { t } = useTranslation();
  const z = useZodiacText();
  const year = currentIstYear();
  const ingress = useSunIngress(year);
  const range = useSunTransitRange(year);
  const text = (b: number, part: string, def: string) => t(`zodiac.education.b${b}.${part}`, { defaultValue: def });
  const localized: EducationBlock[] = blocks.map((block, b) => ({
    ...block,
    heading: text(b, "heading", block.heading),
    paragraphs: block.paragraphs?.map((p, i) => text(b, `p.${i}`, p)),
    list: block.list?.map((item, i) => text(b, `list.${i}`, item as string)),
    after: block.after?.map((p, i) => text(b, `after.${i}`, p)),
    table: block.table && {
      // The dates are calculated for the current IST year by the server; the caption names that year.
      caption: block.table.caption && t("zodiac.sunIngress.tableCaption", { year }),
      head: block.table.head.map((h, i) => text(b, `table.head.${i}`, h)),
      rows: zodiacSigns.map((s) => [
        z.withVedic(s.name),
        range(s) ?? (ingress.state === "error" ? t("zodiac.sunIngress.unavailableShort") : "…"),
        z.element(s.element),
        z.lord(s.ruling),
      ]),
    },
  }));
  return <EducationSection layout="split" idPrefix="zodiac" title={t("zodiac.education.title", { defaultValue: "About Daily Horoscope" })} blocks={localized} faqs={faqs} disclaimer={t("zodiac.education.disclaimer", { defaultValue: DISCLAIMER })} />;
}
