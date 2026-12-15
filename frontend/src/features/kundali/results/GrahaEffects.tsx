import { useTranslation } from "react-i18next";
import { useGlossary } from "@/i18n/glossary";
import { rashiWithVedic } from "@/lib/rashiNames";
import type { KundaliResult } from "../types";
import { GRAHA_DEVANAGARI, GRAHA_ORDER, GRAHA_SYMBOL, drishtiOf, signDignity } from "../grahaInfo";

/**
 * "What your planets are doing": an always-visible, plain-language graha→house
 * breakdown. For each calculated graha it shows the house it occupies (+ sign and
 * dignity), the houses it aspects (from the server's drishti data), and what that
 * means — composed only from fragments that are already translated elsewhere
 * (planet themes, house names/areas, and the planet-tip sentence templates).
 */
export default function GrahaEffects({ k }: { k: KundaliResult }) {
  const { t } = useTranslation();
  const { g } = useGlossary();
  if (!k.planets) return null;

  const houses = k.houses?.d1 ?? null;
  const present = GRAHA_ORDER.filter((p) => k.planets!.some((pl) => pl.planet === p));

  return (
    <section className="bc-card" data-testid="graha-effects" aria-label={t("kundali.results.sections.planets", { defaultValue: "What your planets are doing" })}>
      <h2 className="bc-title">{t("kundali.results.sections.planets", { defaultValue: "What your planets are doing" })}</h2>
      <p className="bc-sub">
        {t("kundali.results.sections.planetsCaption", { defaultValue: "Each graha, the house it sits in, the houses it aspects, and what that means." })}
      </p>
      <div className="bc-graha-grid">
        {present.map((p) => {
          const pl = k.planets!.find((x) => x.planet === p)!;
          const sign = pl.rashi.sign;
          const name = g("planet", p);
          const houseName = t(`birthChart.houses.${pl.house}.name`);
          const areas = t(`birthChart.houses.${pl.house}.areas`);
          const themes = t(`birthChart.planetInfo.${p}.themes`);
          const dignity = signDignity(p, sign);
          const dignityKind = dignity === "exalted" ? "exalt" : dignity === "debilitated" ? "debil" : null;
          const targets = drishtiOf(p, pl.house, houses)?.targets ?? [];
          return (
            <div className="bc-graha-row" data-planet={p} key={p}>
              <div className="bc-graha-lead">
                <span className="bc-graha-sym" aria-hidden>{GRAHA_SYMBOL[p]}</span>
                <div>
                  <div className="font-semibold text-[15.5px] text-[#45232A]">{name}</div>
                  <div className="text-xs text-[#805B58]" lang="hi">{GRAHA_DEVANAGARI[p]}</div>
                </div>
              </div>
              <div>
                <p className="where">
                  {t("birthChart.planetTip.placementLine", { house: pl.house, houseName, sign: rashiWithVedic(sign) })}
                  {dignityKind && (
                    <span className={`bc-pill bc-pill--${dignityKind}`}>
                      {dignity === "exalted"
                        ? t("birthChart.diagram.keyExalted", { defaultValue: "Exalted" })
                        : t("birthChart.diagram.keyDebilitated", { defaultValue: "Debilitated" })}
                    </span>
                  )}
                </p>
                {targets.length > 0 && (
                  <div>
                    {targets.map((x) => (
                      <span className="bc-chip" key={x.house}>
                        {t("birthChart.drishti.targetTitle", { house: x.house, houseName: t(`birthChart.houses.${x.house}.name`) })}
                      </span>
                    ))}
                  </div>
                )}
                <p className="mean mt-1 text-sm text-[#805B58]">
                  {t("birthChart.planetTip.significanceText", { name, themes, house: pl.house, areas })}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
