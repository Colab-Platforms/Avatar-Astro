import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import { findRashi, rashiPath, useZodiacText, zodiacSigns } from "@/data/zodiacData";
import AboutAudioPlayer from "@/components/astrology/AboutAudioPlayer";
import { LandingProfile, LandingRashiRail, LandingWheel } from "@/components/zodiac/LandingParts";
import TodayReadingCard from "@/components/zodiac/TodayReadingCard";
import HoroscopeStreakPanel from "@/features/horoscopeStreak/HoroscopeStreakPanel";
import ZodiacEducation from "@/components/ZodiacEducation";

// Page-scoped: line the site Back pill up with this page's content column (it is placed at 24px from the edge by the layout).
const ZS_CSS = `
@media (min-width: 1024px) { [data-testid="site-back"] { margin-left: max(8px, calc((100vw - 1200px) / 2 + 8px)); } }
`;

/**
 * Daily Horoscope landing page: the selected Rashi next to the Daily Streak, the twelve Rashis, today's reading summary, a short
 * profile and the audio player, then the education block. Choosing a Rashi here only changes what is shown (and the ?rashi= link);
 * the streak is completed on the Rashi page, by reading today's horoscope there.
 */
const ZodiacSigns = () => {
  useFeatureTitle(FEATURES.zodiac);
  const { t } = useTranslation();
  const z = useZodiacText();
  const [params, setParams] = useSearchParams();
  const sign = useMemo(() => findRashi(params.get("rashi") ?? "") ?? zodiacSigns[0], [params]);
  // Auto mode, as before: the Rashis step on by themselves every 2.5 s; a click pauses it and it resumes after 10 s of no activity.
  const [auto, setAuto] = useState(true);
  const idx = zodiacSigns.findIndex((x) => x.name === sign.name);
  const go = (key: string) => setParams((p) => { const q = new URLSearchParams(p); q.set("rashi", key); return q; }, { replace: true });
  useEffect(() => {
    if (!auto) return;
    const id = window.setTimeout(() => go(zodiacSigns[(idx + 1) % zodiacSigns.length].rashi), 2500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, idx]);
  useEffect(() => {
    if (auto) return;
    const id = window.setTimeout(() => setAuto(true), 10000);
    return () => window.clearTimeout(id);
  }, [auto, idx]);
  const select = (key: string) => { setAuto(false); go(key); };

  return (
    <div className="relative z-10 min-h-screen pb-10 pt-[60px] sm:pt-10 md:pt-6" data-testid="daily-horoscope-page">
      <style>{ZS_CSS}</style>
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
        {/* A. Hero: the heading beside a fine Rashi wheel that follows the selected Rashi */}
        <header className="mb-3 grid items-center gap-3 sm:grid-cols-2 sm:gap-6 lg:mb-4" data-testid="landing-hero">
          <div className="text-center sm:text-left">
            <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.2em] text-[#8E4F43] sm:text-xs sm:tracking-[0.24em]">
              {t("zodiac.landing.eyebrow", { defaultValue: "Vedic Astrology \u2022 Daily Insights" })}
            </p>
            <h1 className="font-semibold leading-[1.1] text-[#45232a]" style={{ fontFamily: "'Cinzel', Georgia, serif", fontSize: "clamp(1.625rem, 1.2rem + 1.7vw, 2.375rem)" }}>{FEATURES.zodiac.name}</h1>
            <p className="mx-auto mt-2 max-w-[30rem] text-[15px] leading-[1.6] text-[#805B58] [text-wrap:balance] sm:mx-0 md:text-base">{FEATURES.zodiac.subtitle}</p>
          </div>
          <LandingWheel selected={sign.name} className="mx-auto h-[136px] w-[136px] shrink-0 sm:h-[200px] sm:w-[200px] md:h-[240px] md:w-[240px] lg:h-[280px] lg:w-[280px] sm:justify-self-center" />
        </header>

        {/* B. The twelve Rashis, one slim rail */}
        <section aria-labelledby="twelve-h">
          <h2 id="twelve-h" className="sr-only">{t("zodiac.landing.twelve")}</h2>
          <LandingRashiRail selected={sign.name} onSelect={(s) => select(s.rashi)} />
        </section>

        {/* C. The selected Rashi and today's reading, beside the Daily Streak and the audio */}
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)] lg:gap-6" data-testid="landing-top">
          <motion.div
            key={sign.name}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="rounded-2xl border border-[#B8924A]/35 bg-[#FFF8F3] p-5 shadow-[0_10px_34px_-24px_rgba(84,32,46,0.45)] sm:p-6"
            data-testid="landing-stage"
          >
            <LandingProfile
              sign={sign}
              action={
                <Link to={rashiPath(sign)} data-testid="read-full-profile" className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#54202e]/45 px-5 text-sm font-semibold text-[#54202e] transition-colors hover:bg-[#F5DCD0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B96F58]">
                  {t("zodiac.page.readFullProfile")} <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              }
            />
            <div className="my-5 h-px bg-gradient-to-r from-transparent via-[#B8924A]/50 to-transparent" aria-hidden="true" />
            <TodayReadingCard sign={sign} />
            <section aria-labelledby="about-sign-h" data-testid="about-sign-card" className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-[#F5DCD0]/45 px-4 py-3">
              <h2 id="about-sign-h" className="text-sm font-semibold uppercase tracking-[0.12em] text-[#54202e]" style={{ fontFamily: "'Cinzel', Georgia, serif" }}>{t("zodiac.landing.about", { sign: z.sign(sign.name) })}</h2>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-[#45232a]">
                {sign.traits.map((_, i) => <li key={i} className="flex items-center gap-1.5"><Check className="h-4 w-4 shrink-0 text-[#54202e]" aria-hidden /> {z.trait(sign, i)}</li>)}
              </ul>
              <Link to={rashiPath(sign)} className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#54202e] underline-offset-2 hover:underline sm:ml-auto">{t("zodiac.landing.learnMore")} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            </section>
          </motion.div>

          <aside className="space-y-5" aria-label={t("streak.dailyStreak")}>
            <HoroscopeStreakPanel className="!bg-[#54202e] border border-[#B8924A]/40 !shadow-[0_10px_34px_-24px_rgba(84,32,46,0.6)]" />
            <div data-testid="landing-audio"><AboutAudioPlayer toolSlug={FEATURES.zodiac.id} className="w-full" /></div>
          </aside>
        </div>

        {/* D. Education */}
        <ZodiacEducation />
      </div>
    </div>
  );
};

export default ZodiacSigns;
