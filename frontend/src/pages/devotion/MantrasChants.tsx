import { useEffect, useId, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { BookOpen, Download, Flame, Flower2, Moon, Mountain, Music, Pause, Play, Repeat, Shell, SkipBack, SkipForward, Sparkles, Sun, Sunrise, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import DevotionLayout from "@/components/DevotionLayout";
import { devotionLibraryApi } from "@/features/devotionLibrary/api";
import { useMantrasChants } from "@/features/devotionLibrary/hooks";
import type { PublicMantraChant } from "@/features/devotionLibrary/types";
import { CATEGORY_LABEL, MANTRA_CATALOG, MANTRA_CATEGORIES, categoryOfRecord, matchRecords, type MantraCategory } from "@/data/mantraCatalog";
import "./MantrasChants.css";

const ICON: Record<string, LucideIcon> = {
  gayatri: Sun, mahamrityunjaya: Moon, omnamahshivaya: Mountain, harekrishna: Music, gamganapataye: Sparkles,
  hanuman: Flame, mahalakshmi: Flower2, saraswati: BookOpen, vishnu: Shell, shriramjairam: Sunrise,
};

const clock = (s: number | null | undefined) => (s && s > 0 && Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, "0")}` : null);

interface Card {
  id: string;
  /** Catalog id (translated name) or null for an extra uploaded record, which keeps its own title. */
  catalogId: string | null;
  name: string;
  categories: MantraCategory[];
  record: PublicMantraChant | null;
}

/** A ring of mala beads around a disc. While its mantra plays, the beads fill in gold up to the current position. */
function BeadRing({ progress, active }: { progress: number; active: boolean }) {
  const id = useId().replace(/:/g, "");
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 100 100" className="mc-ring" aria-hidden="true">
      <defs>
        <mask id={`m${id}`}>
          <circle cx="50" cy="50" r={r} fill="none" stroke="#fff" strokeWidth="8" strokeDasharray={`${progress * c} ${c}`} />
        </mask>
      </defs>
      <circle cx="50" cy="50" r={r} fill="none" stroke={active ? "#B96F58" : "#54202e"} strokeOpacity={active ? 0.45 : 0.22} strokeWidth="3.4" strokeLinecap="round" strokeDasharray="0 7.57" />
      {active && <circle cx="50" cy="50" r={r} fill="none" stroke="#C9892F" strokeWidth="3.8" strokeLinecap="round" strokeDasharray="0 7.57" mask={`url(#m${id})`} />}
    </svg>
  );
}

function DiscLabel({ card, size }: { card: Card; size: string }) {
  const Icon = (card.catalogId && ICON[card.catalogId]) || Music;
  return card.record?.coverImageUrl ? <img src={card.record.coverImageUrl} alt="" loading="lazy" /> : <Icon className={size} aria-hidden="true" />;
}

export default function MantrasChantsPage() {
  const { t } = useTranslation();
  const { data: records, isLoading, isError } = useMantrasChants();
  const [active, setActive] = useState<MantraCategory | null>(null); // null = All
  const [currentId, setCurrentId] = useState<string | null>(null); // the mantra loaded in the player
  const [isPlaying, setIsPlaying] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [time, setTime] = useState({ at: 0, total: 0 });
  const [repeat, setRepeat] = useState(false);
  const [lyricsId, setLyricsId] = useState<string | null>(null);
  // One audio element for the whole page: starting a mantra replaces whatever was playing, so only one can ever play.
  const audio = useRef<HTMLAudioElement | null>(null);
  const counted = useRef<Set<string>>(new Set());
  const lyricsFrom = useRef<HTMLElement | null>(null);

  useEffect(() => () => { audio.current?.pause(); }, []);
  useEffect(() => { if (audio.current) audio.current.loop = repeat; }, [repeat]);
  // The player bar is fixed to the bottom; give the page room so it never covers the footer.
  const playerOpen = Boolean(currentId);
  useEffect(() => {
    if (!playerOpen) return;
    const prev = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "6.5rem";
    return () => { document.body.style.paddingBottom = prev; };
  }, [playerOpen]);

  // Only mantras with uploaded audio are listed: the catalog ones first, then other uploaded records.
  const cards = useMemo<Card[]>(() => {
    const { matched, extras } = matchRecords(records ?? []);
    const base: Card[] = MANTRA_CATALOG.map((c) => ({ id: c.id, catalogId: c.id, name: c.name, categories: c.categories, record: matched.get(c.id) ?? null }));
    const more: Card[] = extras.map((r) => { const cat = categoryOfRecord(r); return { id: `rec-${r.id}`, catalogId: null, name: r.title, categories: cat ? [cat] : [], record: r }; });
    return [...base, ...more].filter((c) => c.record?.audioUrl);
  }, [records]);
  const shown = useMemo(() => (active ? cards.filter((c) => c.categories.includes(active)) : cards), [cards, active]);

  const catLabel = (k: MantraCategory) => t(`mantras.categories.${k}`, { defaultValue: CATEGORY_LABEL[k] });
  const nameOf = (c: Card) => (c.catalogId ? t(`mantras.items.${c.catalogId}`, { defaultValue: c.name }) : c.name);
  const aboutOf = (c: Card) => (c.catalogId ? t(`mantras.about.${c.catalogId}`) : c.record?.meaning || c.record?.deity || c.categories.map(catLabel).join(", "));

  const start = (c: Card) => {
    const el = audio.current;
    const url = c.record?.audioUrl;
    if (!el || !url) return;
    setFailed(null);
    el.pause();
    el.src = url;
    el.loop = repeat;
    setCurrentId(c.id);
    setTime({ at: 0, total: c.record?.durationSeconds ?? 0 });
    setIsPlaying(true);
    const started = el.play();
    if (started && typeof started.catch === "function") started.catch(() => { setIsPlaying(false); setFailed(c.id); });
    if (c.record && !counted.current.has(c.record.id)) { // one counted play per visit, as before
      counted.current.add(c.record.id);
      devotionLibraryApi.registerMantraPlay(c.record.id).catch(() => {});
    }
  };

  const toggle = (c: Card) => {
    const el = audio.current;
    if (!el) return;
    if (currentId !== c.id) { start(c); return; }
    if (isPlaying) { el.pause(); return; }
    setFailed(null);
    setIsPlaying(true);
    const resumed = el.play();
    if (resumed && typeof resumed.catch === "function") resumed.catch(() => { setIsPlaying(false); setFailed(c.id); });
  };

  const current = cards.find((c) => c.id === currentId) ?? null;
  const step = (dir: 1 | -1) => {
    if (!shown.length) return;
    const i = shown.findIndex((c) => c.id === currentId);
    const next = i < 0 ? shown[0] : shown[(i + dir + shown.length) % shown.length];
    start(next);
  };
  const closePlayer = () => { audio.current?.pause(); setCurrentId(null); setIsPlaying(false); setFailed(null); };

  const openLyrics = cards.find((c) => c.id === lyricsId) ?? null;
  // Keep showing the last mantra's words while the panel animates closed.
  const lastLyrics = useRef<Card | null>(null);
  if (openLyrics) lastLyrics.current = openLyrics;
  const lyricsCard = openLyrics ?? lastLyrics.current;
  const progress = time.total > 0 ? Math.min(1, time.at / time.total) : 0;

  return (
    <DevotionLayout>
      <div className={`relative z-10 mx-auto max-w-[88rem] px-4 page-top sm:px-6 lg:px-10 pb-12`}>
        <header className="max-w-3xl pt-10 sm:pt-12">
          <h1 className="hl-serif t-h1 text-[#54202e]">{t("mantras.title")}</h1>
          <p className="mt-3 font-home-sans text-base leading-relaxed text-[#5b3a2a] md:text-lg">{t("mantras.subtitle")}</p>
          {/* Library Switcher */}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Link to="/devotion/books" className="inline-flex items-center gap-1.5 rounded-full border border-[#54202e]/20 bg-[#54202e]/5 px-4 py-1.5 text-xs font-medium text-[#54202e] transition-colors hover:bg-[#54202e]/10">
              <BookOpen size={13} aria-hidden="true" /> {t("nav.spiritualBooks", { defaultValue: "Spiritual Books" })}
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B96F58] px-4 py-1.5 text-xs font-semibold text-[#FFF8F2] shadow-sm">
              <Music size={13} aria-hidden="true" /> {t("nav.mantrasChants", { defaultValue: "Mantras & Chants" })}
            </span>
          </div>
        </header>

        {/* One shared audio element (hidden): the discs and the player bar drive it */}
        {/* A pause event that arrives after the next mantra has already started is ignored (the element is no longer paused). */}
        <audio
          ref={audio}
          preload="none"
          onPause={(e) => { if (e.currentTarget.paused) setIsPlaying(false); }}
          onPlay={() => setIsPlaying(true)}
          onEnded={() => setIsPlaying(false)}
          onError={() => { if (currentId) setFailed((f) => f ?? currentId); setIsPlaying(false); }}
          onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d)) setTime((x) => ({ ...x, total: d })); }}
          onTimeUpdate={(e) => { const el = e.currentTarget; setTime({ at: el.currentTime, total: Number.isFinite(el.duration) && el.duration > 0 ? el.duration : time.total }); }}
        />

        {/* Categories: one row that swipes or scrolls sideways (no visible scrollbar). The edges fade to show there is more. */}
        <div role="group" aria-label={t("mantras.filtersLabel")} data-testid="mantra-filters" className="-mx-4 mb-8 mt-8 flex gap-2 overflow-x-auto px-4 py-2 [-ms-overflow-style:none] [mask-image:linear-gradient(90deg,transparent,#000_1rem,#000_calc(100%-1.5rem),transparent)] [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:[mask-image:linear-gradient(90deg,#000_calc(100%-2rem),transparent)] [&::-webkit-scrollbar]:hidden">
          {([null, ...MANTRA_CATEGORIES] as (MantraCategory | null)[]).map((k) => {
            const on = active === k;
            return (
              <button
                key={k ?? "__all"}
                type="button"
                aria-pressed={on}
                onClick={(e) => { setActive(k); e.currentTarget.scrollIntoView?.({ block: "nearest", inline: "nearest" }); }}
                className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 font-home-sans text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] focus-visible:ring-offset-2 ${on ? "border-[#54202e] bg-[#54202e] text-[#FFF6E6]" : "border-[#54202e]/20 text-[#54202e] hover:border-[#B96F58] hover:bg-[#FFF3EA]"}`}
              >
                {k === null ? t("mantras.all") : catLabel(k)}
              </button>
            );
          })}
        </div>

        {isLoading ? (
          null
        ) : isError ? (
          <p className="text-home-muted">{t("mantras.loadError")}</p>
        ) : !shown.length ? (
          <p className="py-10 text-home-muted" role="status" data-testid="mantra-empty">{t("mantras.none")}</p>
        ) : (
          <ul className="mc-grid" data-testid="mantra-grid">
            {shown.map((c) => {
              const name = nameOf(c);
              const isCurrent = currentId === c.id;
              const playingThis = isCurrent && isPlaying;
              const hasLyrics = Boolean(c.record?.lyricsText || c.record?.meaning);
              const duration = clock(c.record?.durationSeconds);
              return (
                <li key={c.id} data-testid="mantra-card" data-mantra={c.id} data-playing={playingThis || undefined} className="flex min-w-0 flex-col items-center text-center">
                  <button
                    type="button"
                    onClick={() => toggle(c)}
                    aria-pressed={playingThis}
                    aria-label={t(playingThis ? "mantras.pauseAria" : "mantras.playAria", { name })}
                    title={t(playingThis ? "mantras.pause" : "mantras.play")}
                    data-testid="mantra-play"
                    className="mc-disc-btn"
                  >
                    <BeadRing progress={isCurrent ? progress : 0} active={isCurrent} />
                    <span className="mc-disc" data-playing={playingThis}>
                      <span className="mc-label"><DiscLabel card={c} size="h-[38%] w-[38%]" /></span>
                    </span>
                    <span className="mc-badge" aria-hidden="true">
                      {playingThis ? <Pause className="h-[42%] w-[42%] fill-current" /> : <Play className="ml-[6%] h-[42%] w-[42%] fill-current" />}
                    </span>
                  </button>

                  <h2 className={`hl-serif mt-4 line-clamp-2 break-words text-base font-semibold leading-snug transition-colors ${isCurrent ? "text-[#8E2A1B]" : "text-[#54202e]"}`}>{name}</h2>
                  <p className="mt-1 line-clamp-2 max-w-[22ch] font-home-sans text-[0.8rem] leading-snug text-home-muted">{aboutOf(c)}</p>
                  {(duration || hasLyrics) && (
                    <p className="mt-2 flex items-center gap-3 font-home-sans text-xs text-home-muted">
                      {duration && <span className="tabular-nums">{duration}</span>}
                      {hasLyrics && (
                        <button
                          type="button"
                          onClick={(e) => { lyricsFrom.current = e.currentTarget; setLyricsId(c.id); }}
                          aria-haspopup="dialog"
                          className="rounded font-semibold text-[#8E3F2C] underline decoration-[#B96F58]/50 underline-offset-4 hover:text-[#54202e] hover:decoration-[#54202e] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]"
                        >
                          {t("mantras.lyrics")}
                        </button>
                      )}
                    </p>
                  )}
                  {failed === c.id && <p role="alert" className="mt-2 font-home-sans text-xs text-[#9C2A1B]">{t("mantras.audioError")}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Player bar: stays at the bottom while a mantra is loaded, so browsing never stops the chant */}
      {current && (
        <div className="mc-player fixed inset-x-0 bottom-0 z-40 text-[#FFF1E2]" data-testid="mantra-player" role="region" aria-label={t("mantras.nowPlaying")}>
          <div className="mx-auto flex max-w-[88rem] flex-col gap-2 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 lg:px-10">
            <div className="flex items-center gap-3 sm:gap-5">
              <span className="mc-mini" data-playing={isPlaying} aria-hidden="true"><span><DiscLabel card={current} size="h-3.5 w-3.5" /></span></span>
              <div className="min-w-0 flex-1">
                <p className="font-home-sans text-[0.7rem] font-semibold text-[#E8BE7A]">{t("mantras.nowPlaying")}</p>
                <p className="hl-serif truncate text-base font-semibold leading-tight">{nameOf(current)}</p>
              </div>

              <div className="flex items-center gap-1 sm:gap-2">
                <button type="button" onClick={() => step(-1)} aria-label={t("mantras.previous")} title={t("mantras.previous")} className="hidden h-10 w-10 items-center justify-center rounded-full text-[#FFF1E2]/85 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE7A] sm:flex">
                  <SkipBack className="h-5 w-5 fill-current" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => toggle(current)}
                  aria-label={t(isPlaying ? "mantras.pauseAria" : "mantras.playAria", { name: nameOf(current) })}
                  data-testid="player-toggle"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F6D9A0] text-[#3b1420] transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE7A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#3b1420]"
                >
                  {isPlaying ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />}
                </button>
                <button type="button" onClick={() => step(1)} aria-label={t("mantras.next")} title={t("mantras.next")} className="hidden h-10 w-10 items-center justify-center rounded-full text-[#FFF1E2]/85 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE7A] sm:flex">
                  <SkipForward className="h-5 w-5 fill-current" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setRepeat((r) => !r)} aria-pressed={repeat} aria-label={t("mantras.repeat")} title={t("mantras.repeat")} className={`hidden h-10 w-10 items-center justify-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE7A] sm:flex ${repeat ? "bg-[#F6D9A0]/20 text-[#F6D9A0]" : "text-[#FFF1E2]/70 hover:bg-white/10 hover:text-white"}`}>
                  <Repeat className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
                {(current.record?.lyricsText || current.record?.meaning) && (
                  <button type="button" onClick={(e) => { lyricsFrom.current = e.currentTarget; setLyricsId(current.id); }} aria-haspopup="dialog" className="hidden h-10 items-center rounded-full px-3 font-home-sans text-sm font-semibold text-[#FFF1E2]/85 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE7A] md:flex">
                    {t("mantras.lyrics")}
                  </button>
                )}
                {current.record && (
                  <a href={devotionLibraryApi.mantraDownloadUrl(current.record.id)} target="_blank" rel="noreferrer" aria-label={t("mantras.downloadAria", { name: nameOf(current) })} title={t("mantras.download")} className="hidden h-10 w-10 items-center justify-center rounded-full text-[#FFF1E2]/70 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE7A] sm:flex">
                    <Download className="h-[18px] w-[18px]" aria-hidden="true" />
                  </a>
                )}
                <button type="button" onClick={closePlayer} aria-label={t("mantras.closePlayer")} title={t("mantras.closePlayer")} className="flex h-10 w-10 items-center justify-center rounded-full text-[#FFF1E2]/70 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE7A]">
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 font-home-sans text-[0.7rem] tabular-nums text-[#FFF1E2]/70">
              <span className="w-9 text-right">{clock(time.at) ?? "0:00"}</span>
              <input
                type="range"
                className="mc-seek"
                min={0}
                max={time.total || 0}
                step={0.1}
                value={Math.min(time.at, time.total || 0)}
                disabled={!time.total}
                onChange={(e) => { const v = Number(e.target.value); if (audio.current) audio.current.currentTime = v; setTime((x) => ({ ...x, at: v })); }}
                aria-label={t("mantras.seek")}
                style={{ ["--p" as string]: `${progress * 100}%` }}
              />
              <span className="w-9">{clock(time.total) ?? "–:––"}</span>
            </div>
          </div>
        </div>
      )}

      {/* Lyrics: a dark panel from the right (a bottom sheet on phones), with the words large and centred */}
      <Dialog.Root open={Boolean(openLyrics)} onOpenChange={(o) => { if (!o) setLyricsId(null); }}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#2a0e15]/50 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          {lyricsCard?.record && (
            <Dialog.Content
              data-testid="mantra-lyrics"
              aria-describedby={undefined}
              onCloseAutoFocus={(e) => { e.preventDefault(); lyricsFrom.current?.focus(); }}
              className="mc-lyrics fixed inset-x-0 bottom-0 z-[61] flex max-h-[85vh] flex-col rounded-t-2xl text-[#FFF1E2] focus:outline-none md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[30rem] md:rounded-none md:rounded-l-2xl"
            >
              <div className="flex items-start gap-4 border-b border-white/10 px-6 pb-5 pt-6">
                <span className="mc-mini" data-playing={currentId === lyricsCard.id && isPlaying} aria-hidden="true"><span><DiscLabel card={lyricsCard} size="h-3.5 w-3.5" /></span></span>
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="hl-serif break-words text-xl font-semibold leading-snug">{nameOf(lyricsCard)}</Dialog.Title>
                  <p className="mt-1 font-home-sans text-sm text-[#FFF1E2]/65">{aboutOf(lyricsCard)}</p>
                </div>
                <Dialog.Close aria-label={t("mantras.close")} className="-mr-2 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#FFF1E2]/75 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE7A]">
                  <X className="h-5 w-5" aria-hidden="true" />
                </Dialog.Close>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-6 py-8 text-center sm:px-10">
                {lyricsCard.record.lyricsText && <p className="whitespace-pre-line break-words text-xl leading-[1.9] text-[#F6D9A0] sm:text-2xl">{lyricsCard.record.lyricsText}</p>}
                {lyricsCard.record.lyricsText && lyricsCard.record.meaning && <span className="mx-auto my-7 block h-px w-16 bg-[#E8BE7A]/40" aria-hidden="true" />}
                {lyricsCard.record.meaning && <p className="mx-auto max-w-[40ch] whitespace-pre-line break-words font-home-sans text-[0.95rem] leading-relaxed text-[#FFF1E2]/75">{lyricsCard.record.meaning}</p>}
              </div>

              <div className="flex items-center gap-3 border-t border-white/10 px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
                <button
                  type="button"
                  onClick={() => toggle(lyricsCard)}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#F6D9A0] px-5 font-home-sans text-sm font-semibold text-[#3b1420] transition-colors hover:bg-[#FBE6BD] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE7A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#2c0f17]"
                >
                  {currentId === lyricsCard.id && isPlaying ? <Pause className="h-4 w-4 fill-current" aria-hidden="true" /> : <Play className="h-4 w-4 fill-current" aria-hidden="true" />}
                  {t(currentId === lyricsCard.id && isPlaying ? "mantras.pause" : "mantras.play")}
                </button>
                <a href={devotionLibraryApi.mantraDownloadUrl(lyricsCard.record.id)} target="_blank" rel="noreferrer" aria-label={t("mantras.downloadAria", { name: nameOf(lyricsCard) })} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#E8BE7A]/40 text-[#F6D9A0] transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E8BE7A]">
                  <Download className="h-4 w-4" aria-hidden="true" />
                </a>
              </div>
            </Dialog.Content>
          )}
        </Dialog.Portal>
      </Dialog.Root>
    </DevotionLayout>
  );
}
