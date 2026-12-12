import { useTranslation } from "react-i18next";
import { AdvancedDetails } from "@/components/astrology/SimpleReading";
import { useZodiacText } from "@/data/zodiacData";
import { useGlossary } from "@/i18n/glossary";
import { intlTag } from "@/features/muhurat/format";
import type { VedicFactsPublic } from "@/lib/vedicFacts";

const phase = { rising: "rising", peak: "peak", setting: "setting" } as const;

/** The calculated positions behind a reading: each graha's Rashi and its house counted from the reader's Rashi, then Saturn's status and the movements. */
const FactsTable = ({ facts }: { facts: VedicFactsPublic }) => {
  const { t, i18n } = useTranslation();
  const z = useZodiacText();
  const { g } = useGlossary();
  const locale = !i18n.language || i18n.language === "en" ? "en-GB" : intlTag();
  const own = z.rashiName(facts.rashi.name);
  const date = (d: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));
  const planet = (p: string) => g("planet", p);
  const eventText = (e: VedicFactsPublic["events"][number]) =>
    e.kind === "ingress"
      ? t(e.retrograde ? "horoscope.basis.events.ingressRetro" : "horoscope.basis.events.ingress", { planet: planet(e.planet), to: z.rashiName(e.toRashi ?? ""), house: e.house, rashi: own, date: date(e.dateIst) })
      : t("horoscope.basis.events.station", { planet: planet(e.planet), turns: t(`horoscope.basis.events.${e.turns}`), in: z.rashiName(e.inRashi ?? ""), house: e.house, date: date(e.dateIst) });
  return (
    <div className="space-y-3" data-testid="vedic-facts">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[320px] border-collapse text-left text-sm">
          <caption className="mb-1 text-left text-sm font-semibold text-[#592209]">{t("horoscope.basis.table.caption", { when: facts.reference })}</caption>
          <thead>
            <tr className="border-b border-[#592209]/20 text-xs uppercase tracking-wider text-[#6B4A37]">
              <th scope="col" className="py-1 pr-3">{t("horoscope.basis.table.graha")}</th>
              <th scope="col" className="py-1 pr-3">{t("horoscope.basis.table.rashi")}</th>
              <th scope="col" className="py-1 pr-3">{t("horoscope.basis.table.house", { rashi: own })}</th>
              <th scope="col" className="py-1">{t("horoscope.basis.table.rule")}</th>
            </tr>
          </thead>
          <tbody>
            {facts.grahas.map((x) => (
              <tr key={x.graha} className="border-b border-[#592209]/10" data-testid={`graha-${x.graha}`}>
                <th scope="row" className="py-1 pr-3 font-semibold">{planet(x.graha)}{x.retrograde ? " ℞" : ""}</th>
                <td className="py-1 pr-3">{z.rashiName(x.rashi)} <span className="text-xs text-[#6B4A37]">{x.degree.toFixed(1)}°</span></td>
                <td className="py-1 pr-3">{x.house}</td>
                <td className="py-1">{t(x.favourable ? "horoscope.basis.table.favourable" : "horoscope.basis.table.demanding")}{x.combust ? `, ${t("horoscope.basis.table.combust")}` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {facts.panchang && <p className="m-0 text-sm" data-testid="vedic-panchang">{t("horoscope.basis.panchang", { tithi: g("tithi", facts.panchang.tithi), paksha: facts.panchang.paksha, nakshatra: g("nakshatra", facts.panchang.moonNakshatra), pada: facts.panchang.moonPada })}</p>}
      {facts.saturn.sadeSati && <p className="m-0 text-sm" data-testid="vedic-sade-sati">{t("horoscope.basis.saturn.sadeSati", { rashi: own, phase: t(`horoscope.basis.saturn.${phase[facts.saturn.sadeSati]}`) })}</p>}
      {facts.saturn.dhaiya && <p className="m-0 text-sm" data-testid="vedic-dhaiya">{t("horoscope.basis.saturn.dhaiya", { kind: t(`horoscope.basis.saturn.${facts.saturn.dhaiya}`) })}</p>}
      {facts.events.length > 0 && (
        <div data-testid="vedic-events">
          <p className="m-0 mb-1 text-sm font-semibold text-[#592209]">{t("horoscope.basis.events.heading")}</p>
          <ul className="m-0 list-disc space-y-1 pl-5 text-sm">
            {facts.events.map((e, i) => <li key={i}>{e.when === "upcoming" ? `${t("horoscope.basis.events.soon")} ` : ""}{eventText(e)}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
};

/** The collapsed "how this reading is made" section shared by the daily and weekly horoscopes (they use the same method). */
export const HoroscopeBasis = ({ testId = "horoscope-basis", facts }: { testId?: string; facts?: VedicFactsPublic }) => {
  const { t } = useTranslation();
  const z = useZodiacText();
  const rashi = facts ? z.withVedic(facts.rashi.name) : t("horoscope.basis.yourRashi");
  return (
    <AdvancedDetails
      testId={testId}
      hint={t("horoscope.basis.hint")}
      items={[
        { term: t("horoscope.basis.vedic.term"), plain: t("horoscope.basis.vedic.plain"), detail: t("horoscope.basis.vedic.detail") },
        { term: t("horoscope.basis.gochar.term"), plain: t("horoscope.basis.gochar.plain", { rashi }), detail: t("horoscope.basis.gochar.detail") },
        { term: t("horoscope.basis.personal.term"), plain: t("horoscope.basis.personal.plain", { rashi }), detail: t("horoscope.basis.personal.detail") },
        { term: t("horoscope.basis.rules.term"), plain: t("horoscope.basis.rules.plain") },
      ]}
    >
      {facts && <FactsTable facts={facts} />}
    </AdvancedDetails>
  );
};

export default HoroscopeBasis;
