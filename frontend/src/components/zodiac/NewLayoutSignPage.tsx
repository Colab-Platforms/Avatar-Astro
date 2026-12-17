import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight } from "lucide-react";
import AskDivyaSection from "@/features/guru/AskDivyaSection";
import { useZodiacText, zodiacSigns, rashiPath, type ZodiacSign } from "@/data/zodiacData";
import HoroscopeStreakPanel from "@/features/horoscopeStreak/HoroscopeStreakPanel";
import { reportReadingSeen } from "@/lib/horoscopeStreak";
import { useDailyReading, useToday } from "./DailySignExperience";
import { HoroscopeContent, HoroscopeTitlePanel, TarotShuffle } from "./SignDailyFeatures";
import RashiProfileCard from "./RashiProfileCard";
import RashiPicker from "./RashiPicker";
import { SunTransitPanel } from "./SunTransit";

const chip = "rounded-full border border-[#54202e]/25 bg-[#F5DCD0]/60 px-3 py-1 text-sm text-[#54202e]";
const chipLink = "inline-flex min-h-[44px] items-center rounded-full border border-[#54202e]/25 bg-[#F5DCD0]/60 px-4 text-sm text-[#54202e] hover:border-[#54202e] hover:bg-[#F5DCD0]"; // a tap target, 44px high
const card = "rounded-xl border border-[#54202e]/20 bg-[#FFF8F3] p-4 shadow-[0_2px_8px_rgba(84, 32, 46,0.06)]";
const h2 = "mb-3 font-display text-base uppercase tracking-[0.16em] text-[#54202e]";
const NOOP = () => {};

/**
 * The page for every Vedic Rashi (all twelve use it; pages/ZodiacDetail.tsx). Order:
 *   1. profile card (artwork, names, element, lord, description, Sun transit) beside today's date and the Daily Streak
 *   2. the twelve Rashis (links) for quick switching
 *   3. Explore More: Shuffle Cards, then today's reading (anchor #reading). Seeing the reading is what completes the streak.
 *   4. profile details: traits, strengths, areas to watch, friendly Rashis
 *   5. Beyond Your Rashi links, neighbouring signs, Ask Divya, disclaimer.
 * Today's reading is loaded once here and shared by the title panel and the content, so the Tarot deck can never reset it.
 */
const NewLayoutSignPage = ({ zodiac, prev, next, ruler, rulerLabel, elementNote }: {
  zodiac: ZodiacSign; prev: ZodiacSign; next: ZodiacSign; ruler: string; rulerLabel: string; elementNote: string;
}) => {
  void rulerLabel;
  const { t } = useTranslation();
  const z = useZodiacText();
  const today = useToday();
  const { load, retry } = useDailyReading(zodiac.name, today);
  const { hash } = useLocation();

  // "Read Complete Reading" on the landing page links here with #reading.
  useEffect(() => {
    if (hash !== "#reading") return;
    // The app scrolls to the top for ~4 frames after a route change (App.tsx forceScrollTop): jump after that, and again once the
    // reading has loaded (the page height changes).
    const id = window.setTimeout(() => document.getElementById("reading")?.scrollIntoView({ block: "start" }), 150);
    return () => clearTimeout(id);
  }, [hash, zodiac.name, load.state === "ready"]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="relative z-10 mx-auto w-full max-w-[1320px] overflow-x-clip page-top px-4 pb-6 sm:px-6 lg:px-8" data-layout="new">
      {/* 1. Profile, with today's date and the Daily Streak beside it */}
      <section aria-label={t("zodiac.detail.about")} data-testid="zodiac-profile">
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" data-testid="top-section">
          <RashiProfileCard sign={zodiac} as="h1" showEyebrow><SunTransitPanel sign={zodiac} /></RashiProfileCard>
          <aside data-testid="top-aside" aria-label={t("streak.dailyStreak")}>
            <HoroscopeStreakPanel />
          </aside>
        </div>
        <div className="mt-5"><HoroscopeTitlePanel sign={zodiac} load={load} today={today} /></div>

        {/* 2. The twelve Rashis */}
        <nav className="mt-6" aria-label={t("zodiac.landing.twelve")} data-testid="rashi-nav">
          <RashiPicker selected={zodiac.name} testId="rashi-picker" />
        </nav>
      </section>

      {/* 3. Explore More: Tarot Shuffle Cards, then the horoscope content */}
      <section id="reading" aria-labelledby="explore-h" className="mt-[var(--space-section)] scroll-mt-28 border-t border-[#54202e]/20 pt-[var(--space-block-lg)]" data-testid="explore-more">
        <h2 id="explore-h" className="mb-5 text-center font-display text-2xl uppercase tracking-[0.2em] text-[#54202e]">{t("zodiac.detail.exploreMore")}</h2>
        <TarotShuffle sign={zodiac} onShuffled={NOOP} onRevealed={NOOP} />
        <HoroscopeContent sign={zodiac} load={load} retry={retry} onRead={reportReadingSeen} />
      </section>

      {/* 4. Profile details */}
      <section className="mt-[var(--space-section)] grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={t("zodiac.detail.about")} data-testid="profile-details">
        <section className={card} aria-labelledby="traits-h">
          <h2 id="traits-h" className={h2}>{t("zodiac.detail.coreTraits")}</h2>
          <ul className="flex flex-wrap gap-2">
            {zodiac.traits.map((trait, i) => (
              <li key={trait} className={chip}>{z.trait(zodiac, i)}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-relaxed text-[#805B58]">{elementNote}</p>
        </section>

        <section className={card} aria-labelledby="strengths-h">
          <h2 id="strengths-h" className={h2}>{t("zodiac.detail.strengths")}</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-[#45232a] marker:text-[#54202e]">
            {zodiac.strengths.map((s, i) => (
              <li key={s}>{z.strength(zodiac, i)}</li>
            ))}
          </ul>
        </section>

        <section className={card} aria-labelledby="challenges-h">
          <h2 id="challenges-h" className={h2}>{t("zodiac.detail.areasToWatch")}</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-[#45232a] marker:text-[#54202e]">
            {zodiac.weaknesses.map((w, i) => (
              <li key={w}>{z.weakness(zodiac, i)}</li>
            ))}
          </ul>
        </section>

        <section className={card} aria-labelledby="compat-h">
          <h2 id="compat-h" className={h2}>{t("zodiac.detail.compatibleSigns")}</h2>
          <ul className="flex flex-wrap gap-2">
            {zodiac.compatibility.map((c) => (
              <li key={c}>
                <Link to={rashiPath(zodiacSigns.find((o) => o.name === c)!)} className={chipLink}>
                  {z.sign(c)}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-relaxed text-[#805B58]">{t("zodiac.detail.compatNote")}</p>
        </section>
      </section>

      {/* 5. Further reading and navigation */}
      <section className="mt-[var(--space-section)] rounded-xl border border-[#54202e]/20 bg-[#F5DCD0]/50 p-5 text-center md:p-6" aria-labelledby="next-h" data-testid="beyond-sun-sign">
        <h2 id="next-h" className={h2}>{t("zodiac.detail.beyondSunSign")}</h2>
        <p className="mx-auto mb-4 max-w-2xl text-[#805B58]">{t("zodiac.detail.exploreBody")}</p>
        <div className="flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/birth-chart" className="btn-outline-cosmic rounded-lg px-6 py-3">{t("zodiac.detail.linkKundali")}</Link>
          <Link to="/horoscopes" className="btn-outline-cosmic rounded-lg px-6 py-3">{t("zodiac.detail.linkHoroscope")}</Link>
          <Link to="/compatibility" className="btn-outline-cosmic rounded-lg px-6 py-3">{t("zodiac.detail.linkCompatibility")}</Link>
        </div>
      </section>

      <nav aria-label={t("zodiac.detail.otherSigns")} className="mt-[var(--space-block-lg)] flex items-center justify-between gap-4">
        <Link to={rashiPath(prev)} className="inline-flex min-h-[44px] items-center gap-2 text-[#54202e] hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {z.sign(prev.name)}
        </Link>
        <Link to={rashiPath(next)} className="inline-flex min-h-[44px] items-center gap-2 text-[#54202e] hover:underline">
          {z.sign(next.name)} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </nav>

      <AskDivyaSection feature="zodiac" context={`Viewing the ${zodiac.name} sign profile: element ${zodiac.element}, ruler ${ruler}. These are general traditional themes for the sign, not a personal chart.`} />

      <p className="mt-[var(--space-block-lg)] text-center text-sm italic leading-relaxed text-[#805B58]">
        {t("zodiac.detail.disclaimer")}
      </p>
    </main>
  );
};

export default NewLayoutSignPage;
