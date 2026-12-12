import { Link } from "react-router-dom";
import { ArrowRight, RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { rashiPath, useZodiacText, type ZodiacSign } from "@/data/zodiacData";
import { zodiacImages } from "@/data/zodiacImages";
import { useDailyReading, useToday } from "./DailySignExperience";

/**
 * "Today's Horoscope" summary on the Daily Horoscope page: the selected Rashi and the opening of today's real reading (the same
 * reading the profile page shows, from the same service). Nothing is written here. Opening the page, choosing a Rashi or seeing
 * this summary does NOT count towards the Daily Streak: only the full reading on the Rashi page does.
 */
export default function TodayReadingCard({ sign }: { sign: ZodiacSign }) {
  const { t } = useTranslation();
  const z = useZodiacText();
  const today = useToday();
  const { load, retry } = useDailyReading(sign.name, today);
  return (
    <section aria-labelledby="today-card-h" data-testid="today-reading-card" className="rounded-xl border border-[#54202e]/20 bg-[#FFF8F3] p-4 shadow-[0_2px_8px_rgba(84, 32, 46,0.08)] sm:p-5">
      <h2 id="today-card-h" className="font-display text-2xl font-bold text-[#45232a]">{t("horoscope.daily.todayTitle")}</h2>
      <div className="mt-3 grid gap-4 sm:grid-cols-[88px_minmax(0,1fr)] sm:items-start">
        <div className="flex items-center gap-3 sm:flex-col sm:gap-1 sm:text-center">
          <img src={zodiacImages[sign.name]} alt="" aria-hidden="true" className="h-16 w-16 object-contain" />
          <span className="leading-tight"><strong className="block text-[#45232a]">{z.sign(sign.name)}</strong><span className="text-sm text-[#805B58]">({z.vedic(sign.name).split(" · ")[0]})</span></span>
        </div>
        <div className="min-w-0">
          {load.state === "loading" && <div className="space-y-2" role="status" aria-label={t("horoscope.daily.loading")}><div className="h-4 w-full animate-pulse rounded bg-[#54202e]/10" /><div className="h-4 w-4/5 animate-pulse rounded bg-[#54202e]/10" /></div>}
          {load.state === "ready" && <p className="text-base leading-relaxed text-[#45232a]" data-testid="today-excerpt">{load.data.sections.overview}</p>}
          {(load.state === "unavailable" || load.state === "error") && (
            <div role="alert" data-testid="today-card-unavailable">
              <p className="text-[#805B58]">{load.state === "unavailable" ? t("horoscope.daily.unavailableTitle", { sign: z.sign(sign.name) }) : t("horoscope.daily.errorTitle")}</p>
              <button type="button" onClick={retry} className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#54202e] px-4 text-sm font-semibold text-[#FCEAE1] hover:bg-[#722E40]"><RotateCw className="h-4 w-4" aria-hidden /> {t("horoscope.daily.tryAgain")}</button>
            </div>
          )}
          <Link to={`${rashiPath(sign)}#reading`} data-testid="read-complete" className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#54202e]/50 px-5 text-sm font-semibold text-[#54202e] hover:bg-[#F5DCD0]">
            {t("zodiac.landing.readComplete")} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
