import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { RefObject } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Download, Music, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import DevotionLayout from "@/components/DevotionLayout";
import { LotusDivider } from "@/components/devotion/BookshelfArt";
import { devotionLibraryApi } from "@/features/devotionLibrary/api";
import { useSpiritualBooks } from "@/features/devotionLibrary/hooks";
import type { PublicSpiritualBook } from "@/features/devotionLibrary/types";
import "./SpiritualBooks.css";

/** Lower-case letters and digits only, so a category from the data maps to a stable dictionary key. */
const catKey = (c: string) => c.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The existing Divya Shloka screen: scripture verses with their meanings. */
const SHLOKA_ROUTE = "/inner-voice/wisdom";

/**
 * The page offers five filters. Stored categories are never changed; each one is mapped onto a filter here.
 * Known categories map exactly; anything new an admin types is matched by keyword. A book that fits no group is
 * still listed under All Books.
 */
const GROUPS = ["scripture", "zodiac", "selfDiscovery", "spirituality"] as const;
type Group = (typeof GROUPS)[number];
const EXACT: Record<string, Group> = { bhagavadgita: "scripture", vedicwisdom: "scripture", astrology: "zodiac", spiritualguide: "spirituality" };
const KEYWORDS: [Group, RegExp][] = [
  ["zodiac", /zodiac|astro|jyotish|horoscope|rashi|sign/],
  ["scripture", /scriptur|gita|veda|vedic|upanishad|purana|shastra|shloka|ramayan|mahabharat/],
  ["selfDiscovery", /self|discover|growth|mind|karma|purpose|wellbeing/],
  ["spirituality", /spiritual|yoga|meditat|devotion|bhakti|dharma/],
];
const groupOf = (category: string): Group | null => {
  const k = catKey(category);
  if (EXACT[k]) return EXACT[k];
  const lower = category.toLowerCase();
  return KEYWORDS.find(([, re]) => re.test(lower))?.[0] ?? null;
};

/** How many books stand on one shelf at a given shelf width. */
const colsFor = (w: number) => (w < 420 ? 2 : w < 680 ? 3 : w < 920 ? 4 : w < 1180 ? 5 : 6);

/** Tracks the width of the shelf area and turns it into a books-per-shelf count. A callback ref, because the shelf only mounts once books have loaded. */
function useShelfColumns() {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [cols, setCols] = useState(() => (typeof window === "undefined" ? 6 : colsFor(window.innerWidth)));
  useLayoutEffect(() => {
    if (!el) return;
    const update = () => setCols(colsFor(el.clientWidth || window.innerWidth));
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, cols] as const;
}

/** The cover as a standing book: artwork (or a plain cloth cover) on the front, with a spine and page edges. */
function Book3D({ book, open }: { book: PublicSpiritualBook; open: boolean }) {
  return (
    <span className="sb-book" data-open={open} aria-hidden="true">
      <span className="sb-spine" />
      <span className="sb-pages" />
      <span className="sb-front">
        {book.coverImageUrl ? (
          <img src={book.coverImageUrl} alt="" width={400} height={600} loading="lazy" />
        ) : (
          <span className="sb-cloth">
            <span className="hl-serif text-[clamp(0.8rem,1.4vw,1.05rem)] font-semibold leading-tight">{book.title}</span>
            {book.author && <span className="font-home-sans text-[0.65rem] opacity-80">{book.author}</span>}
          </span>
        )}
      </span>
    </span>
  );
}

/** The chosen book in a pop-up: the cover on a tinted panel, then its details, description and download. */
function BookDialog({ book: current, catLabel, onClose, returnFocusTo }: { book: PublicSpiritualBook | null; catLabel: string; onClose: () => void; returnFocusTo: RefObject<HTMLElement | null> }) {
  const { t } = useTranslation();
  // Keep showing the last book while the pop-up animates closed.
  const last = useRef(current);
  if (current) last.current = current;
  const book = current ?? last.current;
  const lastLabel = useRef(catLabel);
  if (current) lastLabel.current = catLabel;
  catLabel = lastLabel.current;
  return (
    <Dialog.Root open={Boolean(current)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#2a0e15]/55 backdrop-blur-[3px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        {book && (
          <Dialog.Content
            data-testid="book-details"
            // The books are not Radix triggers, so hand focus back to the one that was opened.
            onCloseAutoFocus={(e) => { e.preventDefault(); returnFocusTo.current?.focus(); }}
            aria-describedby={book.description ? "book-dialog-desc" : undefined}
            className="sb-dialog fixed inset-x-0 bottom-0 z-[61] flex max-h-[88vh] flex-col overflow-hidden rounded-t-2xl bg-[#FFFAF3] shadow-[0_-10px_40px_rgba(42,14,21,0.35)] focus:outline-none sm:inset-0 sm:m-auto sm:h-fit sm:max-h-[min(40rem,88vh)] sm:w-[min(52rem,calc(100vw-3rem))] sm:flex-row sm:rounded-2xl sm:shadow-[0_30px_80px_-20px_rgba(42,14,21,0.6)]"
          >
            {/* Grab handle on phones, where the pop-up rises from the bottom */}
            <span className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-[#54202e]/20 sm:hidden" aria-hidden="true" />

            {/* Cover panel */}
            <div className="flex shrink-0 items-center gap-4 px-5 pb-4 pt-3 sm:w-[18rem] sm:flex-col sm:justify-center sm:gap-0 sm:bg-[radial-gradient(circle_at_50%_40%,#FBE9DE,#F2D3C4)] sm:p-10">
              <div className="sb-cover aspect-[2/3] w-20 shrink-0 sm:w-full sm:max-w-[11rem]">
                {book.coverImageUrl ? (
                  <img src={book.coverImageUrl} alt="" width={400} height={600} className="h-full w-full object-cover" />
                ) : (
                  <span className="sb-cloth"><span className="hl-serif text-sm font-semibold leading-tight">{book.title}</span></span>
                )}
              </div>
              {/* On phones the title sits beside a small cover */}
              <div className="min-w-0 sm:hidden">
                <p className="font-home-sans text-xs font-semibold text-[#B96F58]">{catLabel}</p>
                <p className="hl-serif mt-0.5 break-words text-lg font-semibold leading-snug text-[#54202e]">{book.title}</p>
                {book.author && <p className="mt-0.5 break-words font-home-sans text-sm text-home-muted">{book.author}</p>}
              </div>
            </div>

            {/* Details */}
            <div className="flex min-h-0 flex-1 flex-col border-t border-[#54202e]/10 sm:border-t-0">
              <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-4 sm:px-9 sm:pb-6 sm:pt-9">
                <div className="hidden sm:block">
                  <span className="inline-block rounded-full bg-[#B96F58]/[0.14] px-3 py-1 font-home-sans text-xs font-semibold text-[#8E3F2C]">{catLabel}</span>
                </div>
                <Dialog.Title className="hl-serif break-words text-[#54202e] max-sm:sr-only sm:mt-3 sm:pr-8 sm:text-[1.75rem] sm:font-semibold sm:leading-tight">{book.title}</Dialog.Title>
                {book.author && <p className="mt-1.5 hidden break-words font-home-sans text-sm text-home-muted sm:block">{t("spiritualBooks.by", { author: book.author })}</p>}
                {book.description && (
                  <Dialog.Description asChild>
                    <p id="book-dialog-desc" className="mt-0 whitespace-pre-line break-words font-home-sans text-[0.95rem] leading-[1.75] text-[#4a2c22] sm:mt-5">{book.description}</p>
                  </Dialog.Description>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 border-t border-[#54202e]/10 bg-[#FFF6EC] px-5 py-4 sm:px-9">
                {book.hasFile ? (
                  <a
                    href={devotionLibraryApi.bookDownloadUrl(book.id)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={t("spiritualBooks.downloadAria", { title: book.title })}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#722E40] px-5 py-2 font-home-sans text-sm font-semibold text-[#FFF6E6] transition-colors duration-200 hover:bg-[#8E2A1B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] focus-visible:ring-offset-2 sm:flex-none"
                  >
                    <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("spiritualBooks.download")}</span>
                  </a>
                ) : (
                  <p className="font-home-sans text-sm text-home-muted">{t("spiritualBooks.pdfPending")}</p>
                )}
              </div>
            </div>

            <Dialog.Close
              aria-label={t("spiritualBooks.close")}
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[#FFFAF3]/90 text-[#54202e] transition-colors hover:bg-[#54202e]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Dialog.Close>
          </Dialog.Content>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default function SpiritualBooksPage() {
  const { t } = useTranslation();
  const { data: books, isLoading, isError } = useSpiritualBooks();
  const [active, setActive] = useState<Group | null>(null); // null = All Books
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [shelfRef, cols] = useShelfColumns();
  const openedFrom = useRef<HTMLButtonElement | null>(null);

  const catLabel = (c: string) => t(`spiritualBooks.category.${catKey(c)}`, { defaultValue: c });
  // Only groups that contain at least one real book are offered, so none can be empty.
  const groups = useMemo(() => GROUPS.filter((g) => (books ?? []).some((b) => groupOf(b.category) === g)), [books]);
  useEffect(() => { if (active && !groups.includes(active)) setActive(null); }, [groups, active]);

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => (books ?? []).filter((b) => (!active || groupOf(b.category) === active) && (!q || b.title.toLowerCase().includes(q) || (b.author ?? "").toLowerCase().includes(q))),
    [books, active, q],
  );
  // A book hidden by a filter or search cannot stay open.
  useEffect(() => { if (openId && !shown.some((b) => b.id === openId)) setOpenId(null); }, [shown, openId]);

  const shelves = useMemo(() => {
    const rows: PublicSpiritualBook[][] = [];
    for (let i = 0; i < shown.length; i += cols) rows.push(shown.slice(i, i + cols));
    return rows;
  }, [shown, cols]);

  const openBook = shown.find((b) => b.id === openId) ?? null;

  return (
    <DevotionLayout>
      <div className="relative z-10 mx-auto max-w-[88rem] px-4 page-top pb-8 sm:px-6 lg:px-10">
        <header className="grid gap-6 pt-10 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-end lg:gap-12">
          <div className="max-w-3xl">
            <h1 className="hl-serif t-h1 text-[#54202e]">{t("spiritualBooks.title")}</h1>
            <div className="mt-2"><LotusDivider label={t("spiritualBooks.dividerAlt")} /></div>
            <p className="mt-3 font-home-sans text-base leading-relaxed text-[#5b3a2a] md:text-lg">{t("spiritualBooks.intro")}</p>
            {/* Library Switcher */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#B96F58] px-4 py-1.5 text-xs font-semibold text-[#FFF8F2] shadow-sm">
                <BookOpen size={13} aria-hidden="true" /> {t("nav.spiritualBooks", { defaultValue: "Spiritual Books" })}
              </span>
              <Link to="/devotion/mantras-chants" className="inline-flex items-center gap-1.5 rounded-full border border-[#54202e]/20 bg-[#54202e]/5 px-4 py-1.5 text-xs font-medium text-[#54202e] transition-colors hover:bg-[#54202e]/10">
                <Music size={13} aria-hidden="true" /> {t("nav.mantrasChants", { defaultValue: "Mantras & Chants" })}
              </Link>
            </div>
          </div>

          {/* Explore Divya Shlokas: a compact panel beside the heading, so the shelves below can use the full width */}
          <aside className="flex items-center gap-4 rounded-xl bg-[#FFF8E8]/80 p-4 ring-1 ring-[#B96F58]/40 sm:p-5" data-testid="divya-shloka-promo">
            <img src="/images/divya-shloka/divya-shloka-logo.webp" alt="" aria-hidden="true" width={256} height={203} className="hidden h-auto w-16 shrink-0 select-none sm:block" draggable={false} />
            <div className="min-w-0">
              <h2 className="hl-serif text-lg font-semibold leading-tight text-[#54202e]">{t("spiritualBooks.shloka.title")}</h2>
              <p className="mt-1 font-home-sans text-sm leading-snug text-[#5b3a2a]">{t("spiritualBooks.shloka.description")}</p>
              <Link to={SHLOKA_ROUTE} className="mt-2 inline-flex items-center gap-1.5 font-home-sans text-sm font-semibold text-[#722E40] underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]">
                {t("spiritualBooks.shloka.button")}
                <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </header>

        {isLoading ? (
          null
        ) : isError ? (
          <p className="py-10 text-home-muted">{t("spiritualBooks.loadError")}</p>
        ) : !books?.length ? (
          <div className="flex flex-col items-start gap-3 py-16">
            <BookOpen className="h-9 w-9 text-home-gerua" />
            <p className="text-home-muted">{t("spiritualBooks.empty")}</p>
          </div>
        ) : (
          <div className="mt-8">
            {/* Filters and search share one row on desktop; the filters swipe sideways (no scrollbar) when they do not fit */}
            <div className="flex flex-col gap-3 border-b border-[#B96F58]/40 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
              <div role="group" aria-label={t("spiritualBooks.filtersLabel")} className="-mx-4 flex min-w-0 gap-6 overflow-x-auto px-4 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden" data-testid="book-filters">
                {[null, ...groups].map((g) => {
                  const on = active === g;
                  return (
                    <button
                      key={g ?? "__all"}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setActive(g)}
                      className={`-mb-px shrink-0 whitespace-nowrap border-b-2 py-3 font-home-sans text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] ${on ? "border-[#B96F58] text-[#54202e]" : "border-transparent text-[#5b3a2a]/70 hover:text-[#54202e]"}`}
                    >
                      {g === null ? t("spiritualBooks.all") : t(`spiritualBooks.groups.${g}`)}
                    </button>
                  );
                })}
              </div>
              <div className="relative w-full pb-3 lg:w-80 lg:shrink-0 xl:w-96 lg:pb-0">
                <Search className="pointer-events-none absolute left-3 top-[calc(50%-0.375rem)] h-4 w-4 -translate-y-1/2 text-[#B96F58] lg:top-1/2" aria-hidden="true" />
                <input
                  type="text"
                  inputMode="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label={t("spiritualBooks.search.label")}
                  placeholder={t("spiritualBooks.search.placeholder")}
                  data-testid="book-search"
                  className="h-10 w-full rounded-full border border-[#B96F58]/50 bg-[#FFF8E8]/70 pl-9 pr-9 font-home-sans text-sm text-[#45232A] placeholder:text-[#5b3a2a]/55 focus:border-[#B96F58] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]"
                />
                {query && (
                  <button type="button" onClick={() => setQuery("")} aria-label={t("spiritualBooks.search.clear")} className="absolute right-2 top-[calc(50%-0.375rem)] flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#54202e] hover:bg-[#54202e]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] lg:top-1/2">
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div ref={shelfRef} className="mt-2" data-testid="bookshelf" aria-label={t("spiritualBooks.title")}>
              {!shown.length ? (
                <p className="py-10 text-home-muted" role="status">{t("spiritualBooks.noResults")}</p>
              ) : (
                <>
                  <p className="mt-4 font-home-sans text-sm text-home-muted">{t("spiritualBooks.pickHint")}</p>
                  {shelves.map((row, r) => (
                    <ul key={r} className="sb-shelf mt-2 pb-8" style={{ ["--sb-cols" as string]: cols }}>
                      <li className="sb-ledge" aria-hidden="true" role="presentation" />
                      {row.map((book, c) => {
                        const open = book.id === openId;
                        return (
                          <li key={book.id} className="sb-item" style={{ gridColumn: c + 1 }} data-testid="book-card">
                            <button type="button" onClick={(e) => { openedFrom.current = e.currentTarget; setOpenId(book.id); }} aria-haspopup="dialog" aria-label={book.title} className="sb-book-btn">
                              <Book3D book={book} open={open} />
                            </button>
                            <span aria-hidden="true" />
                            <div className="px-2 pt-3 text-center">
                              <h2 className="hl-serif line-clamp-2 break-words text-sm font-semibold leading-snug text-[#54202e] sm:text-[0.95rem]">{book.title}</h2>
                              {book.author && <p className="mt-0.5 line-clamp-1 break-words font-home-sans text-xs text-home-muted">{book.author}</p>}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ))}
                </>
              )}
            </div>
          </div>
        )}
      </div>
      <BookDialog book={openBook} catLabel={openBook ? catLabel(openBook.category) : ""} onClose={() => setOpenId(null)} returnFocusTo={openedFrom} />
    </DevotionLayout>
  );
}
