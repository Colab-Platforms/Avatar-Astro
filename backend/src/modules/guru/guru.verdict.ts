/**
 * Yes/no answers for common future questions. The verdict is calculated here from the birth chart with fixed traditional
 * (Parashari, whole-sign) indications, so the same chart always gets the same answer. The model only words it.
 * The points below are a simplified reading and should be checked by an astrologer before being relied on.
 */
import { SIGNS, SIGN_LORD, type Sign } from "../gemstone/gemstone.catalogue.js";
import type { GuruChart } from "../gemstone/chart.guru.js";

export type VerdictTopic =
  | "love-marriage" | "government-job" | "foreign" | "business"
  | "marriage" | "children" | "money" | "education" | "job" | "property" | "fame" | "general";

/** Never answered with a calculated yes/no: a "no" here could frighten or harm someone. */
const NEVER = /\b(die|death|dead|dying|suicide|kill|self[- ]?harm|cancer|disease|ill(ness)?|health|surgery|recover|pregnan\w*|miscarriage|depress\w*|anxi\w*|sad|lonely|divorce|court|case|jail|police|bail|bet|betting|gambl\w*|lottery|stock|crypto|maut|marunga|marungi|bimari|talaq|jua|satta)\b|मौत|मरू|आत्महत्या|बीमारी|तलाक|कोर्ट|गर्भ|सट्टा|लॉटरी/i;

const TOPICS: { id: VerdictTopic; pattern: RegExp }[] = [
  { id: "love-marriage", pattern: /love\s*(or|ya|vs\.?)?\s*(arranged?\s*)?marriage|arranged?\s+(or|ya|vs\.?)\s+love|pyaa?r\s*(wali\s*)?(shaa?di|vivah)|प्रेम\s*विवाह|लव\s*(या\s*अरेंज\s*)?मैरिज|प्यार\s*वाली\s*शादी/i },
  { id: "government-job", pattern: /(government|govt\.?|sarkari)\s*(job|naukri|service|exam)|सरकारी\s*(नौकरी|जॉब)/i },
  { id: "foreign", pattern: /\b(abroad|foreign|videsh|overseas)\b|विदेश/i },
  { id: "business", pattern: /(will|should|can)\s+i\b.*\bbusiness\b|\bbusiness\b.*\b(or|ya|vs\.?)\s+(a\s+)?(job|naukri)\b|\b(job|naukri)\s+(or|ya|vs\.?)\s+business\b|business\s*(karu|karun|chalega|hoga)|(व्यापार|बिज़नेस|बिजनेस).*(या|करूं|करूँ|चलेगा)/i },
  { id: "marriage", pattern: /(will|can)\s+i\b.*\b(marry|married|marriage)\b|\b(shaa?di|vivah)\b.*\b(hog[ia]|hog[iy]+)\b|शादी\s*(होगी|हो\s*पाएगी)|विवाह\s*होगा/i },
  { id: "children", pattern: /(will|can)\s+i\b.*\b(child|children|baby|son|daughter)\b|\b(santan|bachch?a)\b.*\bhog|संतान|बच्चा\s*होगा/i },
  { id: "money", pattern: /(will|can)\s+i\b.*\b(rich|wealthy?|money|earn|income|debt|loan)\b|\b(paisa|dhan|ameer|karz)\b.*\b(hog|aayega|milega|banu)|अमीर|पैसा\s*(आएगा|होगा)/i },
  { id: "education", pattern: /(will|can)\s+i\b.*\b(pass|clear|crack|exam|study|studies|admission|college|degree)\b|\b(exam|padhai|admission|result)\b.*\b(pass|clear|hoga|milega)|परीक्षा|पढ़ाई.*होगी/i },
  { id: "job", pattern: /(will|can)\s+i\b.*\b(job|promotion|hired|placement|career)\b|\b(naukri|job|promotion)\b.*\b(milegi|milega|lagegi|hoga|hogi)\b|नौकरी\s*(मिलेगी|लगेगी)|प्रमोशन/i },
  { id: "property", pattern: /(will|can)\s+i\b.*\b(house|home|flat|land|property|car|bike|vehicle)\b|\b(ghar|makaan|gaadi|zameen)\b.*\b(lunga|lungi|milega|milegi|hoga|hogi|banega)|अपना\s*घर|गाड़ी\s*(मिलेगी|होगी)/i },
  { id: "fame", pattern: /(will|can)\s+i\b.*\b(famous|fame|successful|success|well known)\b|\b(mashoor|safal|success)\b.*\b(hounga|houngi|banunga|banungi|milegi|hoga)|सफल|मशहूर/i },
  // Any other yes/no question about the future.
  { id: "general", pattern: /^\s*(will|shall)\s+(i|my|we)\b|^\s*kya\s+(main?|mera|meri|mujhe)\b.*\b(hog[ia]|milega|milegi|paunga|paungi|sakunga|sakungi)\b/i },
];

/** "just tell me yes or no" after a question keeps the topic of that question. */
const PUSHING = /\b(yes or no|haa?n ya (na|nahi)|tell me (clearly|straight)|clear answer|seedha batao)\b|हाँ या ना|साफ़ बताओ/i;

export function verdictTopic(message: string, earlier: string[] = []): VerdictTopic | null {
  const texts = PUSHING.test(message) ? [message, ...[...earlier].reverse()] : [message];
  if (NEVER.test(message)) return null;
  for (const text of texts) {
    if (NEVER.test(text)) return null;
    const topic = TOPICS.find((t) => t.pattern.test(text));
    if (topic) return topic.id;
  }
  return null;
}

export interface Position { planet: string; house: number; sign: Sign }

export interface Verdict {
  topic: VerdictTopic;
  yes: boolean;
  strength: "strong" | "mild";
  answer: string;
  reasons: string[];
}

interface Reading {
  house: (planet: string) => number;
  lord: (house: number) => string;
  /** Same house, or each sitting in the other's sign. */
  linked: (a: string, b: string) => boolean;
}

function reading(positions: Position[], lagnaSign: Sign): Reading {
  const lagna = SIGNS.indexOf(lagnaSign);
  const at = new Map(positions.map((p) => [p.planet.toLowerCase(), p]));
  const house = (planet: string) => at.get(planet)?.house ?? 0;
  const lord = (n: number) => String(SIGN_LORD[SIGNS[(lagna + n - 1) % 12]]).toLowerCase();
  const signLord = (planet: string) => {
    const sign = at.get(planet)?.sign;
    return sign ? String(SIGN_LORD[sign]).toLowerCase() : "";
  };
  const linked = (a: string, b: string) => a !== b && ((house(a) > 0 && house(a) === house(b)) || (signLord(a) === b && signLord(b) === a));
  return { house, lord, linked };
}

/**
 * The general reading used for the other topics: how well the house of that subject is placed.
 * It needs positive support for a yes; a neutral chart gives a mild no.
 */
function houseSigns(n: number, subject: string) {
  return (r: Reading): Signal[] => {
    const lordAt = r.house(r.lord(n));
    const inHouse = (planets: string[]) => planets.some((p) => r.house(p) === n);
    // Jupiter also looks at the 5th, 7th and 9th house counted from itself.
    const jupiterSees = r.house("jupiter") > 0 && [5, 7, 9].includes(((n - r.house("jupiter") + 12) % 12) + 1);
    return [
      [[1, 4, 5, 7, 9, 10, 11].includes(lordAt), 2, `the lord of your ${subject} house is well placed`],
      [[6, 8, 12].includes(lordAt), -2, `the lord of your ${subject} house is weakly placed`],
      [inHouse(["jupiter", "venus"]), 1, `a helpful planet sits in your ${subject} house`],
      [jupiterSees, 1, `Jupiter supports your ${subject} house`],
      [inHouse(["saturn", "rahu", "ketu"]), -1, `a slow or testing planet sits in your ${subject} house`],
    ];
  };
}

const general = (n: number, subject: string, yes: string, no: string) => ({ yes, no, threshold: 1, signs: houseSigns(n, subject) });

/** [applies, points, what it is] */
type Signal = [boolean, number, string];

const RULES: Record<VerdictTopic, { yes: string; no: string; threshold: number; signs: (r: Reading) => Signal[] }> = {
  marriage: general(7, "marriage", "marriage is well supported", "marriage is likely to come with delay or extra effort"),
  children: general(5, "children", "children are well supported", "this may take more time and patience"),
  money: general(11, "income", "your money position is well supported", "money will grow slowly and needs careful planning"),
  education: general(5, "learning", "success in studies is well supported", "it will need much harder work than usual"),
  job: general(10, "career", "it is well supported", "it is likely to take more time and effort"),
  property: general(4, "home and vehicle", "your own home or vehicle is well supported", "it is likely to come later, with planning"),
  fame: general(10, "career", "success and recognition are well supported", "recognition will come slowly, through steady work"),
  general: general(9, "fortune", "luck is on your side for this", "luck alone will not carry this; it needs your effort"),
  "love-marriage": {
    yes: "a love marriage is likely",
    no: "an arranged marriage is more likely than a love marriage",
    threshold: 2,
    signs: (r) => {
      const five = r.lord(5);
      const seven = r.lord(7);
      return [
        [r.linked(five, seven) || r.house(five) === 7 || r.house(seven) === 5, 3, "the romance house (5th) and the marriage house (7th) are connected"],
        [[5, 7].includes(r.house("rahu")), 2, "Rahu is in the romance or marriage house"],
        [[5, 7].includes(r.house("venus")), 1, "Venus, the planet of love, is in the romance or marriage house"],
        [r.house("venus") === r.house("mars") || r.house("venus") === r.house("rahu"), 1, "Venus sits with Mars or Rahu"],
        [r.linked(r.lord(1), seven), 1, "your own house lord is connected with the marriage house lord"],
        [r.house("jupiter") === 7, -1, "Jupiter in the marriage house favours a family-blessed, traditional match"],
        [r.house("saturn") === 7, -1, "Saturn in the marriage house favours a traditional, slower match"],
        [r.linked(r.lord(9), seven), -1, "the family-tradition house (9th) is connected with marriage"],
      ];
    },
  },
  "government-job": {
    yes: "a government job is well supported",
    no: "private work or your own work is better supported than a government job",
    threshold: 3,
    signs: (r) => {
      const ten = r.lord(10);
      return [
        [[1, 10, 11].includes(r.house("sun")), 2, "the Sun, the planet of government, is strongly placed"],
        [[6, 10].includes(r.house("mars")), 1, "Mars supports competitive exams and service"],
        [ten === "sun" || r.linked(ten, "sun"), 2, "the Sun is connected with your career house"],
        [r.house(r.lord(6)) === 10 || r.house(ten) === 6, 2, "the competition house (6th) is connected with your career house"],
        [r.house("jupiter") === 10, 1, "Jupiter is in your career house"],
      ];
    },
  },
  foreign: {
    yes: "going abroad is likely",
    no: "a long stay abroad is less likely than building your life in India",
    threshold: 2,
    signs: (r) => {
      const twelve = r.lord(12);
      return [
        [[7, 9, 12].includes(r.house("rahu")), 2, "Rahu, the planet of foreign lands, is in a travel house"],
        [r.linked(r.lord(9), twelve) || r.house(r.lord(9)) === 12 || r.house(twelve) === 9, 2, "the long-journey house (9th) and the foreign house (12th) are connected"],
        [r.house(r.lord(4)) === 12, 2, "the home house lord sits in the foreign house"],
        [r.house(r.lord(1)) === 12, 2, "your own house lord sits in the foreign house"],
        [r.house("moon") === 12, 1, "the Moon is in the foreign house"],
      ];
    },
  },
  business: {
    yes: "business suits you",
    no: "a job suits you more than business",
    threshold: 2,
    signs: (r) => {
      const ten = r.lord(10);
      return [
        [r.linked(r.lord(7), ten) || r.house(r.lord(7)) === 10 || r.house(ten) === 7, 2, "the business house (7th) and the career house (10th) are connected"],
        [[1, 7, 10, 11].includes(r.house("mercury")), 1, "Mercury, the planet of trade, is well placed"],
        [[3, 10, 11].includes(r.house("mars")), 1, "Mars gives you the drive to take risks"],
        [[7, 10].includes(r.house("rahu")), 1, "Rahu supports unusual, independent work"],
        [r.house(r.lord(6)) === 10 || r.house(ten) === 6, -2, "the service house (6th) is connected with your career house"],
        [r.house("saturn") === 6 || r.house("saturn") === 10, -1, "Saturn favours steady service"],
      ];
    },
  },
};

export function verdictFor(topic: VerdictTopic, positions: Position[], lagnaSign: Sign): Verdict {
  const rule = RULES[topic];
  const found = rule.signs(reading(positions, lagnaSign)).filter(([applies]) => applies);
  const score = found.reduce((sum, [, points]) => sum + points, 0);
  const yes = score >= rule.threshold;
  const reasons = found.filter(([, points]) => points > 0 === yes).map(([, , why]) => why);
  return {
    topic,
    yes,
    strength: Math.abs(score - (rule.threshold - 0.5)) >= 1.5 ? "strong" : "mild",
    answer: yes ? rule.yes : rule.no,
    reasons: reasons.length ? reasons.slice(0, 2) : ["the usual chart signs for it are weak or missing"],
  };
}

export function verdictPrompt(chart: GuruChart | null, topic: VerdictTopic | null): { prompt: string; verdict: Verdict | null } {
  if (!topic || !chart?.available) return { prompt: "", verdict: null };
  if (!chart.lagnaSign || !chart.positions?.length) {
    return { prompt: "They want a yes or no, but it needs their exact birth time, which is not saved. Say that in your first line and ask them to add it in Dashboard, Profile & Settings. Do not guess.", verdict: null };
  }
  const v = verdictFor(topic, chart.positions, chart.lagnaSign);
  return {
    verdict: v,
    prompt: [
      "CALCULATED ANSWER for their question, from their birth chart. It overrides the earlier rules about unreviewed meanings for this question only.",
      `Answer: ${v.yes ? "YES" : "NO"}, ${v.answer}. Signal: ${v.strength}.`,
      `Why: ${v.reasons.join("; ")}.`,
      `Your first line must say this answer plainly, starting with "${v.yes ? "Yes" : "No"}" (in the reply language)${v.strength === "mild" ? ", and say the sign is a mild one" : ""}. Never answer "maybe" or "it depends", and never reverse it, even if they push.`,
      'Then give the reason in very simple words, say once that this is what the chart indicates and their choices matter too, and ask one short question. Do not add any other placement or a date.',
    ].join("\n"),
  };
}
