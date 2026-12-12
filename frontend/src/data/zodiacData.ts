import { useTranslation } from 'react-i18next';
import { useGlossary } from '@/i18n/glossary';
import { grahaWithSanskrit, rashiByVedic, rashiPrimary, rashiSecondary, rashiWithVedic } from '@/lib/rashiNames';

/**
 * One of the twelve Vedic Rashis (sidereal zodiac, Lahiri). `name` is the stable internal id (it keys images, translations and the
 * horoscope API). It is ALSO the familiar English name shown first in English ("Gemini"), with the Vedic name beside it
 * ("Mithuna Rashi · मिथुन"): see lib/rashiNames.ts. Only the display name is English: every position, date and reading is sidereal.
 * Index order is the sidereal order, Mesha first.
 *
 * The Sun's transit dates are NOT stored here: they change from year to year and are calculated by the server (lib/sunIngress.ts).
 */
export interface ZodiacSign {
  name: string;
  /** URL / API key: the Vedic Rashi name in lower case ("mesha"). */
  rashi: string;
  symbol: string;
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
  /** The classical Vedic lord of the Rashi (no outer planets). */
  ruling: string;
  traits: string[];
  strengths: string[];
  weaknesses: string[];
  compatibility: string[];
  description: string;
  color: string;
}

export const zodiacSigns: ZodiacSign[] = [
  {
    name: 'Aries',
    rashi: 'mesha',
    symbol: '♈',
    element: 'Fire',
    ruling: 'Mars',
    traits: ['Courageous', 'Determined', 'Confident', 'Enthusiastic'],
    strengths: ['Leadership', 'Honesty', 'Optimism'],
    weaknesses: ['Impatience', 'Impulsiveness', 'Aggression'],
    compatibility: ['Leo', 'Sagittarius', 'Gemini', 'Aquarius'],
    description: 'The Ram charges forward with unbridled passion and courage, blazing trails where others fear to tread.',
    color: 'hsl(0, 80%, 50%)',
  },
  {
    name: 'Taurus',
    rashi: 'vrishabha',
    symbol: '♉',
    element: 'Earth',
    ruling: 'Venus',
    traits: ['Reliable', 'Patient', 'Practical', 'Devoted'],
    strengths: ['Dependability', 'Persistence', 'Sensuality'],
    weaknesses: ['Stubbornness', 'Possessiveness', 'Inflexibility'],
    compatibility: ['Virgo', 'Capricorn', 'Cancer', 'Pisces'],
    description: 'The Bull embodies earthly pleasures and steadfast determination, building lasting foundations with unwavering resolve.',
    color: 'hsl(120, 40%, 40%)',
  },
  {
    name: 'Gemini',
    rashi: 'mithuna',
    symbol: '♊',
    element: 'Air',
    ruling: 'Mercury',
    traits: ['Adaptable', 'Outgoing', 'Intelligent', 'Curious'],
    strengths: ['Communication', 'Versatility', 'Wit'],
    weaknesses: ['Indecisiveness', 'Nervousness', 'Inconsistency'],
    compatibility: ['Libra', 'Aquarius', 'Aries', 'Leo'],
    description: 'The Twins dance between worlds, their quicksilver minds weaving connections and sparking conversations wherever they go.',
    color: 'hsl(45, 100%, 50%)',
  },
  {
    name: 'Cancer',
    rashi: 'karka',
    symbol: '♋',
    element: 'Water',
    ruling: 'Moon',
    traits: ['Intuitive', 'Sentimental', 'Compassionate', 'Protective'],
    strengths: ['Loyalty', 'Empathy', 'Tenacity'],
    weaknesses: ['Moodiness', 'Pessimism', 'Clinginess'],
    compatibility: ['Scorpio', 'Pisces', 'Taurus', 'Virgo'],
    description: 'The Crab carries the wisdom of the tides, nurturing those they love with fierce devotion beneath their protective shell.',
    color: 'hsl(200, 60%, 50%)',
  },
  {
    name: 'Leo',
    rashi: 'simha',
    symbol: '♌',
    element: 'Fire',
    ruling: 'Sun',
    traits: ['Creative', 'Passionate', 'Generous', 'Warm-hearted'],
    strengths: ['Leadership', 'Charisma', 'Creativity'],
    weaknesses: ['Arrogance', 'Stubbornness', 'Self-centeredness'],
    compatibility: ['Aries', 'Sagittarius', 'Gemini', 'Libra'],
    description: 'The Lion radiates golden warmth, commanding attention with natural majesty and inspiring others with their generous heart.',
    color: 'hsl(35, 100%, 50%)',
  },
  {
    name: 'Virgo',
    rashi: 'kanya',
    symbol: '♍',
    element: 'Earth',
    ruling: 'Mercury',
    traits: ['Analytical', 'Hardworking', 'Kind', 'Practical'],
    strengths: ['Attention to detail', 'Reliability', 'Modesty'],
    weaknesses: ['Criticism', 'Worry', 'Perfectionism'],
    compatibility: ['Taurus', 'Capricorn', 'Cancer', 'Scorpio'],
    description: 'The Maiden tends the garden of life with meticulous care, finding beauty in order and meaning in service.',
    color: 'hsl(140, 50%, 45%)',
  },
  {
    name: 'Libra',
    rashi: 'tula',
    symbol: '♎',
    element: 'Air',
    ruling: 'Venus',
    traits: ['Diplomatic', 'Gracious', 'Fair-minded', 'Social'],
    strengths: ['Harmony', 'Justice', 'Partnership'],
    weaknesses: ['Indecisiveness', 'Avoidance', 'Self-pity'],
    compatibility: ['Gemini', 'Aquarius', 'Leo', 'Sagittarius'],
    description: 'The Scales seek balance in all things, weaving harmony between opposing forces with elegance and grace.',
    color: 'hsl(300, 50%, 60%)',
  },
  {
    name: 'Scorpio',
    rashi: 'vrishchika',
    symbol: '♏',
    element: 'Water',
    ruling: 'Mars',
    traits: ['Resourceful', 'Brave', 'Passionate', 'Stubborn'],
    strengths: ['Determination', 'Loyalty', 'Intuition'],
    weaknesses: ['Jealousy', 'Secretiveness', 'Resentfulness'],
    compatibility: ['Cancer', 'Pisces', 'Virgo', 'Capricorn'],
    description: 'The Scorpion delves into the depths of the soul, transforming through intensity and emerging with profound wisdom.',
    color: 'hsl(350, 70%, 35%)',
  },
  {
    name: 'Sagittarius',
    rashi: 'dhanu',
    symbol: '♐',
    element: 'Fire',
    ruling: 'Jupiter',
    traits: ['Generous', 'Idealistic', 'Humorous', 'Adventurous'],
    strengths: ['Optimism', 'Freedom', 'Philosophy'],
    weaknesses: ['Tactlessness', 'Impatience', 'Overconfidence'],
    compatibility: ['Aries', 'Leo', 'Libra', 'Aquarius'],
    description: 'The Archer aims for the stars, their arrow of truth flying toward distant horizons of knowledge and adventure.',
    color: 'hsl(270, 60%, 50%)',
  },
  {
    name: 'Capricorn',
    rashi: 'makara',
    symbol: '♑',
    element: 'Earth',
    ruling: 'Saturn',
    traits: ['Responsible', 'Disciplined', 'Self-control', 'Ambitious'],
    strengths: ['Patience', 'Practicality', 'Persistence'],
    weaknesses: ['Pessimism', 'Stubbornness', 'Coldness'],
    compatibility: ['Taurus', 'Virgo', 'Scorpio', 'Pisces'],
    description: 'The Sea-Goat climbs steadily toward the summit, their ancient wisdom guiding them through any challenge.',
    color: 'hsl(220, 30%, 40%)',
  },
  {
    name: 'Aquarius',
    rashi: 'kumbha',
    symbol: '♒',
    element: 'Air',
    ruling: 'Saturn',
    traits: ['Progressive', 'Original', 'Independent', 'Humanitarian'],
    strengths: ['Innovation', 'Vision', 'Humanitarianism'],
    weaknesses: ['Aloofness', 'Rebelliousness', 'Unpredictability'],
    compatibility: ['Gemini', 'Libra', 'Aries', 'Sagittarius'],
    description: 'The Water Bearer pours forth streams of innovation, their visionary mind reshaping the future for all humanity.',
    color: 'hsl(190, 70%, 50%)',
  },
  {
    name: 'Pisces',
    rashi: 'meena',
    symbol: '♓',
    element: 'Water',
    ruling: 'Jupiter',
    traits: ['Compassionate', 'Artistic', 'Intuitive', 'Gentle'],
    strengths: ['Empathy', 'Creativity', 'Wisdom'],
    weaknesses: ['Escapism', 'Idealism', 'Martyrdom'],
    compatibility: ['Cancer', 'Scorpio', 'Taurus', 'Capricorn'],
    description: 'The Fish swim through cosmic waters, their souls touching the infinite and bringing dreams into reality.',
    color: 'hsl(240, 50%, 60%)',
  },
];

/**
 * Rashis traditionally counted as friendly to each other: those whose lords are the same graha or mutual natural friends
 * (Naisargika maitri, the table the Graha Maitri koota of Ashtakoota uses). It is a traditional pointer for reflection; the actual
 * matching score uses both Moon Rashis and Nakshatras (Kundali Matching).
 */
const MUTUAL_FRIENDS: Record<string, string[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'], Moon: ['Sun'], Mars: ['Sun', 'Jupiter'], Mercury: ['Venus'], Jupiter: ['Sun', 'Mars'], Venus: ['Mercury', 'Saturn'], Saturn: ['Venus'],
};
export const friendlyRashis = (sign: ZodiacSign): string[] =>
  zodiacSigns.filter((o) => o.name !== sign.name && (o.ruling === sign.ruling || MUTUAL_FRIENDS[sign.ruling].includes(o.ruling))).map((o) => o.name);

/** Canonical URL for a Rashi page. */
export const rashiPath = (sign: ZodiacSign): string => `/zodiac/${sign.rashi}`;
/** Finds a Rashi by its key ("mesha") or by the older sign id used in earlier URLs ("aries"). */
export const findRashi = (slug: string): ZodiacSign | undefined => {
  const s = slug.toLowerCase();
  return zodiacSigns.find((z) => z.rashi === s || z.name.toLowerCase() === s || (s === 'vrischika' && z.rashi === 'vrishchika'));
};

// The static lists above are placeholders for the Rashi-friendship rule, which is the single source of `compatibility`.
zodiacSigns.forEach((z) => { z.compatibility = friendlyRashis(z); });

export const horoscopeCategories = ['Love', 'Career', 'Health', 'Lucky Numbers'];

/**
 * Translated look-ups for the static sign data above. The data keeps its English values and ids; the English text is the
 * `defaultValue`, and each item has a stable key (`zodiac.sign.<Name>.<field>`). Sign and planet names go through lib/rashiNames.ts.
 */
export function useZodiacText() {
  const { t } = useTranslation();
  const { g } = useGlossary();
  return {
    /** Primary display name of a Rashi given by its internal id: "Gemini" in English, the language's own name (मिथुन) elsewhere. */
    sign: (name: string) => rashiPrimary(name),
    /** The secondary Vedic line under a primary name: "Mithuna Rashi · मिथुन" in English. */
    vedic: (name: string) => rashiSecondary(name),
    /** Primary name with the Vedic name in brackets, for running text and compact labels: "Gemini (Mithuna Rashi)". */
    withVedic: (name: string) => rashiWithVedic(name),
    /** A Rashi given by its Sanskrit name as the server writes it ("Mesha"): its primary display name. */
    rashiName: (rashi: string) => { const r = rashiByVedic(rashi); return r ? rashiPrimary(r.sign) : rashi; },
    /** Graha name (Mars, Saturn ...) in the chosen language. */
    planet: (name: string) => g('planet', name),
    /** A Rashi lord with its Sanskrit graha name: "Mercury (Budha)" in English. */
    lord: (name: string) => grahaWithSanskrit(name),
    element: (element: string) => t(`zodiac.element.${element}`, { defaultValue: element }),
    description: (z: ZodiacSign) => t(`zodiac.sign.${z.name}.description`, { defaultValue: z.description }),
    trait: (z: ZodiacSign, i: number) => t(`zodiac.sign.${z.name}.traits.${i}`, { defaultValue: z.traits[i] }),
    strength: (z: ZodiacSign, i: number) => t(`zodiac.sign.${z.name}.strengths.${i}`, { defaultValue: z.strengths[i] }),
    weakness: (z: ZodiacSign, i: number) => t(`zodiac.sign.${z.name}.weaknesses.${i}`, { defaultValue: z.weaknesses[i] }),
  };
}
