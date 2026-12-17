import { useTranslation } from "react-i18next";
import { Moon, Orbit, Sparkles } from "lucide-react";
import type { EducationBlock } from "@/components/EducationSection";
import AstrologyGuideSection from "@/components/astrology/guide/AstrologyGuideSection";
import { FEATURES } from "@/data/featureCatalog";
import { FEATURE_FAQS } from "@/data/featureFaqs";

const blocks: EducationBlock[] = [
  {
    heading: "What Is a Janma Kundali?",
    paragraphs: [
      "A Janma Kundali is the Vedic birth chart: a map of the sky at the exact moment and place you were born. Vedic astrologers read it from the signs (Rashis), lunar mansions (Nakshatras) and houses that the Sun, Moon and planets occupied.",
      "This Seva calculates the key parts of that chart: your Janma Rashi (Chandra Rashi, the Moon's sidereal sign), Surya Rashi (the Sun's sidereal sign), Janma Nakshatra and its pada, the Lagna (ascendant) with the planets in their Rashis and houses when you give an exact birth time, and the Panchang of your birth. It also shows a numerology Life Path number, which is a separate tradition.",
    ],
  },
  {
    heading: "How Is It Calculated?",
    list: [
      "Your birth date, time and birthplace are used. The birthplace gives the latitude, longitude and time zone, so your local time is converted correctly to the real moment of birth.",
      "Planet positions come from a high-precision astronomical ephemeris. They are shifted to the sidereal (Nirayana) zodiac using the Lahiri ayanamsa, the standard used in India.",
      "The Lagna is the sign rising on the eastern horizon at your birth time and place. Houses are counted whole-sign, with the Lagna sign as the 1st house.",
      "The Panchang (Hindu month, Paksha, Tithi, Nakshatra, Yoga, Karana, Vara) comes from the real positions of the Sun and Moon, not from a calendar table.",
    ],
    ordered: true,
    after: [
      "The Rashi, Nakshatra, Lagna and Panchang are calculated for you. The written descriptions of each Rashi and the Life Path insights are traditional text written once for each sign or number.",
    ],
  },
  {
    heading: "What If I Don't Know My Birth Time?",
    list: [
      "Janma Rashi (Chandra Rashi) and Surya Rashi are stated only when the Sun or Moon stays in one sign for the whole day at your birthplace. If it changes sign that day, both possibilities are shown and marked uncertain.",
      "The Lagna, the houses and the planets' house placements are not calculated and are never guessed.",
      "The Moon's pada and the Vimshottari dasha need your exact birth time, so they are left out. The Panchang is worked out for local sunrise, and anything that changes during the day is marked uncertain.",
    ],
    after: [
      "If your birth time is only approximate, remember that the Lagna moves to the next sign about every two hours and advances roughly 1° every four minutes.",
    ],
  },
  {
    heading: "What Is Not Calculated?",
    paragraphs: [
      "This Seva does not calculate divisional charts such as the Navamsa, planetary strength (Shadbala), Ashtakavarga, yogas or predictions of events. Rahu and Ketu are the mean lunar nodes. If you want those readings, consult a qualified Vedic astrologer or full chart software.",
    ],
  },
  {
    heading: "How to Read Your Result",
    list: [
      "Surya Rashi: the sidereal sign of the Sun at your birth. In Vedic astrology it describes the self and vitality.",
      "Janma Rashi (Chandra Rashi): the sidereal sign of the Moon at your birth. It is the main sign used in Indian astrology for the mind and temperament.",
      "Nakshatra and pada: the lunar mansion of the Moon, one of 27 divisions of the zodiac, split into four padas.",
      "Panchang: the traditional almanac details for the day of birth.",
    ],
    after: [
      "Read these as traditional descriptions for reflection. Nothing here can tell you what will happen.",
    ],
  },
];

const faqs = FEATURE_FAQS.birthChart;

const DISCLAIMER =
  "This profile is offered for personal interest, cultural exploration and reflection. Astrology and numerology are traditional belief systems that are not scientifically proven, and the profile is not a prediction or professional advice.";

export default function BirthChartEducation() {
  const { t } = useTranslation();
  const tx = (key: string, english: string) => t(key, { defaultValue: english });
  const translated: EducationBlock[] = blocks.map((b, i) => ({
    ...b,
    heading: tx(`birthChart.education.b${i}.heading`, b.heading),
    paragraphs: b.paragraphs?.map((p, j) => tx(`birthChart.education.b${i}.paragraphs.${j}`, p)),
    list: b.list?.map((p, j) => tx(`birthChart.education.b${i}.list.${j}`, p as string)),
    after: b.after?.map((p, j) => tx(`birthChart.education.b${i}.after.${j}`, p)),
  }));
  const cards = [
    { id: "rashi", icon: Moon, title: tx("birthChart.education.cards.rashi.title", "Janma Rashi"), text: tx("birthChart.education.cards.rashi.text", "The zodiac sign the Moon was in at your birth. In Indian astrology it is the main sign used to describe the mind and temperament.") },
    { id: "nakshatra", icon: Sparkles, title: tx("birthChart.education.cards.nakshatra.title", "Nakshatra"), text: tx("birthChart.education.cards.nakshatra.text", "The lunar mansion the Moon was in: one of 27 divisions of the sky, each split into four padas.") },
    { id: "planets", icon: Orbit, title: tx("birthChart.education.cards.planets.title", "Planetary Positions"), text: tx("birthChart.education.cards.planets.text", "Where the Sun, Moon and planets stood in the signs and houses at your birth, when you give an exact birth time.") },
  ];
  return (
    <AstrologyGuideSection
      idPrefix="birthchart"
      eyebrow={tx("birthChart.education.eyebrow", "The Wisdom of Vedic Astrology")}
      heading={tx("birthChart.education.heading", "Understanding Your Janma Kundali")}
      intro={tx("birthChart.education.intro", "Your Janma Kundali is a map of the sky at the moment you were born. It shows where the Moon, Sun and planets stood, and Vedic astrology reads that map for reflection and self-understanding.")}
      cardsLabel={tx("birthChart.education.cardsLabel", "Key parts of a Janma Kundali")}
      cards={cards}
      audioToolSlug={FEATURES.birthChart.id}
      blocks={translated}
      faqs={faqs}
      faqHeading={t("gunaText.faq.heading")}
      faqText={(f) => ({
        question: f.id ? t(`${f.id}.question`, { defaultValue: f.question }) : f.question,
        answer: f.id ? t(`${f.id}.answer`, { defaultValue: f.answer }) : f.answer,
      })}
      disclaimer={tx("birthChart.education.disclaimer", DISCLAIMER)}
    />
  );
}
