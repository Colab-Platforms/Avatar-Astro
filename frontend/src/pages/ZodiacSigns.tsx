import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import { findRashi, rashiPath, useZodiacText, zodiacSigns } from "@/data/zodiacData";
import AboutAudioPlayer from "@/components/astrology/AboutAudioPlayer";
import RashiProfileCard from "@/components/zodiac/RashiProfileCard";
import RashiPicker from "@/components/zodiac/RashiPicker";
import TodayReadingCard from "@/components/zodiac/TodayReadingCard";
import HoroscopeStreakPanel from "@/features/horoscopeStreak/HoroscopeStreakPanel";
import ZodiacEducation from "@/components/ZodiacEducation";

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
  const select = (key: string) => setParams((p) => { const q = new URLSearchParams(p); q.set("rashi", key); return q; }, { replace: true });

  return (
    <div className="relative z-10 min-h-screen pb-12 pt-24 md:pt-28" data-testid="daily-horoscope-page">
      <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-8">
        {/* A. Heading */}
        <header className="mb-6 text-center">
          <h1 className="font-display text-4xl font-bold tracking-wider text-[#301607] md:text-5xl">{FEATURES.zodiac.name}</h1>
          <div className="mx-auto mt-3 h-px w-24 bg-gradient-to-r from-transparent via-[#592209] to-transparent" aria-hidden="true" />
          <p className="mx-auto mt-3 max-w-2xl text-base text-[#6B4A37] md:text-lg">{FEATURES.zodiac.subtitle}</p>
        </header>

        {/* B. Selected Rashi + Daily Streak */}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" data-testid="landing-top">
          <RashiProfileCard
            sign={sign}
            action={
              <Link to={rashiPath(sign)} data-testid="read-full-profile" className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#592209] px-6 text-sm font-semibold text-[#F5E9D6] hover:bg-[#461B07] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E58A45]">
                {t("zodiac.page.readFullProfile")} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            }
          />
          <HoroscopeStreakPanel />
        </div>

        {/* C. The twelve Rashis */}
        <section className="mt-8" aria-labelledby="twelve-h">
          <h2 id="twelve-h" className="mb-3 text-center text-sm font-semibold uppercase tracking-[0.3em] text-[#592209]" style={{ fontFamily: "'Cinzel', Georgia, serif" }}>{t("zodiac.landing.twelve")}</h2>
          <RashiPicker selected={sign.name} onSelect={(s) => select(s.rashi)} />
        </section>

        {/* D. Today's reading, short profile, audio */}
        <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]" data-testid="landing-bottom">
          <TodayReadingCard sign={sign} />
          <section aria-labelledby="about-sign-h" data-testid="about-sign-card" className="flex flex-col rounded-xl border border-[#592209]/20 bg-[#FBF5EC] p-4 shadow-[0_2px_8px_rgba(89,34,9,0.08)] sm:p-5">
            <h2 id="about-sign-h" className="font-display text-2xl font-bold text-[#301607]">{t("zodiac.landing.about", { sign: z.sign(sign.name) })}</h2>
            <ul className="mt-3 space-y-1.5 text-[#301607]">
              {sign.traits.map((_, i) => <li key={i} className="flex items-center gap-2"><Check className="h-4 w-4 shrink-0 text-[#592209]" aria-hidden /> {z.trait(sign, i)}</li>)}
            </ul>
            <Link to={rashiPath(sign)} className="mt-auto inline-flex min-h-[44px] items-center gap-1.5 pt-3 text-sm font-semibold text-[#592209] underline-offset-2 hover:underline">{t("zodiac.landing.learnMore")} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </section>
          <div data-testid="landing-audio"><AboutAudioPlayer toolSlug={FEATURES.zodiac.id} className="w-full" /></div>
        </div>

        {/* G. Education */}
        <ZodiacEducation />
      </div>
    </div>
  );
};

export default ZodiacSigns;
