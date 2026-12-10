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
    <article data-testid="palm-results" className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{t("palm.standard.reportTitle")}</h1>
        <p className="max-w-[68ch] text-sm text-muted-foreground">{t("palm.standard.reportIntro")}</p>
      </header>
      <div className="grid items-start gap-6 md:grid-cols-2">
        <figure className="min-w-0 space-y-2">
          <PalmPhoto photo={photo} paths={paths} />
          <figcaption className="text-sm text-muted-foreground">{t("palm.standard.overlayCaption")}</figcaption>
        </figure>
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{t("palm.standard.geometryTitle")}</h2>
          <dl data-testid="palm-measures" className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-sm">
            <dt>{t("palm.results.handInPhoto")}</dt>
            <dd>{t(`palm.handedness.${report.handednessInPhoto}`)}</dd>
            {report.handDominance && <>
              <dt>{t("palm.standard.dominance")}</dt>
              <dd>{t(`palm.handedness.${report.handDominance}`)}</dd>
            </>}
            <dt>{t("palm.standard.handType")}</dt>
            <dd>{t(`palm.hand.${geometry.handType}.label`, { defaultValue: geometry.handType })}</dd>
            <dt>{t("palm.results.palmRatio")}</dt>
            <dd>{number.format(geometry.palmWidthToLengthRatio)}</dd>
            <dt>{t("palm.results.thumbAngle")}</dt>
            <dd>{number.format(geometry.thumbAngleDeg)}°</dd>
            {Object.entries(geometry.fingerLengthRatios).map(([finger, ratio]) => (
              <div key={finger} className="contents">
                <dt>{t(`palm.standard.finger.${finger}`)}</dt>
                <dd>{number.format(ratio)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <section className="space-y-3 border-t border-border pt-5">
        <h2 className="text-xl font-semibold">{t("palm.standard.linesTitle")}</h2>
        <dl className="divide-y divide-border">
          {PALM_LINES.map((id) => {
            const line = observation.lines[id];
            const status = report.observedLines[id] ?? "NOT_OBSERVED";
            const measure = line?.status === "DETECTED" && line.path
              ? measureTrace(line.path, geometry.palmWidthToLengthRatio)
              : undefined;
            return <div key={id} className="py-3">
              <dt className="font-semibold">{t(`palm.standard.lines.${id}`)}</dt>
              <dd className="space-y-2 text-sm">
                <p className="text-muted-foreground">{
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
      <section className="space-y-4 border-t border-border pt-5" aria-label={t("palm.standard.traditionalTitle")}>
        <h2 className="text-xl font-semibold">{t("palm.standard.traditionalTitle")}</h2>
        {report.sections.length === 0 && <p>{t("palm.standard.noRules")}</p>}
        {report.sections.map(({ category, items }) => (
          <section key={category} className="space-y-2">
            <h3 className="font-semibold">{t(`palm.standard.categories.${category}`, { defaultValue: category.replace(/-/g, " ") })}</h3>
            <ul className="space-y-3">
              {items.map((item) => {
                const hindi = (item as typeof item & { textHi?: string }).textHi;
                return <li key={item.ruleId} className="space-y-1 rounded-xl border border-border p-4">
                  <p>{locale === "hi" && hindi ? hindi : t(item.localeKey, { defaultValue: item.text })}</p>
                  {item.modifiers.map((note) => <p className="text-sm" key={note}>{note}</p>)}
                  {item.limitations && <p className="text-sm text-muted-foreground">{item.limitations}</p>}
                  <p className="text-xs text-muted-foreground">
                    {item.source}{" · "}{t(`palm.standard.schools.${item.school}`, { defaultValue: item.school })}
                    {item.expertReviewStatus === "unreviewed" && <span>{" · "}{t("palm.standard.unreviewed")}</span>}
                  </p>
                </li>;
              })}
            </ul>
          </section>
        ))}
      </section>
      <section className="space-y-2 border-t border-border pt-5">
        <h2 className="text-xl font-semibold">{t("palm.standard.guidanceTitle")}</h2>
        <p>{t("palm.standard.guidance")}</p>
      </section>
      <section className="space-y-2 border-t border-border pt-5">
        <h2 className="text-xl font-semibold">{t("palm.standard.limitationsTitle")}</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>{t("palm.standard.limits.observation")}</li>
          <li>{t("palm.standard.limits.unsupported")}</li>
          <li>{t("palm.standard.limits.safety")}</li>
          <li>{t("palm.standard.unreviewed")}</li>
          {report.conflictsNoted.length > 0 && <li>{t("palm.standard.limits.conflicts")}</li>}
        </ul>
        {report.sources.length > 0 && <details className="rounded-xl border border-border p-3">
          <summary className="cursor-pointer font-semibold">{t("palm.standard.sources")}</summary>
          <ul className="list-disc space-y-1 py-2 pl-5 text-sm">{report.sources.map((source) => <li key={source}>{source}</li>)}</ul>
        </details>}
        <p className="text-xs text-muted-foreground">{t("palm.standard.engineInfo", { version: report.versions.ruleCatalogue })}</p>
      </section>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={onEdit}>{t("palm.standard.editTraces")}</Button>
        <Button type="button" onClick={onRetake}>{t("palm.standard.retake")}</Button>
      </div>
    </article>
  );
}
