// Data and pure helpers for the Janam Kundali results view.
// Everything here is derived from the user's inputs: the Sun sign (date lookup) and the Life Path
// number (digit sum). The interpretive text is fixed per sign / number — nothing is random, and no
// planetary positions, houses or ascendant are calculated here (that is the Vedic engine's job).
import i18n from "@/i18n";
import loveInsightImg from "@/assets/insights/love.png";
import careerInsightImg from "@/assets/insights/career.png";
import moneyInsightImg from "@/assets/insights/money.png";
import healthInsightImg from "@/assets/insights/health.png";
import spiritualityInsightImg from "@/assets/insights/spirituality.png";
import zodiacAries from "@/assets/zodiac-gold/aries.png";
import zodiacTaurus from "@/assets/zodiac-gold/taurus.png";
import zodiacGemini from "@/assets/zodiac-gold/gemini.png";
import zodiacCancer from "@/assets/zodiac-gold/cancer.png";
import zodiacLeo from "@/assets/zodiac-gold/leo.png";
import zodiacVirgo from "@/assets/zodiac-gold/virgo.png";
import zodiacLibra from "@/assets/zodiac-gold/libra.png";
import zodiacScorpio from "@/assets/zodiac-gold/scorpio.png";
import zodiacSagittarius from "@/assets/zodiac-gold/sagittarius.png";
import zodiacCapricorn from "@/assets/zodiac-gold/capricorn.png";
import zodiacAquarius from "@/assets/zodiac-gold/aquarius.png";
import zodiacPisces from "@/assets/zodiac-gold/pisces.png";

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export function getLP(dob: string) {
  let s = dob.replace(/-/g, "").split("").map(Number).reduce((a, b) => a + b, 0);
  while (s > 9 && s !== 11 && s !== 22) s = String(s).split("").map(Number).reduce((a, b) => a + b, 0);
  return s;
}

export const ZODIAC_SYMBOLS: Record<string, string> = { Aries: "♈", Taurus: "♉", Gemini: "♊", Cancer: "♋", Leo: "♌", Virgo: "♍", Libra: "♎", Scorpio: "♏", Sagittarius: "♐", Capricorn: "♑", Aquarius: "♒", Pisces: "♓" };
export const ZODIAC_IMAGES: Record<string, string> = { Aries: zodiacAries, Taurus: zodiacTaurus, Gemini: zodiacGemini, Cancer: zodiacCancer, Leo: zodiacLeo, Virgo: zodiacVirgo, Libra: zodiacLibra, Scorpio: zodiacScorpio, Sagittarius: zodiacSagittarius, Capricorn: zodiacCapricorn, Aquarius: zodiacAquarius, Pisces: zodiacPisces };

export const ZODIAC_HERO_TRAITS: Record<string, string> = {
  Aries: "boldness, energy, and pioneering spirit", Taurus: "steadiness, sensuality, and quiet determination",
  Gemini: "curiosity, wit, and effortless charm", Cancer: "warmth, intuition, and emotional depth",
  Leo: "warmth, presence, and creative power", Virgo: "precision, humility, and quiet mastery",
  Libra: "charm, balance, and a refined sense of beauty", Scorpio: "intensity, magnetism, and fearless depth",
  Sagittarius: "optimism, adventure, and expansive vision", Capricorn: "discipline, ambition, and enduring strength",
  Aquarius: "originality, vision, and independent thinking", Pisces: "imagination, compassion, and dreamy intuition",
};

export const LIFE_PATH_TRAITS: Record<number, string> = {
  1: "leadership, independence, and pioneering drive", 2: "diplomacy, partnership, and gentle strength",
  3: "creativity, expression, and joyful communication", 4: "structure, reliability, and the discipline to build lasting things",
  5: "freedom, adaptability, and a hunger for new experience", 6: "nurturing, responsibility, and a devotion to home and community",
  7: "introspection, wisdom, and a search for deeper truth", 8: "ambition, influence, and the ability to build something meaningful",
  9: "compassion, idealism, and a global, humanitarian outlook", 11: "intuition, inspiration, and a heightened spiritual sensitivity",
  22: "vision paired with the discipline to make it real at scale", 33: "selfless compassion and a rare gift for healing others",
};

export const RASHI_BY_SIGN: Record<string, string> = { Aries: "Mesha", Taurus: "Vrishabha", Gemini: "Mithuna", Cancer: "Karka", Leo: "Simha", Virgo: "Kanya", Libra: "Tula", Scorpio: "Vrischika", Sagittarius: "Dhanu", Capricorn: "Makara", Aquarius: "Kumbha", Pisces: "Meena" };

export function formatCoord(v: number, pos: string, neg: string) {
  const d = v >= 0 ? pos : neg;
  return `${Math.abs(v).toFixed(2)}° ${i18n.t(`birthChart.compass.${d.toLowerCase()}`, { defaultValue: d })}`;
}

export function lifePathWorking(dob: string) {
  const digits = dob.replace(/-/g, "").split("").map(Number);
  const steps = [`${digits.join(" + ")} = ${digits.reduce((a, b) => a + b, 0)}`];
  let s = digits.reduce((a, b) => a + b, 0);
  while (s > 9 && s !== 11 && s !== 22) {
    const d = String(s).split("").map(Number);
    s = d.reduce((a, b) => a + b, 0);
    steps.push(`${d.join(" + ")} = ${s}`);
  }
  return steps;
}

export const INSIGHT_TABS = [
  { key: "love", label: "Love", image: loveInsightImg, color: "#9B2C1D" },
  { key: "career", label: "Career", image: careerInsightImg, color: "#54202e" },
  { key: "money", label: "Money", image: moneyInsightImg, color: "#45232a" },
  { key: "health", label: "Health", image: healthInsightImg, color: "#54202e" },
  { key: "spirituality", label: "Spirituality", image: spiritualityInsightImg, color: "#54202e" },
] as const;

export const INSIGHT_EXTRA: Record<string, { advice: string; pattern: string; focus: string; growth: string }> = {
  love: { advice: "Choose partners who respect your depth and support your dreams.", pattern: "You seek depth, honesty, and real emotional connection.", focus: "Open your heart without fear.", growth: "Balance protecting yourself with staying vulnerable." },
  career: { advice: "Focus your energy on one path — mastery beats scattered effort.", pattern: "You thrive when your work aligns with your values.", focus: "Commit fully to one path before chasing the next.", growth: "Let others carry some of the weight too." },
  money: { advice: "Patient, values-aligned decisions build your most lasting wealth.", pattern: "You build wealth through patience and smart timing.", focus: "Track where your money actually goes.", growth: "Take calculated risks instead of only playing safe." },
  health: { advice: "Balance mind, body, and emotion — small daily rituals compound.", pattern: "Your body reflects your emotional state closely.", focus: "Prioritize rest as much as ambition.", growth: "Build small sustainable habits, not extreme resets." },
  spirituality: { advice: "Trust the quiet voice within; it already knows the way forward.", pattern: "You're drawn to meaning beyond the material.", focus: "Make space for stillness and reflection.", growth: "Trust intuition even without full proof." },
};

export function getInsightText(category: string, zodiac: string, name: string, lifePath: number) {
  const n = name || "You", lp = lifePath || 7, z = zodiac || "Leo";
  const maps: Record<string, Record<string, string>> = {
    career: {
      Aries: `${n}, your Aries fire drives you toward leadership roles. Entrepreneurship, athletics management, emergency services, or any path requiring bold decision-making suits you perfectly. Life Path ${lp} amplifies your ability to start ventures others fear to begin.`,
      Taurus: `${n}, your Taurus nature thrives in finance, real estate, architecture, music, or luxury brands. You build wealth slowly and surely — your Life Path ${lp} energy rewards patience with extraordinary long-term returns.`,
      Gemini: `${n}, your Gemini mind excels in communication-heavy careers — journalism, marketing, teaching, software development, or content creation. Life Path ${lp} gives you the adaptability to master multiple disciplines simultaneously.`,
      Cancer: `${n}, your Cancer sensitivity makes you extraordinary in psychology, healthcare, hospitality, real estate, or any role involving deep human care. Life Path ${lp} positions you to build things that nurture others.`,
      Leo: `${n}, your Leo energy was born for the spotlight — entertainment, leadership, brand building, politics, or any stage where your confidence inspires others. Life Path ${lp} amplifies your natural magnetism.`,
      Virgo: `${n}, your Virgo precision excels in data science, medicine, research, editing, nutrition, or any field demanding mastery of detail. Life Path ${lp} gives your analytical mind an extraordinary edge.`,
      Libra: `${n}, your Libra energy thrives in law, diplomacy, design, fashion, psychology, or any field requiring refined judgment. Life Path ${lp} draws you toward roles where you create balance and beauty.`,
      Scorpio: `${n}, your Scorpio intensity suits investigation, psychology, surgery, finance, research, or any path requiring penetrating insight. Life Path ${lp} gives you the focus to uncover what others cannot see.`,
      Sagittarius: `${n}, your Sagittarius spirit thrives in travel, philosophy, publishing, higher education, international business, or entrepreneurship. Life Path ${lp} keeps expanding your world in ways that feel like destiny.`,
      Capricorn: `${n}, your Capricorn ambition is built for executive roles, engineering, finance, government, or long-term enterprise building. Life Path ${lp} rewards your discipline with authority and legacy.`,
      Aquarius: `${n}, your Aquarius vision belongs in technology, social innovation, science, humanitarian work, or startup culture. Life Path ${lp} positions you as someone who changes systems, not just works within them.`,
      Pisces: `${n}, your Pisces imagination flourishes in art, music, healing, spirituality, film, or any path where intuition leads. Life Path ${lp} connects your inner world to a higher creative purpose.`,
    },
    love: {
      Aries: `${n}, your Aries heart loves passionately and fully — but you need a partner who matches your intensity without being overwhelmed by it. Love often arrives unexpectedly through competitive or adventurous encounters.`,
      Taurus: `${n}, your Taurus soul craves deep, loyal, sensual connection. You take time to trust, but once you do, you love for life. A grounded, affectionate partner who values stability will complete your world.`,
      Gemini: `${n}, your Gemini spirit needs a partner who stimulates your mind as much as your heart. Intellectual chemistry is your love language. You may find deep love through conversation and shared ideas.`,
      Cancer: `${n}, your Cancer heart gives everything — sometimes too much. You are learning to receive love as generously as you give it. Your ideal partner provides the safe harbor your soul has always needed.`,
      Leo: `${n}, your Leo heart demands to be seen, celebrated, and adored — and you give that back tenfold. You attract admirers easily, but deep love comes when someone matches your loyalty, not just your light.`,
      Virgo: `${n}, your Virgo love is devoted, thoughtful, and quietly profound. You show love through acts of service and careful attention — your partner needs to recognize these subtle expressions.`,
      Libra: `${n}, your Libra soul was literally made for partnership. You are at your best when deeply loved, and give extraordinary beauty back. A connection of rare elegance is either present or approaching.`,
      Scorpio: `${n}, your Scorpio love is all-or-nothing — no shallow connections satisfy you. You sense your partner's soul before you know their name. When you find your equal, the bond is unbreakable.`,
      Sagittarius: `${n}, your Sagittarius heart loves freely and needs a partner who is a companion, not a cage. Love that expands your world — through travel, philosophy, shared adventures — is what sustains you.`,
      Capricorn: `${n}, your Capricorn heart is deeply loyal but cautious with vulnerability. You love through commitment and acts of security. Your ideal partner respects your ambition and celebrates your drive.`,
      Aquarius: `${n}, your Aquarius heart needs intellectual and spiritual connection above all. You love unconventionally, deeply, and often unexpectedly. Your ideal partner is your best friend first.`,
      Pisces: `${n}, your Pisces heart loves with a depth that borders on spiritual. You feel your partner's emotions as your own. Protecting your sensitive energy while staying open is your love journey.`,
    },
    money: {
      Aries: `${n}, your wealth comes through bold initiative and first-mover advantage. You are wired to spot opportunities before the crowd — channel your energy into one focused direction and let compounding do the rest.`,
      Taurus: `${n}, your wealth is built through consistency, property, and long-term investments. Start early, invest in tangibles, and trust that your steady pace will out-earn those who sprint and crash.`,
      Gemini: `${n}, your wealth potential is highest in communication, media, or multi-income streams. Your adaptability is your financial superpower — but avoid spreading too thin across too many ideas.`,
      Cancer: `${n}, your wealth often comes through real estate, family business, or caring-based enterprises. You build financial security instinctively, but must overcome the fear of charging what you're worth.`,
      Leo: `${n}, your wealth comes through personal brand, performance, and leadership. People pay premium prices for your charisma and confidence — build platforms, not just jobs.`,
      Virgo: `${n}, your wealth is built through mastery, systems, and impeccable execution. Investing in your own skills and building efficient income systems generates significant long-term wealth.`,
      Libra: `${n}, your wealth flows through partnerships, aesthetics, and high-end markets. Business partnerships and creative ventures aligned with beauty and harmony are your most natural wealth channels.`,
      Scorpio: `${n}, your wealth comes through deep research, strategic investment, and transformational work. Financial power grows when you combine investigative instinct with long-term compounding.`,
      Sagittarius: `${n}, your wealth comes through expansion — international ventures, publishing, teaching, or entrepreneurship at scale. Building systems around your freedom-loving nature is key to lasting abundance.`,
      Capricorn: `${n}, your wealth is almost inevitable given enough time. Real estate, equities, and strategic career advancement build a legacy that outlasts you — start now, time is your greatest asset.`,
      Aquarius: `${n}, your wealth comes through innovation and disruption. You see solutions others don't, and the market rewards that vision — technology and intellectual property are your highest-return channels.`,
      Pisces: `${n}, your wealth comes through creative work, intuitive investments, and often unexpected sources. Your imagination is literally monetizable — many Pisces build wealth through art or healing work.`,
    },
    health: {
      Aries: `${n}, your competitive fire needs regular physical outlets — intense workouts, sports, or martial arts keep your energy balanced. Watch for impulsive injuries when you push too hard, too fast.`,
      Taurus: `${n}, your body craves comfort, good food, and steady rhythms. Build gentle, consistent movement into your life, and watch your tendency to indulge past the point of balance.`,
      Gemini: `${n}, your nervous system runs fast and restless. Breathing exercises, regular sleep, and reducing mental overstimulation protect you from anxiety and burnout more than any diet.`,
      Cancer: `${n}, your emotional world and physical health are deeply linked — stress shows up in your stomach and sleep first. Gentle self-care rituals and time near water restore you quickly.`,
      Leo: `${n}, your heart, quite literally, is your power center. Cardiovascular health and joyful movement keep your natural vitality burning bright without burning out.`,
      Virgo: `${n}, you are naturally attuned to your body's signals, sometimes to the point of worry. Trust routines over obsession — rest is as productive as any task on your list.`,
      Libra: `${n}, balance is your body's love language — in diet, sleep, and relationships alike. Gentle detox habits and calm environments serve you especially well.`,
      Scorpio: `${n}, your intensity runs deep, including physically. Regular release — through intense exercise, therapy, or creative expression — keeps buried tension from settling in.`,
      Sagittarius: `${n}, you feel best in motion — travel, sport, and open spaces keep your spirit and body aligned. Watch for restlessness turning into overexertion or skipped recovery.`,
      Capricorn: `${n}, discipline serves you well physically, but don't let ambition override rest. Pace yourself for the marathon, not the sprint, as you build your long-term legacy.`,
      Aquarius: `${n}, your energy runs on innovation and stimulation — circulation and nervous system health benefit from grounding practices that pull you out of your head.`,
      Pisces: `${n}, your sensitive system absorbs the energy around you, for better or worse. Time alone, water-based rest, and protecting your sleep are essential for you.`,
    },
    spirituality: {
      Aries: `${n}, you were born to ignite. Your purpose is to courageously begin what others are afraid to start. Life Path ${lp} confirms your soul mission is one of pioneering and activation.`,
      Taurus: `${n}, you were born to build. Your purpose is to create lasting beauty, stability, and abundance — not just for yourself, but as a model for others. Life Path ${lp} anchors this mission.`,
      Gemini: `${n}, you were born to connect and communicate. Your purpose is to bridge worlds and translate complex truths into understanding. Life Path ${lp} amplifies your role as a messenger.`,
      Cancer: `${n}, you were born to nurture and protect. Your purpose is to create emotional safety for others. Life Path ${lp} confirms your deepest power is making others feel truly seen.`,
      Leo: `${n}, you were born to inspire. Your purpose is to shine so brightly that others find permission to do the same. Life Path ${lp} places you in a mission of leadership and generosity.`,
      Virgo: `${n}, you were born to perfect and heal. Your purpose is to bring order, health, and precision to a chaotic world. Life Path ${lp} confirms a soul mission of devoted service.`,
      Libra: `${n}, you were born to harmonize. Your purpose is to bring beauty, fairness, and balance into every relationship you touch. Life Path ${lp} confirms you as a cosmic bridge-builder.`,
      Scorpio: `${n}, you were born to transform. Your purpose is to descend into the depths and emerge with truths that change lives. Life Path ${lp} marks you as a catalyst for evolution.`,
      Sagittarius: `${n}, you were born to expand. Your purpose is to seek truth at the edge of the known world. Life Path ${lp} confirms a soul mission of teaching and spiritual liberation.`,
      Capricorn: `${n}, you were born to master and lead. Your purpose is to build structures that endure beyond your lifetime. Life Path ${lp} confirms a mission of disciplined greatness.`,
      Aquarius: `${n}, you were born to revolutionize. Your purpose is to see the future others cannot imagine. Life Path ${lp} marks you as a visionary whose work serves all of humanity.`,
      Pisces: `${n}, you were born to transcend. Your purpose is to dissolve boundaries between the seen and unseen through art, compassion, and spiritual depth. Life Path ${lp} confirms this calling.`,
    },
  };
  const cat = maps[category] ? category : "career";
  const m = maps[cat];
  const key = m[z] ? z : "Leo";
  return i18n.t(`birthChart.insightText.${cat}.${key}`, { n, lp, defaultValue: m[key] });
}
