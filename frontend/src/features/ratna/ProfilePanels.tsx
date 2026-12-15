import type { RatnaResult } from "./types";
import { rashiWithVedic } from "@/lib/rashiNames";
import { useRatnaText } from "./ratnaText";
import { formatLocalInstant } from "./format";

const Row = ({ label, children, testId }: { label: string; children: React.ReactNode; testId?: string }) => (
  <li className="min-w-0 rounded-xl border border-[#54202e]/20 bg-[#FFF8F3] p-3" data-testid={testId}>
    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#805B58]">{label}</p>
    <div className="mt-1 break-words text-lg leading-snug text-[#45232a]">{children}</div>
  </li>
);

const Panel = ({ title, id, testId, children }: { title: string; id: string; testId: string; children: React.ReactNode }) => (
  <section className="ratna-card p-4 sm:p-6" aria-labelledby={id} data-testid={testId}>
    <h2 id={id} className="font-home-serif text-lg font-semibold text-[#54202e] sm:text-xl">
      {title}
    </h2>
    <div className="mt-3 space-y-3">{children}</div>
  </section>
);

const NOT_WITHOUT_TIME = ["lagna", "placement", "lordship", "moon"];

export const ProfilePanels = ({ result }: { result: RatnaResult }) => {
  const { t, g, r, n, lang } = useRatnaText();
  const { profile, panchang, birth } = result;
  const analysis = result.recommendation?.analysis;
  const unknownTime = result.status === "date_based";
  const moonStable = result.stableSigns.find((s) => s.planet === "Moon");

  return (
    <div className="space-y-4 sm:space-y-5" data-testid="ratna-profile-panels">
      {profile && (
        <Panel title={t("ratnaResult.profile.title")} id="ratna-profile-h" testId="ratna-profile">
          <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-4">
            <Row label={t("ratnaResult.profile.name")}>{profile.fullName}</Row>
            <Row label={t("ratnaResult.profile.gender")}>{t(`ratnaResult.profile.genders.${profile.gender}`, { defaultValue: profile.gender })}</Row>
            <Row label={t("ratnaResult.profile.weight")}>{profile.weightKg != null ? `${profile.weightKg} kg` : t("ratnaResult.chart.notProvided")}</Row>
            <Row label={t("ratnaResult.chart.place")}>{birth.place}</Row>
          </ul>
        </Panel>
      )}

      {panchang && (
        <Panel title={t("ratnaResult.panchang.title")} id="ratna-panchang-h" testId="ratna-panchang">
          <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-3">
            <Row label={t("ratnaResult.panchang.samvat")}>{panchang.vikramSamvat}</Row>
            <Row label={t("ratnaResult.panchang.masa")}>
              {panchang.masa.adhika ? r(`Adhika ${panchang.masa.name}`) : g("masa", panchang.masa.name)} ({panchang.masa.hindi})
            </Row>
            <Row label={t("ratnaResult.panchang.paksha")}>{g("paksha", panchang.paksha === "shukla" ? "Shukla" : "Krishna")} ({panchang.paksha === "shukla" ? "शुक्ल" : "कृष्ण"})</Row>
            <Row label={t("ratnaResult.panchang.tithi")} testId="panchang-tithi">
              {g("tithi", panchang.tithi.name)} ({panchang.tithi.hindi}) · {panchang.tithi.numberInPaksha}/15
            </Row>
            <Row label={t("ratnaResult.panchang.nakshatra")}>
              {g("nakshatra", panchang.nakshatra.name)}, {t("ratnaText.pada", { n: panchang.nakshatra.pada })}
            </Row>
            <Row label={t("ratnaResult.chart.rashi")}>{rashiWithVedic(panchang.moonRashi)}</Row>
            <Row label={t("ratnaResult.panchang.yoga")}>{g("yoga", panchang.yoga)}</Row>
            <Row label={t("ratnaResult.panchang.karana")}>{g("karana", panchang.karana)}</Row>
            <Row label={t("ratnaResult.panchang.weekday")}>{g("weekday", panchang.vara.name)}</Row>
            {panchang.sunrise && <Row label={t("ratnaResult.panchang.sunTimes")}>{panchang.sunrise}{panchang.sunset ? ` / ${panchang.sunset}` : ""}</Row>}
            <Row label={t("ratnaResult.chart.time")}>{birth.timeOfBirth ?? t("ratnaResult.chart.notProvided")}</Row>
          </ul>
          <p className="text-base text-[#805B58]" data-testid="panchang-convention">
            {t("ratnaResult.panchang.convention")}: {r(panchang.convention.label)}. {r(panchang.convention.note)}
          </p>
          {panchang.purnimantaMasa.name !== panchang.masa.name || panchang.purnimantaMasa.adhika !== panchang.masa.adhika ? (
            <p className="text-base text-[#805B58]" data-testid="panchang-purnimanta">
              {t("ratnaResult.panchang.purnimanta")}{" "}
              <strong>
                {panchang.purnimantaMasa.adhika ? r(`Adhika ${panchang.purnimantaMasa.name}`) : g("masa", panchang.purnimantaMasa.name)} ({panchang.purnimantaMasa.hindi})
              </strong>
            </p>
          ) : null}
          <p className="text-base text-[#805B58]">
            {t("ratnaResult.panchang.tithiSpan", {
              from: formatLocalInstant(panchang.tithi.startUtc, birth.timeZone, panchang.tithi.startLocal, lang),
              to: formatLocalInstant(panchang.tithi.endUtc, birth.timeZone, panchang.tithi.endLocal, lang),
              zone: birth.timeZone,
            })}
          </p>
          {panchang.vara.note && <p className="text-sm text-[#805B58]">{r(panchang.vara.note)}</p>}
          {panchang.uncertain && (
            <div
              className="rounded-lg border border-[#B96F58]/60 bg-[#B96F58]/10 p-3 text-sm text-[#45232a]"
              data-testid="panchang-uncertain"
            >
              <p className="font-semibold">{t("ratnaResult.panchang.uncertain")}</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {panchang.uncertainties.map((u) => (
                  <li key={u}>{r(u)}</li>
                ))}
              </ul>
            </div>
          )}
          {panchang.notes.map((x) => (
            <p key={x} className="text-sm text-[#805B58]">
              {r(x)}
            </p>
          ))}
        </Panel>
      )}

      <Panel title={t("ratnaResult.rashi.title")} id="ratna-rashi-h" testId="ratna-rashi">
        {analysis ? (
          <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-4">
            <Row label={t("ratnaResult.chart.rashi")}>{g("rashi", analysis.moon.sign)}</Row>
            <Row label={t("ratnaResult.chart.nakshatra")}>
              {g("nakshatra", analysis.moon.nakshatra)}, {t("ratnaText.pada", { n: analysis.moon.pada })}
            </Row>
            <Row label={t("ratnaResult.chart.lagna")}>
              {g("rashi", analysis.lagna.sign)} {analysis.lagna.degree}° · {g("nakshatra", analysis.lagna.nakshatra)} {t("ratnaText.pada", { n: analysis.lagna.pada })}
            </Row>
            <Row label={t("ratnaResult.chart.dasha")}>
              {analysis.dasha
                ? `${n.planet(analysis.dasha.mahadasha.lord)} / ${n.planet(analysis.dasha.antardasha.lord)}`
                : t("ratnaResult.source.none")}
            </Row>
          </ul>
        ) : (
          <p className="text-base text-[#805B58]">
            {moonStable
              ? t("ratnaResult.rashi.stable", { sign: g("rashi", moonStable.sign) })
              : t("ratnaResult.rashi.changed")}
            {panchang && !moonStable
              ? ` ${t("ratnaResult.rashi.atSunrise", { sign: rashiWithVedic(panchang.moonRashi), nakshatra: g("nakshatra", panchang.nakshatra.name) })}`
              : ""}
          </p>
        )}
      </Panel>

      <Panel title={t("ratnaResult.limits.title")} id="ratna-limits-h" testId="ratna-limitations">
        {unknownTime && (
          <div className="rounded-lg border border-[#B96F58]/60 bg-[#B96F58]/10 p-3 text-sm text-[#45232a]">
            <p className="font-semibold">{t("ratnaResult.limits.unknownTime")}</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {NOT_WITHOUT_TIME.map((k) => (
                <li key={k}>{t(`ratnaResult.limits.missing.${k}`)}</li>
              ))}
            </ul>
          </div>
        )}
        <ul className="list-disc space-y-1 pl-5 text-base text-[#805B58]">
          {result.method.limitations.map((l) => (
            <li key={l}>{r(l)}</li>
          ))}
        </ul>
        {analysis && analysis.notCalculated.length > 0 && (
          <p className="text-sm text-[#805B58]">{t("ratnaResult.source.none")}: {analysis.notCalculated.map(r).join("; ")}.</p>
        )}
      </Panel>
    </div>
  );
};

export default ProfilePanels;
