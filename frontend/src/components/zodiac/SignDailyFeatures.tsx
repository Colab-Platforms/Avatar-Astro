import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Trans, useTranslation } from "react-i18next";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Briefcase, CalendarDays, Clover, HeartHandshake, Leaf, RotateCw, Shuffle, Smile, Sparkles, Sun, Target } from "lucide-react";
import { useZodiacText, type ZodiacSign } from "@/data/zodiacData";
import { tarotCardKeywords, tarotCardMeaning, tarotCardName, tarotCardShadow, type TarotCard } from "@/data/tarotData";
import TarotCardFace from "@/components/tarot/TarotCardFace";
import HoroscopeTabs, { type HoroscopeTab } from "@/features/horoscope/HoroscopeTabs";
import WeeklyHoroscopePanel from "@/features/horoscope/WeeklyHoroscopePanel";
import HoroscopeBasis from "@/features/horoscope/HoroscopeBasis";
import type { DailyHoroscope } from "@/lib/dailyHoroscope";
import { DeckCard, dateLabel, drawDeck, type Load } from "./DailySignExperience";

// The redesigned daily features of a sign page, used only by signs on the new layout (see NEW_LAYOUT_SIGNS in ZodiacDetail).
// Signs on the original layout keep using DailySignExperience unchanged.
//
// Three independent pieces, placed separately by the page:
//   HoroscopeTitlePanel — "Today's Horoscope", the sign and today's date, at the top beside the profile.
//   TarotShuffle        — the Tarot deck. Owns its own deck/shuffle/picked state; never touches the horoscope.
//   HoroscopeContent    — the reading itself (Daily/Weekly tabs, sections, errors). Its data is loaded once by the page and
//                         passed in, so shuffling, revealing or closing a card can never hide, reset or reload it.

/** Daily is the default. The choice lives in the address (?view=weekly) so a refresh, a shared link or Back keeps it. */
export function useHoroscopeTab(): [HoroscopeTab, (next: HoroscopeTab) => void] {
  const [params, setParams] = useSearchParams();
  const tab: HoroscopeTab = params.get("view") === "weekly" ? "weekly" : "daily";
  const setTab = useCallback((next: HoroscopeTab) => {
    setParams((prev) => {
      const q = new URLSearchParams(prev);
      if (next === "weekly") q.set("view", "weekly"); else q.delete("view");
      return q;
    }, { replace: true });
  }, [setParams]);
  return [tab, setTab];
}

// ─── Top-right: title and date ───────────────────────────────────────────────

export const HoroscopeTitlePanel = ({ sign, load, today }: { sign: ZodiacSign; load: Load; today: string }) => {
  const { t } = useTranslation();
  const z = useZodiacText();
  const [tab] = useHoroscopeTab();
  const date = load.state === "ready" ? load.data.date : today;
  return (
    <section aria-labelledby="today-title-h" data-testid="horoscope-title-panel"
      className="flex flex-col items-center justify-between gap-x-6 gap-y-1 rounded-xl bg-[#54202e] px-5 py-3 text-center text-[#FCEAE1] shadow-[0_2px_8px_rgba(59,23,6,0.2)] md:flex-row md:text-left">
      <h2 id="today-title-h" className="font-display">
        <span className="block text-sm font-semibold uppercase tracking-[0.22em] text-[#D9A38F]" data-testid="title-today">
          {tab === "weekly" ? t("horoscope.tabs.weekly") : t("horoscope.daily.todayTitle")}
        </span>
        <span className="mt-0.5 block text-2xl font-bold tracking-wide md:text-3xl" data-testid="title-sign">
          {z.sign(sign.name)} <span aria-hidden="true" style={{ fontVariantEmoji: "text" } as import("react").CSSProperties}>{sign.symbol}</span>
        </span>
        <span className="block text-base font-normal text-[#FCEAE1]/90" data-testid="title-sign-vedic">{z.vedic(sign.name)}</span>
      </h2>
      {tab === "daily" && (
        <p className="inline-flex items-center gap-2 text-base text-[#FCEAE1]/90" data-testid="reading-date">
          <CalendarDays className="h-5 w-5 shrink-0 text-[#D9A38F]" aria-hidden /> {dateLabel(date)}
        </p>
      )}
    </section>
  );
};

// ─── Explore More, feature A: Tarot Shuffle Cards ────────────────────────────

/** The picked card: the artwork beside its title, themes and meaning (all from the deck data). */
const SelectedCard = ({ card, sign }: { card: TarotCard; sign: ZodiacSign }) => {
  const { t } = useTranslation();
  const z = useZodiacText();
  const shadow = tarotCardShadow(t, card);
  return (
    <motion.div data-testid="card-reveal" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.3 }}
      className="mx-auto mt-6 grid max-w-3xl items-start gap-5 rounded-2xl border border-[#B8924A]/45 bg-[#FFF8F3] p-4 shadow-[0_14px_36px_-24px_rgba(84,32,46,0.5)] sm:grid-cols-[168px_minmax(0,1fr)] sm:gap-7 sm:p-6">
      <div className="relative mx-auto aspect-[2/3] w-[150px] overflow-hidden rounded-[10px] bg-[#1A0710] shadow-[0_0_0_1.5px_#E3C77E,0_0_0_4px_rgba(201,162,75,0.25),0_16px_30px_-12px_rgba(26,7,16,0.75)] sm:w-full">
        <TarotCardFace card={card} />
      </div>
      <div className="min-w-0 text-center sm:text-left">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8E4F43]">{t("horoscope.daily.yourCard", { sign: z.sign(sign.name) })}</p>
        <h4 className="mt-1.5 text-[1.625rem] font-semibold leading-tight text-[#45232a]" style={{ fontFamily: "'Cinzel', Georgia, serif" }} data-testid="selected-card-name">{tarotCardName(t, card)}</h4>
        <div className="mx-auto mt-2.5 h-px w-16 bg-gradient-to-r from-[#B8924A] to-transparent sm:mx-0" aria-hidden="true" />
        <p className="mt-3 text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#805B58]">{t("horoscope.daily.cardThemes")}</p>
        <ul className="mt-1.5 flex flex-wrap justify-center gap-x-4 gap-y-1 sm:justify-start" data-testid="card-themes">
          {tarotCardKeywords(t, card).map((k) => (
            <li key={k} className="inline-flex items-center gap-1.5 text-[13.5px] font-medium uppercase tracking-[0.08em] text-[#54202e]">
              <span aria-hidden="true" className="h-1 w-1 rotate-45 bg-[#B8924A]" />{k}
            </li>
          ))}
        </ul>
        <p className="mt-3.5 text-[11.5px] font-semibold uppercase tracking-[0.18em] text-[#805B58]">{t("horoscope.daily.cardMeaning")}</p>
        <p className="mt-1 max-w-[62ch] text-[16.5px] leading-[1.7] text-[#45232a]" data-testid="card-text">{tarotCardMeaning(t, card)}</p>
        {shadow && (
          <p className="mt-3 max-w-[62ch] border-l-2 border-[#B8924A]/60 pl-3 text-left text-[15px] leading-relaxed text-[#805B58]" data-testid="card-shadow">
            <strong className="text-[#54202e]">{t("tarot.result.watching").trim()}</strong> {shadow}
          </p>
        )}
        <p className="mt-3 text-sm italic text-[#805B58]">{t("horoscope.daily.cardNote")}</p>
      </div>
    </motion.div>
  );
};

export const TarotShuffle = ({ sign, onShuffled, onRevealed }: { sign: ZodiacSign; onShuffled: () => void; onRevealed: () => void }) => {
  const { t } = useTranslation();
  const [deck, setDeck] = useState<TarotCard[]>(drawDeck);
  const [phase, setPhase] = useState<"idle" | "gather" | "spread">("idle");
  const [picked, setPicked] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const reduce = useReducedMotion();
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => { setPicked(null); setDeck(drawDeck()); }, [sign.name]);

  const shuffling = phase !== "idle";
  const shuffle = useCallback(() => {
    if (shuffling) return;
    setPicked(null); // every card goes face-down again
    onShuffled();
    setPhase("gather");
    const t = reduce ? 0 : 1;
    timers.current.push(setTimeout(() => { setDeck(drawDeck()); setPhase("spread"); }, 650 * t));
    timers.current.push(setTimeout(() => setPhase("idle"), 1350 * t + 20));
  }, [shuffling, reduce, onShuffled]);

  const pick = (slot: number) => {
    if (shuffling) return;
    setPicked((cur) => (cur === slot ? null : slot)); // tapping the open card again closes it
    onRevealed();
  };

  return (
    <section aria-labelledby="tarot-h" className="rounded-3xl border border-[#54202e]/20 bg-[#FFF8F3]/60 px-3 py-6 shadow-sm sm:px-8 md:py-8" data-testid="tarot-section">
      {/* Cards scale with the screen and never drop below a tappable 44px, so all five fit side by side from 320px up. */}
      <style>{`.trr-daily-v2{--w:clamp(44px,14.5vw,150px)}`}</style>
      <div className="flex flex-col items-center gap-2 text-center">
        <h3 id="tarot-h" className="font-display text-2xl font-bold text-[#54202e] md:text-3xl">{t("horoscope.daily.shuffle")}</h3>
        <button type="button" onClick={shuffle} disabled={shuffling} data-testid="shuffle-cards" aria-label={t("horoscope.daily.shuffleAria")}
          className="mt-2 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full border-[1.5px] border-[#54202e] bg-[#54202e] px-8 py-3 text-[15px] font-bold uppercase tracking-[0.14em] text-[#FCEAE1] shadow-lg transition hover:bg-[#722E40] disabled:cursor-wait disabled:opacity-70">
          <Shuffle className={`h-5 w-5 ${shuffling ? "animate-spin" : ""}`} aria-hidden />
          <span aria-live="polite">{shuffling ? t("horoscope.daily.shuffling") : t("horoscope.daily.shuffle")}</span>
        </button>
        <p className="max-w-xl text-[#805B58]" data-testid="deck-instruction">{t("horoscope.daily.tarotInstruction")}</p>
      </div>

      <div className="trr-daily-v2 mt-5 flex items-start justify-center gap-[clamp(6px,1.8vw,22px)] pt-2 sm:px-2" role="group" aria-label={t("horoscope.daily.faceDownCards")} data-testid="daily-cards">
        {deck.map((card, slot) => (
          <DeckCard key={card.id} card={card} slot={slot} flipped={picked === slot} phase={phase} disabled={shuffling} onFlip={() => pick(slot)} />
        ))}
      </div>

      <AnimatePresence mode="wait">{picked !== null && <SelectedCard key={deck[picked].id} card={deck[picked]} sign={sign} />}</AnimatePresence>
    </section>
  );
};

// ─── Explore More, feature B: Today's Horoscope content ──────────────────────

const SECTIONS = [
  { key: "career", title: "Career & Finance", q: "Work, business and money today", Icon: Briefcase },
  { key: "love", title: "Love & Relationships", q: "How relationships may feel today", Icon: HeartHandshake },
  { key: "health", title: "Health & Well-being", q: "General wellness guidance", Icon: Leaf },
  { key: "mood", title: "Energy & Mood", q: "Your likely emotional theme", Icon: Smile },
  { key: "opportunities", title: "Opportunities Today", q: "What you can make use of", Icon: Sparkles },
  { key: "mindful", title: "Be Mindful Of", q: "What to watch out for", Icon: AlertTriangle },
] as const;

/** Every section under its own heading, in the fixed order. Only values the source supplied are shown. */
const Reading = ({ data, sign }: { data: DailyHoroscope; sign: ZodiacSign }) => {
  const { t } = useTranslation();
  const z = useZodiacText();
  const s = data.sections;
  const luckyColour = s.lucky?.color?.trim();
  const luckyNumber = s.lucky?.number?.trim();
  return (
    <section aria-label={t("horoscope.daily.readingFor", { sign: z.sign(sign.name) })} className="mt-[var(--space-block-lg)]" data-testid="daily-reading">
      <div className="mb-4 rounded-xl bg-[#54202e] p-5 text-[#FCEAE1] md:p-6" data-testid="section-overview">
        <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#D9A38F]"><Sun className="h-4 w-4" aria-hidden /> {t("horoscope.daily.overview")}</h4>
        <p className="mt-2 text-lg leading-relaxed md:text-xl">{s.overview}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {SECTIONS.map(({ key, title, q, Icon }, i) => (
          <motion.article key={key} data-testid={`section-${key}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i, duration: 0.4 }}
            className="rounded-2xl border border-[#54202e]/25 bg-[#FFF8F3] p-4 shadow-sm">
            <header className="mb-2 flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#54202e]/10 text-[#54202e]"><Icon className="h-5 w-5" aria-hidden /></span>
              <div><h4 className="text-lg font-bold leading-tight text-[#54202e]">{t(`horoscope.daily.sections.${key}.title`, { defaultValue: title })}</h4><p className="text-[13px] italic text-[#805B58]">{t(`horoscope.daily.sections.${key}.hint`, { defaultValue: q })}</p></div>
            </header>
            <p className="text-[15.5px] leading-relaxed text-[#45232a]">{s[key]}</p>
          </motion.article>
        ))}
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <article data-testid="section-guidance" className="rounded-2xl border border-[#B96F58] bg-[#FFF4EC] p-4 shadow-[inset_4px_0_0_#B96F58]">
          <header className="mb-2 flex items-center gap-2 text-[#54202e]"><Target className="h-5 w-5" aria-hidden /><h4 className="text-lg font-bold">{t("horoscope.daily.guidance")}</h4></header>
          <p className="text-base font-medium leading-relaxed text-[#45232a]">{s.guidance}</p>
        </article>
        {/* Always its own section; when the source gave no lucky details it says so instead of inventing any. */}
        <article className="rounded-2xl border border-[#54202e]/25 bg-[#FCEAE1] p-4" data-testid="lucky-details">
          <header className="mb-2 flex items-center gap-2 text-[#54202e]"><Clover className="h-5 w-5" aria-hidden /><h4 className="text-lg font-bold">{t("horoscope.daily.luckyDetails")}</h4></header>
          {luckyColour || luckyNumber ? (
            <ul className="flex flex-wrap gap-2">
              {luckyColour && <li className="rounded-full border border-[#54202e]/30 bg-[#FFF8F3] px-4 py-1.5 text-[15px] text-[#45232a]" data-testid="lucky-colour">{t("horoscope.daily.luckyColour")} <strong>{luckyColour}</strong></li>}
              {luckyNumber && <li className="rounded-full border border-[#54202e]/30 bg-[#FFF8F3] px-4 py-1.5 text-[15px] text-[#45232a]" data-testid="lucky-number">{t("horoscope.daily.luckyNumber")} <strong>{luckyNumber}</strong></li>}
            </ul>
          ) : (
            <p className="text-[15px] text-[#805B58]" data-testid="lucky-none">{t("horoscope.daily.luckyNone")}</p>
          )}
        </article>
      </div>
      <div className="mt-5"><HoroscopeBasis testId="daily-basis" facts={data.facts} /></div>
    </section>
  );
};

/**
 * Calls `onSeen` once the reading has been properly on screen: its opening card (the overview text, data-testid="section-overview")
 * is at least half visible (or 160px of it). The opening card is small and always the first thing read, so this works at any screen size and for a
 * reading of any length (a ratio of the whole reading cannot: 5% of a very long reading is taller than a phone screen). Falls back
 * to the whole element, and counts at once where IntersectionObserver is unavailable.
 */
function useSeenOnce(active: boolean, onSeen: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  const seen = useRef(onSeen);
  seen.current = onSeen;
  useEffect(() => {
    if (!active) return;
    const root = ref.current;
    if (!root || typeof IntersectionObserver === "undefined") { seen.current(); return; }
    const target = root.querySelector<HTMLElement>('[data-testid="section-overview"]') ?? root;
    // Half of the card, or 160px of it if the card is tall: whichever is smaller. Many thresholds so a tall card still reports as it scrolls in.
    const io = new IntersectionObserver((entries) => {
      const ok = entries.some((e) => e.isIntersecting && e.intersectionRect.height >= Math.min(e.boundingClientRect.height * 0.5, 160));
      if (ok) { seen.current(); io.disconnect(); }
    }, { threshold: Array.from({ length: 51 }, (_, i) => i / 50) });
    io.observe(target);
    return () => io.disconnect();
  }, [active]);
  return ref;
}

/** The horoscope reading. Always shown on its own, whatever the Tarot deck is doing. Its title and date are at the top of the page. */
export const HoroscopeContent = ({ sign, load, retry, onRead }: { sign: ZodiacSign; load: Load; retry: () => void; onRead: () => void }) => {
  const { t } = useTranslation();
  const z = useZodiacText();
  const [tab, setTab] = useHoroscopeTab();
  const blocked = load.state === "unavailable" || load.state === "error";
  // The reading counts as read once it has actually been on screen in the Daily view.
  const readRef = useSeenOnce(load.state === "ready" && tab === "daily", onRead);

  return (
    <section aria-labelledby="today-title-h" className="mt-[var(--space-section)]" data-testid="horoscope-section">
      <HoroscopeTabs tab={tab} onChange={setTab} />

      <div id="horoscope-tabpanel" role="tabpanel" aria-labelledby={`horoscope-tab-${tab}`}>
        {/* Weekly: the shared weekly panel for this page's sign. */}
        {tab === "weekly" && <WeeklyHoroscopePanel sign={sign.name.toLowerCase()} />}

        {/* Daily: kept mounted while hidden, so the loaded reading is still there when you come back. */}
        <div hidden={tab !== "daily"} data-testid="daily-tab-content">
          {blocked && (
            <div role="alert" className="mx-auto mt-[var(--space-block-lg)] max-w-xl rounded-2xl border border-[#54202e]/30 bg-[#FFF8F3] p-5 text-center" data-testid={load.state === "unavailable" ? "reading-unavailable" : "reading-error"}>
              <p className="font-semibold text-[#54202e]">{load.state === "unavailable" ? t("horoscope.daily.unavailableTitle", { sign: z.sign(sign.name) }) : t("horoscope.daily.errorTitle")}</p>
              <p className="mt-1 text-sm text-[#805B58]">{load.state === "unavailable" ? t("horoscope.daily.unavailableBody") : load.message}</p>
              <button type="button" onClick={retry} className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#54202e] px-4 py-2 text-sm font-semibold text-[#FCEAE1] hover:bg-[#722E40]">
                <RotateCw className="h-4 w-4" aria-hidden /> {t("horoscope.daily.tryAgain")}
              </button>
            </div>
          )}

          {load.state === "loading" && (
            <div className="mt-[var(--space-block-lg)] space-y-3" role="status" aria-label={t("horoscope.daily.loading")} data-testid="reading-loading">
              <div className="h-24 animate-pulse rounded-2xl bg-[#54202e]/15" /><div className="h-4 w-2/3 animate-pulse rounded bg-[#54202e]/10" /><div className="h-4 w-1/2 animate-pulse rounded bg-[#54202e]/10" />
            </div>
          )}

          {load.state === "ready" && (
            <div ref={readRef}>
              <Reading data={load.data} sign={sign} />
              <p className="mx-auto mt-[var(--space-section)] max-w-2xl rounded-xl border border-[#B96F58]/50 bg-[#FFF4EC] p-4 text-center text-sm leading-relaxed text-[#45232a]" data-testid="system-note">
                <Trans i18nKey="horoscope.daily.systemNote" values={{ sign: z.withVedic(sign.name) }} components={{ b: <strong />, i: <em />, l: <Link to="/birth-chart" className="font-semibold text-[#54202e] underline" /> }} />
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
