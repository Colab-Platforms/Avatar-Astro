import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { PALM_LINES, PalmPhoto, type PalmPhotoData } from "./PalmPhoto";
import { measureTrace } from "@/lib/palmAnalysis/tracing";
import type { PalmObservation } from "../../../../backend/src/modules/palmistry/observation";
import type { StandardReport } from "../../../../backend/src/modules/palmistry/report";

interface ReportProps {
  report: StandardReport;
  photo: PalmPhotoData;
  observation: PalmObservation;
  onRetake: () => void;
  onEdit: () => void;
}

export function PalmStandardReport({ report, photo, observation, onRetake, onEdit }: ReportProps) {
  const { t, i18n } = useTranslation();
  const geometry = photo.frame.geometry;
  const paths = Object.fromEntries(PALM_LINES.map((id) => [id, observation.lines[id]?.path]));
  const locale = i18n.resolvedLanguage ?? "en";
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });

  return (
    <article data-testid="palm-results" className="space-y-6 sm:space-y-8">
      <header className="space-y-2">
        <h1 className="t-h1 text-[#301607]">{t("palm.standard.reportTitle")}</h1>
        <p className="max-w-[68ch] text-sm leading-relaxed text-[#4A2E1F] sm:text-base">{t("palm.standard.reportIntro")}</p>
      </header>
      <div className="grid items-start gap-6 md:grid-cols-2 lg:gap-8">
        <figure className="flex min-w-0 flex-col items-center space-y-2.5 md:items-start">
          <PalmPhoto photo={photo} paths={paths} />
          <figcaption className="text-sm text-[#6B4A37]">{t("palm.standard.overlayCaption")}</figcaption>
        </figure>
        <section className="space-y-4 rounded-2xl border border-[#592209]/15 bg-[#FBF5EC] p-5 shadow-sm sm:p-6">
          <h2 className="t-h2 text-xl text-[#301607] sm:text-2xl">{t("palm.standard.geometryTitle")}</h2>
          <dl data-testid="palm-measures" className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2.5 text-sm">
            <dt className="text-[#6B4A37]">{t("palm.results.handInPhoto")}</dt>
            <dd className="font-medium text-[#301607]">{t(`palm.handedness.${report.handednessInPhoto}`)}</dd>
            {report.handDominance && <>
              <dt className="text-[#6B4A37]">{t("palm.standard.dominance")}</dt>
              <dd className="font-medium text-[#301607]">{t(`palm.handedness.${report.handDominance}`)}</dd>
            </>}
            <dt className="text-[#6B4A37]">{t("palm.standard.handType")}</dt>
            <dd className="font-medium text-[#301607]">{t(`palm.hand.${geometry.handType}.label`, { defaultValue: geometry.handType })}</dd>
            <dt className="text-[#6B4A37]">{t("palm.results.palmRatio")}</dt>
            <dd className="font-medium tabular-nums text-[#301607]">{number.format(geometry.palmWidthToLengthRatio)}</dd>
            <dt className="text-[#6B4A37]">{t("palm.results.thumbAngle")}</dt>
            <dd className="font-medium tabular-nums text-[#301607]">{number.format(geometry.thumbAngleDeg)}°</dd>
            {Object.entries(geometry.fingerLengthRatios).map(([finger, ratio]) => (
              <div key={finger} className="contents">
                <dt className="text-[#6B4A37]">{t(`palm.standard.finger.${finger}`)}</dt>
                <dd className="font-medium tabular-nums text-[#301607]">{number.format(ratio)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <section className="space-y-4 rounded-2xl border border-[#592209]/15 bg-[#FBF5EC] p-5 shadow-sm sm:p-6">
        <h2 className="t-h2 text-xl text-[#301607] sm:text-2xl">{t("palm.standard.linesTitle")}</h2>
        <dl className="divide-y divide-[#592209]/10">
          {PALM_LINES.map((id) => {
            const line = observation.lines[id];
            const status = report.observedLines[id] ?? "NOT_OBSERVED";
            const measure = line?.status === "DETECTED" && line.path
              ? measureTrace(line.path, geometry.palmWidthToLengthRatio)
              : undefined;
            return <div key={id} className="py-3.5 first:pt-1 last:pb-1">
              <dt className="font-semibold text-[#301607]">{t(`palm.standard.lines.${id}`)}</dt>
              <dd className="mt-1 space-y-2 text-sm text-[#4A2E1F]">
                <p className="text-[#6B4A37]">{
                  line?.status === "DETECTED" && line.provenance === "AUTOMATICALLY_DETECTED"
                    ? t("palm.standard.status.autoDetected", { defaultValue: "Automatically detected (unconfirmed)" })
                    : t(`palm.standard.status.${status}`)
                }</p>
                {line?.status === "DETECTED" && <>
                  {measure && <p>{t("palm.standard.arcLength", { length: number.format(measure.arcLength) })}</p>}
                  <ul className="flex flex-wrap gap-x-4 gap-y-1">
                    {Object.entries(line.characteristics ?? {}).map(([key, value]) =>
                      <li key={key}>{t(`palm.standard.characteristics.${key}`)}{" · "}{t(`palm.standard.values.${value}`)}</li>)}
                  </ul>
                </>}
              </dd>
            </div>;
          })}
        </dl>
      </section>
      <section className="space-y-5" aria-label={t("palm.standard.traditionalTitle")}>
        <h2 className="t-h2 text-xl text-[#301607] sm:text-2xl">{t("palm.standard.traditionalTitle")}</h2>
        {report.sections.length === 0 && <p className="text-sm text-[#4A2E1F]">{t("palm.standard.noRules")}</p>}
        {report.sections.map(({ category, items }) => (
          <section key={category} className="space-y-3">
            <h3 className="text-base font-semibold text-[#592209]">{t(`palm.standard.categories.${category}`, { defaultValue: category.replace(/-/g, " ") })}</h3>
            <ul className="space-y-3">
              {items.map((item) => {
                const hindi = (item as typeof item & { textHi?: string }).textHi;
                return <li key={item.ruleId} className="space-y-1.5 rounded-2xl border border-[#592209]/15 bg-[#FBF5EC] p-4 shadow-sm sm:p-5">
                  <p className="leading-relaxed text-[#301607]">{locale === "hi" && hindi ? hindi : t(item.localeKey, { defaultValue: item.text })}</p>
                  {item.modifiers.map((note) => <p className="text-sm text-[#4A2E1F]" key={note}>{note}</p>)}
                  {item.limitations && <p className="text-sm text-[#6B4A37]">{item.limitations}</p>}
                  <p className="text-xs text-[#6B4A37]">
                    {item.source}{" · "}{t(`palm.standard.schools.${item.school}`, { defaultValue: item.school })}
                    {item.expertReviewStatus === "unreviewed" && <span>{" · "}{t("palm.standard.unreviewed")}</span>}
                  </p>
                </li>;
              })}
            </ul>
          </section>
        ))}
      </section>
      <section className="space-y-2 rounded-2xl border border-[#592209]/15 bg-[#FBF5EC] p-5 shadow-sm sm:p-6">
        <h2 className="t-h2 text-xl text-[#301607] sm:text-2xl">{t("palm.standard.guidanceTitle")}</h2>
        <p className="leading-relaxed text-[#4A2E1F]">{t("palm.standard.guidance")}</p>
      </section>
      <section className="space-y-3 rounded-2xl border border-[#592209]/15 bg-[#FBF5EC] p-5 shadow-sm sm:p-6">
        <h2 className="t-h2 text-xl text-[#301607] sm:text-2xl">{t("palm.standard.limitationsTitle")}</h2>
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#4A2E1F]">
          <li>{t("palm.standard.limits.observation")}</li>
          <li>{t("palm.standard.limits.unsupported")}</li>
          <li>{t("palm.standard.limits.safety")}</li>
          <li>{t("palm.standard.unreviewed")}</li>
          {report.conflictsNoted.length > 0 && <li>{t("palm.standard.limits.conflicts")}</li>}
        </ul>
        {report.sources.length > 0 && <details className="rounded-xl border border-[#592209]/15 bg-[#F5E9D6]/50 p-3.5">
          <summary className="cursor-pointer font-semibold text-[#301607]">{t("palm.standard.sources")}</summary>
          <ul className="list-disc space-y-1 py-2 pl-5 text-sm text-[#4A2E1F]">{report.sources.map((source) => <li key={source}>{source}</li>)}</ul>
        </details>}
        <p className="text-xs text-[#6B4A37]">{t("palm.standard.engineInfo", { version: report.versions.ruleCatalogue })}</p>
      </section>
      <div className="flex flex-wrap gap-3 pt-1">
        <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#592209]/30 px-5 text-[#301607]" onClick={onEdit}>{t("palm.standard.editTraces")}</Button>
        <Button type="button" className="min-h-11 rounded-xl px-5" onClick={onRetake}>{t("palm.standard.retake")}</Button>
      </div>
    </article>
  );
}
