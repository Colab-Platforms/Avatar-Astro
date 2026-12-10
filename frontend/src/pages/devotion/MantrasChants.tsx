import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronDown, Download, Flame, Flower2, Moon, Mountain, Music, Pause, Play, Shell, Sparkles, Sun, Sunrise } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import DevotionLayout from "@/components/DevotionLayout";
import { devotionLibraryApi } from "@/features/devotionLibrary/api";
import { useMantrasChants } from "@/features/devotionLibrary/hooks";
import type { PublicMantraChant } from "@/features/devotionLibrary/types";
import { CATEGORY_LABEL, MANTRA_CATALOG, MANTRA_CATEGORIES, categoryOfRecord, matchRecords, type MantraCategory } from "@/data/mantraCatalog";

const ICON: Record<string, LucideIcon> = {
  gayatri: Sun, mahamrityunjaya: Moon, omnamahshivaya: Mountain, harekrishna: Music, gamganapataye: Sparkles,
  hanuman: Flame, mahalakshmi: Flower2, saraswati: BookOpen, vishnu: Shell, shriramjairam: Sunrise,
};

const clock = (s: number | null | undefined) => (s && s > 0 ? `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}` : null);

interface Card {
  id: string;
  /** Catalog id (translated name) or null for an extra uploaded record, which keeps its own title. */
  catalogId: string | null;
  name: string;
  categories: MantraCategory[];
  record: PublicMantraChant | null;
}

export default function MantrasChantsPage() {
  const { t } = useTranslation();
  const { data: records, isLoading, isError } = useMantrasChants();
  const [active, setActive] = useState<MantraCategory | null>(null); // null = All
  const [expanded, setExpanded] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // One audio element for the whole page: starting a mantra replaces whatever was playing, so only one can ever play.
  const audio = useRef<HTMLAudioElement | null>(null);
  const counted = useRef<Set<string>>(new Set());

  useEffect(() => () => { audio.current?.pause(); }, []);

  // Only mantras with uploaded audio are listed: the catalog ones first, then other uploaded records.
  const cards = useMemo<Card[]>(() => {
    const { matched, extras } = matchRecords(records ?? []);
    const base: Card[] = MANTRA_CATALOG.map((c) => ({ id: c.id, catalogId: c.id, name: c.name, categories: c.categories, record: matched.get(c.id) ?? null }));
    const more: Card[] = extras.map((r) => { const cat = categoryOfRecord(r); return { id: `rec-${r.id}`, catalogId: null, name: r.title, categories: cat ? [cat] : [], record: r }; });
    return [...base, ...more].filter((c) => c.record?.audioUrl);
  }, [records]);
  const shown = useMemo(() => (active ? cards.filter((c) => c.categories.includes(active)) : cards), [cards, active]);

  const toggle = (c: Card) => {
    const el = audio.current;
    const url = c.record?.audioUrl;
    if (!el || !url) return;
    setFailed(null);
    if (playing === c.id) { el.pause(); return; }
    el.pause();
    el.src = url;
    setPlaying(c.id);
    const started = el.play();
    if (started && typeof started.catch === "function") started.catch(() => { setPlaying(null); setFailed(c.id); });
    if (c.record && !counted.current.has(c.record.id)) { // one counted play per visit, as before
      counted.current.add(c.record.id);
      devotionLibraryApi.registerMantraPlay(c.record.id).catch(() => {});
    }
  };

  const catLabel = (k: MantraCategory) => t(`mantras.categories.${k}`, { defaultValue: CATEGORY_LABEL[k] });

  return (
    <DevotionLayout>
      <div className="relative z-10 mx-auto w-full max-w-[1500px] px-3 pb-12 pt-28 sm:px-6 sm:pt-24 lg:w-[90%] lg:px-0">
        <div className="mx-auto mb-5 max-w-2xl text-center">
          <span className="mb-2 inline-block font-home-sans text-[0.75rem] font-bold uppercase tracking-[0.2em] text-home-gerua">{t("mantras.eyebrow")}</span>
          <h1 className="hl-serif mb-3 text-3xl font-semibold text-home-ink sm:text-4xl">{t("mantras.title")}</h1>
          <p className="font-home-sans text-home-muted">{t("mantras.subtitle")}</p>
          {/* Library Switcher */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Link to="/devotion/books" className="inline-flex items-center gap-1.5 rounded-full border border-[#592209]/20 bg-[#592209]/5 px-4 py-1.5 text-xs font-medium text-[#592209] transition-colors hover:bg-[#592209]/10">
              <BookOpen size={13} aria-hidden="true" /> {t("nav.spiritualBooks", { defaultValue: "Spiritual Books" })}
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#BC6A4D] px-4 py-1.5 text-xs font-semibold text-[#FFF8F2] shadow-sm">
              <Music size={13} aria-hidden="true" /> {t("nav.mantrasChants", { defaultValue: "Mantras & Chants" })}
            </span>
          </div>
        </div>

        {/* One shared audio element (hidden): the cards' Play buttons drive it */}
        {/* A pause event that arrives after the next mantra has already started is ignored (the element is no longer paused). */}
        <audio ref={audio} preload="none" onPause={(e) => { if (e.currentTarget.paused) setPlaying(null); }} onEnded={() => setPlaying(null)} onError={() => { setFailed((f) => f ?? playing); setPlaying(null); }} />

        {/* Categories: one row at every width that swipes or scrolls sideways (no visible scrollbar). The edges fade to show there is more. */}
        <div role="group" aria-label={t("mantras.filtersLabel")} data-testid="mantra-filters" className="-mx-3 mb-3 flex gap-2 overflow-x-auto scroll-px-6 px-3 py-2 [-ms-overflow-style:none] [mask-image:linear-gradient(90deg,transparent,#000_1rem,#000_calc(100%-1.5rem),transparent)] [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:[mask-image:linear-gradient(90deg,#000_calc(100%-2rem),transparent)] [&::-webkit-scrollbar]:hidden">
          {([null, ...MANTRA_CATEGORIES] as (MantraCategory | null)[]).map((k) => {
            const on = active === k;
            return (
              <button
                key={k ?? "__all"}
                type="button"
                aria-pressed={on}
                onClick={(e) => { setActive(k); e.currentTarget.scrollIntoView?.({ block: "nearest", inline: "nearest" }); }}
                className={`shrink-0 grow whitespace-nowrap rounded-full border px-4 py-2 font-home-sans text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BC6A4D] focus-visible:ring-offset-2 ${on ? "border-[#7A1F14] bg-[#7A1F14] text-[#FFF6E6]" : "border-[#C9A24A]/60 bg-[#FFF8E8]/70 text-[#592209] hover:bg-[#FFEFD2]"}`}
              >
                {k === null ? t("mantras.all") : catLabel(k)}
              </button>
            );
          })}
        </div>

        {isLoading ? (
          null
        ) : isError ? (
          <p className="text-center text-home-muted">{t("mantras.loadError")}</p>
        ) : !shown.length ? (
          <p className="py-10 text-center text-home-muted" role="status" data-testid="mantra-empty">{t("mantras.none")}</p>
        ) : (
          <ul className="flex flex-col gap-3" data-testid="mantra-grid">
            {shown.map((c) => {
              const name = c.catalogId ? t(`mantras.items.${c.catalogId}`, { defaultValue: c.name }) : c.name;
              const about = c.catalogId ? t(`mantras.about.${c.catalogId}`) : c.record?.meaning || c.record?.deity || c.categories.map(catLabel).join(", ");
              const Icon = (c.catalogId && ICON[c.catalogId]) || Music;
              const isPlaying = playing === c.id;
              const open = expanded === c.id;
              const hasLyrics = Boolean(c.record?.lyricsText || c.record?.meaning);
              const duration = clock(c.record?.durationSeconds);
              const panelId = `lyrics-${c.id}`;
              return (
                <li
                  key={c.id}
                  data-testid="mantra-card"
                  data-mantra={c.id}
                  data-playing={isPlaying || undefined}
                  className={`rounded-2xl border p-2.5 transition-[border-color,box-shadow,background-color] duration-200 sm:p-4 lg:px-5 ${isPlaying ? "border-[#C9A24A] bg-[#FFF3D6] shadow-[inset_0_0_0_1px_#C9A24A,0_10px_28px_rgba(89,34,9,0.14)]" : "border-[#592209]/15 bg-[#FBF5EC] shadow-[0_1px_2px_rgba(39,35,31,0.05),0_6px_18px_rgba(89,34,9,0.07)] hover:border-[#C9A24A]/80 hover:bg-[#FFF9EE] hover:shadow-[0_2px_4px_rgba(39,35,31,0.06),0_10px_26px_rgba(89,34,9,0.13)]"}`}
                >
                  {/* Phones: artwork and text on top, controls on their own line. From md: one row, controls on the right. */}
                  <div className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-x-4 lg:gap-x-5 md:grid-cols-[5rem_minmax(0,1fr)_auto]">
                    <div className="grid h-14 w-14 place-items-center overflow-hidden rounded-xl border border-[#C9A24A]/60 bg-[#F5E9D6] text-home-gerua sm:h-20 sm:w-20">
                      {c.record?.coverImageUrl ? <img src={c.record.coverImageUrl} alt="" className="h-full w-full object-cover" loading="lazy" /> : <Icon className="h-7 w-7" aria-hidden="true" />}
                    </div>

                    <div className="min-w-0">
                      <h2 className="hl-serif break-words text-base font-semibold leading-snug text-home-ink sm:text-lg">{name}</h2>
                      <p className="mt-1 line-clamp-2 font-home-sans text-sm leading-snug text-home-muted">{about}</p>
                      {(isPlaying || duration) && (
                        <p className="mt-1.5 flex items-center gap-2 font-home-sans text-xs text-home-muted">
                          {isPlaying && (
                            <span data-testid="mantra-now-playing" className="inline-flex items-center gap-1.5 font-semibold text-[#7A1F14]">
                              <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
                                <span className="h-2 w-[3px] rounded-sm bg-current" /><span className="h-3 w-[3px] rounded-sm bg-current" /><span className="h-1.5 w-[3px] rounded-sm bg-current" />
                              </span>
                              {t("mantras.nowPlaying")}
                            </span>
                          )}
                          {duration && <span className="tabular-nums">{duration}</span>}
                        </p>
                      )}
                    </div>

                    <div className="col-span-2 flex flex-wrap items-center gap-2 border-t border-[#592209]/10 pt-2.5 md:col-span-1 md:justify-end md:border-0 md:pt-0">
                      <button
                        type="button"
                        onClick={() => toggle(c)}
                        aria-pressed={isPlaying}
                        aria-label={t(isPlaying ? "mantras.pauseAria" : "mantras.playAria", { name })}
                        title={t(isPlaying ? "mantras.pause" : "mantras.play")}
                        data-testid="mantra-play"
                        className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#7A1F14] text-[#FFF6E6] shadow-sm transition-colors hover:bg-[#8E2A1B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BC6A4D] focus-visible:ring-offset-2"
                      >
                        {isPlaying ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />}
                      </button>
                      {c.record && (
                        <a href={devotionLibraryApi.mantraDownloadUrl(c.record.id)} target="_blank" rel="noreferrer" aria-label={t("mantras.downloadAria", { name })} title={t("mantras.download")} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#C9A24A]/60 text-[#592209] transition-colors hover:border-[#C9A24A] hover:bg-[#FFEFD2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BC6A4D]">
                          <Download className="h-4 w-4" aria-hidden="true" />
                        </a>
                      )}
                      {hasLyrics && (
                        <button type="button" onClick={() => setExpanded(open ? null : c.id)} aria-expanded={open} aria-controls={open ? panelId : undefined} className={`ml-auto inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#C9A24A]/60 px-4 font-home-sans text-sm font-semibold text-[#592209] transition-colors hover:border-[#C9A24A] hover:bg-[#FFEFD2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BC6A4D] md:ml-0 ${open ? "bg-[#FFEFD2]" : ""}`}>
                          {t(open ? "mantras.hideLyrics" : "mantras.lyrics")} <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                  {failed === c.id && <p role="alert" className="mt-2 font-home-sans text-xs text-[#9C2A1B]">{t("mantras.audioError")}</p>}

                  {open && c.record && (
                    <div id={panelId} className="mt-3 space-y-2 rounded-xl border border-[#C9A24A]/35 bg-[#F5E9D6]/70 px-4 py-4 text-center">
                      {c.record.lyricsText && <p className="whitespace-pre-line text-base leading-relaxed text-home-ink sm:text-lg">{c.record.lyricsText}</p>}
                      {c.record.meaning && <p className="whitespace-pre-line text-sm text-home-muted">{c.record.meaning}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </DevotionLayout>
  );
}
