import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, Check, ChevronDown, Flower, Gift, Handshake, Heart, Info, Lightbulb, Magnet, MessagesSquare, Moon, Sprout, Star } from "lucide-react";
import { rashiWithVedic } from "@/lib/rashiNames";
import type { AffectionProfile, AreaId, Level } from "./compatReading";

// Presentation for the Love Compatibility reading, shared by the complete and the partial result so they cannot drift apart.
// Nothing here calculates astrology. The only arithmetic is showing the Guna total as a share of its 36 points.

const PLUM = "#4B1747";
const INK = "#3F2438";
const SOFT = "#7A5A70";
const ROSE = "#C24E7E";
const VIOLET = "#7B4BA0";

/** The two people's accent colours, in the order they appear on screen. */
const TINTS = [
  { avatar: "bg-[#ECDDF6] text-[#5E2F85]", card: "bg-[#F8F1FD] ring-[#7B4BA0]/20", label: "text-[#6C3A93]", icon: VIOLET },
  { avatar: "bg-[#F9D9E4] text-[#A2335F]", card: "bg-[#FDF0F4] ring-[#C24E7E]/25", label: "text-[#A2335F]", icon: ROSE },
] as const;

export const initialOf = (name: string) => (Array.from(name.trim())[0] ?? "").toUpperCase();

/** Guna points as a percentage of 36, rounded. A score range stays a range: no midpoint is ever chosen. */
export const gunaPercent = (min: number, max: number = min): string => {
  const at = (x: number) => Math.round((x / 36) * 100);
  return at(min) === at(max) ? `${at(min)}%` : `${at(min)}–${at(max)}%`;
};

const Card = ({ children, className = "", testId }: { children: ReactNode; className?: string; testId?: string }) => (
  <section data-testid={testId} className={`min-w-0 break-words rounded-3xl border border-[#D9B36C]/30 bg-[#FFFBF8] p-4 shadow-[0_18px_40px_-28px_rgba(75,23,71,0.45)] sm:p-6 lg:p-7 ${className}`}>
    {children}
  </section>
);

const SectionTitle = ({ icon, overline, title }: { icon: ReactNode; overline: string; title: string }) => (
  <header className="flex items-center gap-3">
    <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#FBE3EC] to-[#EEE2F8]">{icon}</span>
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: ROSE }}>{overline}</p>
      <h2 className="font-home-serif text-xl font-semibold leading-snug sm:text-2xl" style={{ color: PLUM }}>{title}</h2>
    </div>
  </header>
);

const Flourish = () => (
  <svg viewBox="0 0 160 14" className="h-3 w-36 max-w-full" aria-hidden="true">
    <line x1="0" y1="7" x2="62" y2="7" stroke="#C79A4B" strokeOpacity="0.6" />
    <line x1="98" y1="7" x2="160" y2="7" stroke="#C79A4B" strokeOpacity="0.6" />
    <path d="M80 12 C70 6 73 1 77 2 c2 .4 3 2 3 3 0-1 1-2.6 3-3 4-1 7 4-3 10z" fill="#C24E7E" />
  </svg>
);

/** The score ring. With a range, the certain part is solid and the uncertain part is faint. */
const ScoreDial = ({ min, max, first, second }: { min: number; max: number; first: string; second: string }) => {
  const { t } = useTranslation();
  const total = min === max ? `${min}` : `${min}–${max}`;
  const percent = gunaPercent(min, max);
  // Keep the number or range on one line when the translated sentence wraps.
  const [before, after] = t("compatReading.ui.scoreOutOf", { total: "|" }).split("|");
  const r = 70;
  const c = 2 * Math.PI * r;
  const arc = (x: number) => `${(x / 36) * c} ${c}`;
  return (
    <figure className="flex min-w-0 flex-col items-center" data-testid="cr-bond" role="img" aria-label={`${t("compatReading.ui.bondAria", { first, second, total })}. ${percent}`}>
      <div className="relative h-44 w-44">
        <svg viewBox="0 0 160 160" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="cr-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={ROSE} /><stop offset="1" stopColor={VIOLET} /></linearGradient>
          </defs>
          <circle cx="80" cy="80" r={r} fill="#FFF7FA" stroke="#EBD9EC" strokeWidth="10" />
          <g transform="rotate(-90 80 80)" fill="none" strokeWidth="10" strokeLinecap="round">
            {max > min && <circle cx="80" cy="80" r={r} stroke="url(#cr-ring)" strokeOpacity="0.35" strokeDasharray={arc(max)} />}
            {min > 0 && <circle cx="80" cy="80" r={r} stroke="url(#cr-ring)" strokeDasharray={arc(min)} />}
          </g>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center" aria-hidden="true">
          <Heart size={18} fill={ROSE} color={ROSE} />
          <span className={`font-home-serif font-bold leading-tight ${percent.length > 4 ? "text-[26px]" : "text-[40px]"}`} style={{ color: PLUM }} data-testid="cr-percent">{percent}</span>
          <span className="max-w-[110px] text-[11px] leading-tight" style={{ color: SOFT }}>{t("compatReading.ui.percentLabel")}</span>
        </div>
      </div>
      <figcaption className="mt-2 rounded-full bg-[#F6ECF8] px-4 py-1 text-center text-sm font-semibold" style={{ color: PLUM }} aria-hidden="true">
        {before}<span className="whitespace-nowrap">{total}</span>{after}
      </figcaption>
    </figure>
  );
};

export interface PersonSummary {
  name: string;
  moonSigns: string[];
}

const PersonSummaryColumn = ({ person, tint }: { person: PersonSummary; tint: 0 | 1 }) => {
  const { t } = useTranslation();
  const signs = person.moonSigns.map((s) => rashiWithVedic(s)).reduce((a, b) => t("compatReading.partial.or", { a, b }));
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <span aria-hidden="true" className={`grid h-14 w-14 place-items-center rounded-full text-2xl font-semibold ${TINTS[tint].avatar}`}>{initialOf(person.name)}</span>
      <span className="max-w-full font-semibold [overflow-wrap:anywhere]" style={{ color: PLUM }}>{person.name}</span>
      <span className="max-w-full text-sm leading-snug [overflow-wrap:anywhere]" style={{ color: SOFT }}>{t("compatReading.ui.moonIn", { sign: signs })}</span>
    </div>
  );
};

/** One person's affection profile. `profile` is null when the Moon sign cannot be known. */
export const PartnerCard = ({ n, name, profile, missing }: {
  n: 1 | 2;
  name: string;
  profile: AffectionProfile | null;
  /** Used only when the Moon sign is uncertain or the Venus sign is missing. */
  missing?: { moonSigns: string[]; venusSign: string | null; venusText: string | null; partial: boolean };
}) => {
  const { t } = useTranslation();
  const tint = TINTS[n - 1];
  const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
  const moon = profile?.moonSign;
  const venusSign = profile ? profile.venusSign : missing?.venusSign ?? null;
  const shows = profile ? profile.shows : missing?.venusText ?? null;
  const Row = ({ icon, label, children }: { icon: ReactNode; label: string; children: string }) => (
    <div>
      <dt className={`flex items-center gap-1.5 text-sm font-semibold ${tint.label}`}>{icon}<span className="min-w-0">{label}</span></dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
  return (
    <article className={`min-w-0 rounded-2xl p-4 ring-1 sm:p-5 ${tint.card}`} data-testid={`cr-profile-${n}`}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-xl font-semibold ${tint.avatar}`}>{initialOf(name)}</span>
        <h3 className="min-w-0 font-home-serif text-xl font-semibold [overflow-wrap:anywhere]" style={{ color: PLUM }}>{name}</h3>
      </div>
      <p className="mt-3 border-b border-[#4B1747]/10 pb-3 text-sm leading-relaxed" style={{ color: SOFT }}>
        {moon && <span className="block">{t("compatReading.ui.moonIn", { sign: rashiWithVedic(moon) })}</span>}
        {venusSign && <span className="block">{t("compatReading.ui.venusIn", { sign: rashiWithVedic(venusSign) })}</span>}
      </p>
      <dl className="mt-3 space-y-3 text-[15px] leading-relaxed" style={{ color: INK }}>
        {profile ? (
          <>
            <Row icon={<Moon size={15} color={tint.icon} aria-hidden="true" />} label={t("compatReading.ui.howTheyFeel")}>{t("compatReading.ui.feelsLine", { name: profile.name, feels: profile.feels })}</Row>
            <Row icon={<Heart size={15} color={tint.icon} aria-hidden="true" />} label={t("compatReading.ui.feelsLoved")}>{t("compatReading.ui.sentence", { text: cap(profile.needs) })}</Row>
          </>
        ) : (
          <p>{t("compatReading.partial.moonUnknown", { name, signs: (missing?.moonSigns ?? []).map((s) => rashiWithVedic(s)).reduce((a, b) => t("compatReading.partial.or", { a, b })) })}</p>
        )}
        {shows && <Row icon={<Gift size={15} color={tint.icon} aria-hidden="true" />} label={t("compatReading.ui.showsAffection")}>{t("compatReading.ui.sentence", { text: cap(shows) })}</Row>}
        {!shows && missing?.partial && (
          <Row icon={<Gift size={15} color={tint.icon} aria-hidden="true" />} label={t("compatReading.ui.showsAffection")}>{t("compatReading.vedic.uncertain")}</Row>
        )}
      </dl>
    </article>
  );
};

const AREA_ICON: Record<AreaId, typeof Heart> = { emotional: Heart, communication: MessagesSquare, attraction: Magnet, understanding: Handshake, harmony: Flower };
const BADGE: Record<Level | "unknown", string> = {
  strong: "bg-[#E3F3E6] text-[#1F6B37] ring-[#1F6B37]/20",
  steady: "bg-[#EEE6FA] text-[#5A3690] ring-[#5A3690]/20",
  growing: "bg-[#FFF0D6] text-[#875300] ring-[#875300]/20",
  unknown: "bg-[#EFECEF] text-[#5F5560] ring-[#5F5560]/20",
};
const DOTS: Record<Level, number> = { strong: 3, steady: 2, growing: 1 };

export interface Strength {
  id: AreaId;
  title: string;
  level: Level | null;
  text: string;
}

const StrengthItem = ({ s }: { s: Strength }) => {
  const { t } = useTranslation();
  const Icon = AREA_ICON[s.id];
  return (
    <li className="flex min-w-0 gap-3 rounded-2xl border border-[#4B1747]/10 bg-white/70 p-3 sm:p-4 md:last:col-span-2 xl:last:col-span-1" data-testid={`cr-area-${s.id}`}>
      <span aria-hidden="true" className="hidden h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#FCE4EC] to-[#EFE4FA] min-[360px]:grid"><Icon size={20} color={PLUM} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h3 className="min-w-0 font-semibold [overflow-wrap:anywhere]" style={{ color: PLUM }}>{s.title}</h3>
          <span className={`inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${BADGE[s.level ?? "unknown"]}`}>
            {s.level && <span aria-hidden="true" className="inline-flex gap-0.5">{[1, 2, 3].map((i) => <span key={i} className={`h-1.5 w-1.5 rounded-full bg-current ${i <= DOTS[s.level!] ? "" : "opacity-25"}`} />)}</span>}
            {s.level ? t(`compatReading.level.${s.level}`) : t("compatReading.partial.needsDetails")}
          </span>
        </div>
        <p className="mt-1 text-[15px] leading-relaxed" style={{ color: INK }}>{s.text}</p>
      </div>
    </li>
  );
};

const GuidanceCard = ({ icon, title, items, tone, ticks }: { icon: ReactNode; title: string; items: string[]; tone: string; ticks?: boolean }) => (
  <div className={`min-w-0 rounded-2xl p-4 ring-1 sm:p-5 ${tone}`}>
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white shadow-sm">{icon}</span>
      <h3 className="min-w-0 font-home-serif text-lg font-semibold leading-snug" style={{ color: PLUM }}>{title}</h3>
    </div>
    <ul className="mt-3 space-y-2.5 text-[15px] leading-relaxed" style={{ color: INK }}>
      {items.map((x) => (
        <li key={x} className="flex gap-2.5">
          {ticks
            ? <span aria-hidden="true" className="mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[#7B4BA0]"><Check size={11} color="#fff" strokeWidth={3} /></span>
            : <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rotate-45 bg-[#C24E7E]" />}
          <span className="min-w-0">{x}</span>
        </li>
      ))}
    </ul>
  </div>
);

/** The summary row of the optional Vedic section; the parent is the <details> element. */
export const VedicSummary = ({ title, desc }: { title: string; desc: string }) => {
  const { t } = useTranslation();
  return (
    <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#7B4BA0]">
      <svg viewBox="0 0 80 80" className="hidden h-16 w-16 shrink-0 sm:block" aria-hidden="true" fill="none" stroke="#9A6B2F" strokeWidth="1">
        <circle cx="40" cy="40" r="37" /><circle cx="40" cy="40" r="27" />
        <path d="M40 3v74M3 40h74M14 14l52 52M66 14 14 66M40 13l27 27-27 27-27-27z" strokeOpacity="0.55" />
        <circle cx="40" cy="40" r="9" fill="#F9D9E4" />
      </svg>
      <span className="min-w-0 flex-1 basis-52">
        <span className="block font-home-serif text-xl font-semibold sm:text-2xl" style={{ color: PLUM }}>{title}</span>
        <span className="mt-1 block text-sm leading-relaxed" style={{ color: INK }}>{desc}</span>
      </span>
      <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-[#4B1747] px-5 py-2.5 text-sm font-semibold text-[#FFF4F8]">
        <span className="min-w-0 group-open:hidden">{t("compatReading.ui.viewDetails")}</span>
        <span className="hidden min-w-0 group-open:inline">{t("compatReading.ui.hideDetails")}</span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180" />
      </span>
    </summary>
  );
};

export const VEDIC_BOX = "group min-w-0 rounded-3xl border border-[#7B4BA0]/25 bg-gradient-to-br from-[#F1E7FB] via-[#F7ECF7] to-[#FCE9EF] p-4 sm:p-6";

export interface ReadingLayoutProps {
  testId: "compat-reading" | "partial-reading";
  /** Names in the order they are shown. */
  names: [string, string];
  people: [PersonSummary, PersonSummary];
  min: number;
  max: number;
  summary: string;
  /** Shown under the summary of a partial result. */
  notice?: ReactNode;
  affectionNote: string;
  partners: ReactNode;
  elementNote: string | null;
  strengths: Strength[];
  challenges: string[];
  patience: string[];
  guidance: string[];
  children?: ReactNode;
}

const ReadingLayout = (p: ReadingLayoutProps) => {
  const { t } = useTranslation();
  const [d1, d2] = p.names;
  return (
    <div className="space-y-5 lg:space-y-6" data-testid={p.testId}>
      <Card testId="cr-overview" className="bg-gradient-to-br from-[#FFFBF8] via-[#FFF6F7] to-[#F8F0FB]">
        <div className="grid items-center gap-6 md:grid-cols-2 xl:grid-cols-[minmax(0,1.5fr)_auto_minmax(0,1fr)_minmax(0,1fr)] xl:gap-8">
          <div className="min-w-0 text-center xl:text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.18em]" style={{ color: ROSE }}>{t("compatReading.ui.overline")}</p>
            <h2 className="mt-2 font-home-serif text-3xl font-semibold leading-tight [overflow-wrap:anywhere] lg:text-4xl" style={{ color: PLUM }}>
              {d1} <span style={{ color: ROSE }}>&amp;</span> {d2}
            </h2>
            <div className="mt-3 flex justify-center xl:justify-start"><Flourish /></div>
          </div>
          <ScoreDial min={p.min} max={p.max} first={d1} second={d2} />
          <div className="grid gap-5 min-[400px]:grid-cols-2 md:col-span-2 xl:contents">
            {p.people.map((person, i) => (
              <div key={person.name + i} className="min-w-0 xl:border-l xl:border-[#4B1747]/10 xl:pl-6">
                <PersonSummaryColumn person={person} tint={i as 0 | 1} />
              </div>
            ))}
          </div>
        </div>
        <p className="mx-auto mt-6 max-w-[900px] text-center text-lg leading-relaxed" style={{ color: INK }} data-testid="cr-summary">{p.summary}</p>
        <div className="mt-5 flex gap-3 rounded-2xl bg-[#F3EAFA] p-3 ring-1 ring-[#7B4BA0]/20 min-[360px]:p-4">
          <Info size={20} aria-hidden="true" className="mt-0.5 hidden shrink-0 min-[360px]:block" color={VIOLET} />
          <div className="min-w-0 space-y-1 text-sm leading-relaxed" style={{ color: INK }}>
            <p data-testid="cr-percent-meaning">{t("compatReading.ui.percentMeaning")}</p>
            <p data-testid="cr-score-meaning">{t("compatReading.ui.scoreMeaning")}</p>
          </div>
        </div>
        {p.notice}
      </Card>

      <div className="grid items-stretch gap-5 lg:gap-6 xl:grid-cols-2">
        <Card testId="cr-affection">
          <SectionTitle icon={<Heart size={20} color={ROSE} fill={ROSE} />} overline={t("compatReading.ui.affectionOverline")} title={t("compatReading.ui.affectionTitle")} />
          <p className="mt-3 text-sm leading-relaxed" style={{ color: SOFT }}>{p.affectionNote}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">{p.partners}</div>
          {p.elementNote && <p className="mt-4 rounded-2xl bg-[#FFF5E4] p-4 text-[15px] leading-relaxed ring-1 ring-[#C79A4B]/30" style={{ color: INK }} data-testid="cr-element-note">{p.elementNote}</p>}
        </Card>

        <Card testId="cr-strengths">
          <SectionTitle icon={<Star size={20} color="#B8862F" fill="#E9C46A" />} overline={t("compatReading.ui.connectOverline")} title={t("compatReading.ui.strengthsTitle")} />
          <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-1">
            {p.strengths.map((s) => <StrengthItem key={s.id} s={s} />)}
          </ul>
        </Card>
      </div>

      <Card testId="cr-guidance">
        <SectionTitle icon={<Sprout size={22} color="#3F7A4A" />} overline={t("compatReading.ui.guidanceOverline")} title={t("compatReading.ui.guidanceTitle")} />
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <GuidanceCard icon={<AlertCircle size={20} color="#B86E00" />} title={t("compatReading.ui.colMisunderstand")} items={p.challenges} tone="bg-[#FFF5E6] ring-[#B86E00]/20" />
          <GuidanceCard icon={<Lightbulb size={20} color={ROSE} />} title={t("compatReading.ui.colPatience")} items={p.patience} tone="bg-[#FDEFF3] ring-[#C24E7E]/20" />
          <GuidanceCard icon={<Sprout size={20} color="#3F7A4A" />} title={t("compatReading.ui.colBond")} items={p.guidance} tone="bg-[#F5EFFC] ring-[#7B4BA0]/20" ticks />
        </div>
      </Card>

      {p.children}
    </div>
  );
};

export default ReadingLayout;
