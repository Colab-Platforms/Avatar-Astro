import { useTranslation } from "react-i18next";
import { rashiWithVedic } from "@/lib/rashiNames";
import i18n from "@/i18n";
import type { MatchResult } from "./types";
import { AREA_ORDER, affectionProfile, areaTitle, buildReading, summaryText, type AffectionProfile, type Level } from "./compatReading";

// Love Compatibility: the plain-language reading shown first. Everything is derived from the unchanged Ashtakoota / chart data in
// `res` by the documented rules in compatReading.ts. The traditional detail (Kootas, doshas, charts) lives in the expandable panel.

// All wording comes from the `compatReading` block of the locale files.
export const INK = "#45232a";
export const BROWN = "#54202e";
export const GOLD = "#B96F58";
export const SOFT = "#805B58";

const LEVEL_DOTS: Record<Level, number> = { strong: 3, steady: 2, growing: 1 };

export const fallbackName = (name: string | undefined, n: 1 | 2) => (name && name.trim() ? name.trim() : String(i18n.t("compatReading.ui.partner", { n })));

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

export const Ornament = () => (
  <svg viewBox="0 0 160 14" className="mx-auto h-3 w-40" aria-hidden="true">
    <line x1="0" y1="7" x2="62" y2="7" stroke={GOLD} strokeOpacity="0.55" />
    <line x1="98" y1="7" x2="160" y2="7" stroke={GOLD} strokeOpacity="0.55" />
    <path d="M80 1 L86 7 L80 13 L74 7 Z" fill="none" stroke={GOLD} />
    <circle cx="66" cy="7" r="1.6" fill={GOLD} />
    <circle cx="94" cy="7" r="1.6" fill={GOLD} />
  </svg>
);

export const Overline = ({ children }: { children: string }) => (
  <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: GOLD }}>{children}</p>
);

export const Card = ({ children, className = "", testId }: { children: React.ReactNode; className?: string; testId?: string }) => (
  <section data-testid={testId} className={`break-words rounded-3xl bg-[#FFF8F3] p-5 shadow-[0_10px_30px_-18px_rgba(84,32,46,0.35)] ring-1 ring-[#54202e]/10 sm:p-8 ${className}`}>{children}</section>
);

/** Two overlapping circles, one per person, with the unchanged Guna total where they meet. */
export const Bond = ({ total, first, second }: { total: number | string; first: string; second: string }) => {
  const { t } = useTranslation();
  const ini = (s: string) => (Array.from(s.trim())[0] ?? "").toUpperCase();
  return (
    <svg viewBox="0 0 280 150" className="mx-auto h-auto w-full max-w-[320px]" role="img" aria-label={t("compatReading.ui.bondAria", { first, second, total })} data-testid="cr-bond">
      <defs>
        <clipPath id="cr-lens"><circle cx="112" cy="75" r="62" /></clipPath>
        <linearGradient id="cr-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#B96F58" stopOpacity="0.35" /><stop offset="1" stopColor="#D9A38F" stopOpacity="0.25" /></linearGradient>
      </defs>
      <circle cx="112" cy="75" r="62" fill="#FCEAE1" stroke={BROWN} strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="168" cy="75" r="62" fill="#FCEAE1" stroke={BROWN} strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="168" cy="75" r="62" fill="url(#cr-gold)" clipPath="url(#cr-lens)" />
      <text x="72" y="82" textAnchor="middle" fontSize="26" fontWeight="600" fill={BROWN} fillOpacity="0.7">{ini(first)}</text>
      <text x="208" y="82" textAnchor="middle" fontSize="26" fontWeight="600" fill={BROWN} fillOpacity="0.7">{ini(second)}</text>
      <text x="140" y="80" textAnchor="middle" fontSize={String(total).includes("–") ? 20 : 38} fontWeight="700" fill={INK}>{total}</text>
      <text x="140" y="98" textAnchor="middle" fontSize="12" fill={SOFT}>{t("compatReading.ui.outOf36")}</text>
    </svg>
  );
};

export const ProfileCard = ({ p, n }: { p: AffectionProfile; n: 1 | 2 }) => {
  const { t } = useTranslation();
  return (
    <article className="min-w-0 rounded-2xl bg-[#FCEAE1]/60 p-5 ring-1 ring-[#54202e]/10" data-testid={`cr-profile-${n}`}>
      <h3 className="text-xl font-semibold" style={{ color: BROWN }}>{p.name}</h3>
      <p className="mt-1 text-sm" style={{ color: SOFT }}>
        {t("compatReading.ui.moonIn", { sign: rashiWithVedic(p.moonSign) })}
        {p.venusSign ? ` · ${t("compatReading.ui.venusIn", { sign: rashiWithVedic(p.venusSign) })}` : ""}
      </p>
      <dl className="mt-4 space-y-3 text-base leading-relaxed" style={{ color: INK }}>
        <div>
          <dt className="text-sm font-semibold" style={{ color: BROWN }}>{t("compatReading.ui.howTheyFeel")}</dt>
          <dd>{t("compatReading.ui.feelsLine", { name: p.name, feels: p.feels })}</dd>
        </div>
        <div>
          <dt className="text-sm font-semibold" style={{ color: BROWN }}>{t("compatReading.ui.feelsLoved")}</dt>
          <dd>{t("compatReading.ui.sentence", { text: cap(p.needs) })}</dd>
        </div>
        {p.shows && (
          <div>
            <dt className="text-sm font-semibold" style={{ color: BROWN }}>{t("compatReading.ui.showsAffection")}</dt>
            <dd>{t("compatReading.ui.sentence", { text: cap(p.shows) })}</dd>
          </div>
        )}
      </dl>
    </article>
  );
};

export const Dots = ({ level }: { level: Level }) => (
  <span className="inline-flex shrink-0 items-center gap-1" aria-hidden="true">
    {[1, 2, 3].map((i) => <span key={i} className="h-2 w-2 rounded-full" style={{ background: i <= LEVEL_DOTS[level] ? GOLD : "rgba(84,32,46,0.15)" }} />)}
  </span>
);

export const List = ({ items }: { items: string[] }) => (
  <ul className="space-y-2.5 text-base leading-relaxed" style={{ color: INK }}>
    {items.map((x) => (
      <li key={x} className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rotate-45" style={{ background: GOLD }} aria-hidden="true" /><span className="min-w-0">{x}</span></li>
    ))}
  </ul>
);

export interface CompatibilityReadingProps {
  res: MatchResult;
  /** Names in the order the engine used (groom/first partner first). */
  names: [string, string];
  /** Show the people in the opposite order to the engine (so the user's own "Person 1" stays first). */
  swapped: boolean;
}

const CompatibilityReading = ({ res, names, swapped }: CompatibilityReadingProps) => {
  const { t } = useTranslation();
  const [na, nb] = [fallbackName(names[0], swapped ? 2 : 1), fallbackName(names[1], swapped ? 1 : 2)];
  const reading = buildReading(res, na, nb);
  const venus = (k: MatchResult["a"]) => k.planets?.find((p) => p.planet === "Venus")?.rashi.sign ?? null;
  const pa = affectionProfile(na, res.ashtakoota.moons.a.sign, venus(res.a));
  const pb = affectionProfile(nb, res.ashtakoota.moons.b.sign, venus(res.b));
  const profiles = (swapped ? [pb, pa] : [pa, pb]).filter((p): p is AffectionProfile => !!p);
  const [d1, d2] = swapped ? [nb, na] : [na, nb];

  return (
    <div className="space-y-6" data-testid="compat-reading">
      {/* A. Relationship overview */}
      <Card testId="cr-overview" className="text-center">
        <Overline>{t("compatReading.ui.overline")}</Overline>
        <h2 className="mt-2 text-2xl font-semibold sm:text-3xl" style={{ color: INK }}>{d1} <span style={{ color: GOLD }}>&amp;</span> {d2}</h2>
        <div className="my-4"><Ornament /></div>
        <Bond total={reading.total} first={d1} second={d2} />
        <p className="mx-auto mt-4 max-w-[640px] text-lg leading-relaxed" style={{ color: INK }} data-testid="cr-summary">{summaryText(reading, d1, d2)}</p>
        <p className="mx-auto mt-3 max-w-[620px] text-sm leading-relaxed" style={{ color: SOFT }} data-testid="cr-score-meaning">
          {t("compatReading.ui.scoreMeaning")}
        </p>
      </Card>

      {/* B. Individual affection profiles */}
      <Card testId="cr-affection">
        <Overline>{t("compatReading.ui.affectionOverline")}</Overline>
        <h2 className="mt-1 text-2xl font-semibold" style={{ color: INK }}>{t("compatReading.ui.affectionTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: SOFT }}>
          {t("compatReading.ui.affectionNote")}
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {profiles.map((p, i) => <ProfileCard key={p.name + i} p={p} n={(i + 1) as 1 | 2} />)}
        </div>
        {reading.elementNote && <p className="mt-4 text-base leading-relaxed" style={{ color: INK }} data-testid="cr-element-note">{reading.elementNote}</p>}
      </Card>

      {/* C. Relationship strengths */}
      <Card testId="cr-strengths">
        <Overline>{t("compatReading.ui.connectOverline")}</Overline>
        <h2 className="mt-1 text-2xl font-semibold" style={{ color: INK }}>{t("compatReading.ui.strengthsTitle")}</h2>
        <ul className="mt-4 grid gap-x-8 gap-y-5 md:grid-cols-2">
          {AREA_ORDER.map((id) => {
            const s = reading.strengths.find((x) => x.id === id)!;
            return (
              <li key={id} className="min-w-0" data-testid={`cr-area-${id}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <h3 className="min-w-0 text-lg font-semibold" style={{ color: BROWN }}>{areaTitle(id)}</h3>
                  <span className="flex min-w-0 items-center gap-2 text-sm" style={{ color: SOFT }}><Dots level={s.level} />{t(`compatReading.level.${s.level}`)}</span>
                </div>
                <p className="mt-1 text-base leading-relaxed" style={{ color: INK }}>{s.text}</p>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* D. Challenges and guidance */}
      <Card testId="cr-guidance">
        <Overline>{t("compatReading.ui.guidanceOverline")}</Overline>
        <h2 className="mt-1 text-2xl font-semibold" style={{ color: INK }}>{t("compatReading.ui.guidanceTitle")}</h2>
        <div className="mt-5 grid gap-6 md:grid-cols-3">
          <div className="min-w-0"><h3 className="mb-2 text-lg font-semibold" style={{ color: BROWN }}>{t("compatReading.ui.colMisunderstand")}</h3><List items={reading.challenges} /></div>
          <div className="min-w-0"><h3 className="mb-2 text-lg font-semibold" style={{ color: BROWN }}>{t("compatReading.ui.colPatience")}</h3><List items={reading.patience} /></div>
          <div className="min-w-0"><h3 className="mb-2 text-lg font-semibold" style={{ color: BROWN }}>{t("compatReading.ui.colBond")}</h3><List items={reading.guidance} /></div>
        </div>
      </Card>
    </div>
  );
};

export default CompatibilityReading;
