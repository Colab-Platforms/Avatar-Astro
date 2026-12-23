import { Link } from "react-router-dom";
import { ArrowRight, RotateCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { rashiPath, useZodiacText, type ZodiacSign } from "@/data/zodiacData";
import { intlTag } from "@/features/muhurat/format";
import { useDailyReading, useToday } from "./DailySignExperience";

/** "Tuesday, 22 December 2026" for a YYYY-MM-DD key, in the chosen language. */
const dateLabel = (key: string) => new Intl.DateTimeFormat(intlTag(), { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));

/**
 * "Today's Horoscope" on the Daily Horoscope page, the focus of the page: the opening of today's real reading (the same
 * reading the profile page shows, from the same service), set as a readable passage. Nothing is written here. Opening the page,
 * choosing a Rashi or seeing this summary does NOT count towards the Daily Streak: only the full reading on the Rashi page does.
 */
export default function TodayReadingCard({ sign }: { sign: ZodiacSign }) {
  const { t } = useTranslation();
  const z = useZodiacText();
  const today = useToday();
  const { load, retry } = useDailyReading(sign.name, today);
  return (
    <section aria-labelledby="today-card-h" data-testid="today-reading-card">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="today-card-h" className="text-xl font-semibold uppercase tracking-[0.08em] text-[#54202e] sm:text-[22px]" style={{ fontFamily: "'Cinzel', Georgia, serif" }}>{t("horoscope.daily.todayTitle")}</h2>
        <time dateTime={today} className="text-sm text-[#805B58]">{dateLabel(today)}</time>
      </div>
      {load.state === "loading" && <div className="space-y-2.5 border-l-2 border-[#B8924A]/60 pl-4" role="status" aria-label={t("horoscope.daily.loading")}><div className="h-4 w-full animate-pulse rounded bg-[#54202e]/10" /><div className="h-4 w-11/12 animate-pulse rounded bg-[#54202e]/10" /><div className="h-4 w-4/5 animate-pulse rounded bg-[#54202e]/10" /></div>}
      {load.state === "ready" && <p className="max-w-[66ch] border-l-2 border-[#B8924A]/70 pl-4 text-[17px] leading-[1.75] text-[#45232a] sm:text-[18px]" data-testid="today-excerpt">{load.data.sections.overview}</p>}
      {(load.state === "unavailable" || load.state === "error") && (
        <div role="alert" data-testid="today-card-unavailable" className="border-l-2 border-[#B8924A]/70 pl-4">
          <p className="text-[#805B58]">{load.state === "unavailable" ? t("horoscope.daily.unavailableTitle", { sign: z.sign(sign.name) }) : t("horoscope.daily.errorTitle")}</p>
          <button type="button" onClick={retry} className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#54202e] px-4 text-sm font-semibold text-[#FCEAE1] hover:bg-[#722E40]"><RotateCw className="h-4 w-4" aria-hidden /> {t("horoscope.daily.tryAgain")}</button>
        </div>
      )}
      <Link to={`${rashiPath(sign)}#reading`} data-testid="read-complete" className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#54202e] px-6 text-sm font-semibold text-[#FCEAE1] transition-colors hover:bg-[#722E40] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B96F58]">
        {t("zodiac.landing.readComplete")} <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </section>
  );
}
