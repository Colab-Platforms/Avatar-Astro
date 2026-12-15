import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Play, ChevronLeft, ChevronRight } from 'lucide-react';
import type { LiveTemple } from '@/data/liveStreams';

// ── Single temple card (same visual language as the rest of the Live pages) ──────
const TempleCard = ({ temple }: { temple: LiveTemple }) => (
  <Link
    to={`/avatar-live/darshan/${temple.slug}`}
    className="group flex flex-col h-full"
    style={{
      background: 'rgba(84, 32, 46,0.25)', borderRadius: 20,
      border: '1.5px solid rgba(84, 32, 46,0.13)',
      boxShadow: '0 4px 20px rgba(84, 32, 46,0.2)',
      overflow: 'hidden', textDecoration: 'none',
      transition: 'transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease',
    }}
    onMouseEnter={e => {
      const el = e.currentTarget as HTMLElement;
      el.style.transform = 'translateY(-5px)';
      el.style.boxShadow = '0 16px 48px rgba(120,60,20,0.13)';
      el.style.borderColor = 'rgba(84, 32, 46,0.38)';
    }}
    onMouseLeave={e => {
      const el = e.currentTarget as HTMLElement;
      el.style.transform = 'translateY(0)';
      el.style.boxShadow = '0 4px 20px rgba(120,60,20,0.07)';
      el.style.borderColor = 'rgba(84, 32, 46,0.13)';
    }}
  >
    {/* Thumbnail — 4:3 */}
    <div style={{ position: 'relative', width: '100%', paddingBottom: '75%', background: temple.gradient, overflow: 'hidden', borderRadius: '18px 18px 0 0', flexShrink: 0 }}>
      {temple.image && (
        <img
          src={`/images/temples/${temple.image}`}
          alt={temple.name}
          loading="lazy"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center', transition: 'transform 0.6s ease' }}
          className="group-hover:scale-[1.04]"
          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
      )}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, #FFF8F3 0%, transparent 55%)' }} />

      {/* Top tags: Live/Offline status + Category */}
      <div style={{
        position: 'absolute', top: 12, left: 12, right: 12,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        gap: 8, flexWrap: 'wrap', pointerEvents: 'none',
      }}>
        <div style={{
          background: temple.isLive ? '#C62828' : 'rgba(255, 248, 243, 0.94)',
          color: temple.isLive ? '#FFF8F3' : '#45232a',
          border: temple.isLive ? '1px solid rgba(255,255,255,0.22)' : '1px solid rgba(84, 32, 46,0.22)',
          boxShadow: '0 2px 8px rgba(69, 35, 42,0.14)',
          fontSize: 11, fontWeight: 700,
          padding: '4px 10px', borderRadius: 99, letterSpacing: '0.12em',
          display: 'inline-flex', alignItems: 'center', gap: 5,
        }}>
          <span style={{
            width: 6, height: 6, borderRadius: '50%',
            background: temple.isLive ? '#FFF8F3' : '#9C7B62',
          }} />
          {temple.isLive ? 'LIVE' : 'OFFLINE'}
        </div>

        <div style={{
          background: 'rgba(255, 248, 243, 0.94)',
          color: '#54202e',
          border: '1px solid rgba(84, 32, 46,0.22)',
          boxShadow: '0 2px 8px rgba(69, 35, 42,0.14)',
          fontSize: 10, padding: '4px 10px', borderRadius: 99,
          fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
          maxWidth: '100%',
        }}>
          {temple.category}
        </div>
      </div>
    </div>

    {/* Card body */}
    <div className="flex flex-col flex-1 p-4 sm:p-5">
      <h3
        className="font-display uppercase tracking-normal sm:tracking-wide leading-tight break-words"
        style={{
          fontSize: 'clamp(19px, 1.8vw + 10px, 24px)',
          fontWeight: 700,
          color: '#45232a',
          marginBottom: 6,
          overflowWrap: 'anywhere',
        }}
      >
        {temple.name}
      </h3>
      <p style={{ fontSize: 15, color: '#54202e', fontWeight: 600, marginBottom: 7 }}>{temple.deity}</p>
      <p style={{ fontSize: 15, color: '#6B4E3D', display: 'flex', alignItems: 'center', gap: 5, marginBottom: 14 }}>
        <MapPin style={{ width: 13, height: 13, color: '#54202e', flexShrink: 0 }} />
        <span>{temple.city}, {temple.state}</span>
      </p>

      <div style={{ marginTop: 'auto' }}>
        <div style={{ height: 1, background: 'rgba(84, 32, 46,0.08)', marginBottom: 14 }} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <p style={{ fontSize: 14, color: '#6B4E3D' }}>Darshan: <span style={{ color: '#45232a', fontWeight: 600 }}>{temple.darshanTimings.split('–')[0].trim()}</span></p>
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            background: temple.isLive ? 'linear-gradient(135deg, #54202e 0%, #54202e 100%)' : 'rgba(84, 32, 46,0.08)',
            color: temple.isLive ? '#FCEAE1' : '#54202e',
            fontSize: 13, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase',
            padding: '9px 16px', borderRadius: 10, flexShrink: 0,
            fontFamily: "'DM Sans', system-ui, sans-serif",
            border: temple.isLive ? 'none' : '1px solid rgba(84, 32, 46,0.25)',
          }}>
            <Play style={{ width: 12, height: 12 }} />
            {temple.isLive ? 'Watch Live' : 'Set Reminder'}
          </span>
        </div>
      </div>
    </div>
  </Link>
);

// ── Responsive "cards per view" from viewport width ──────────────────────────────
const cardsForWidth = (w: number): number => (w >= 1024 ? 3 : w >= 640 ? 2 : 1);

const GAP = 24;            // px gap between cards (matches the grid's gap-6)
const AUTOPLAY_MS = 4000;  // time each page is shown before auto-advancing

interface TempleCarouselProps {
  temples: LiveTemple[];
  /** When false, auto-play is suppressed (e.g. while the user is searching). */
  autoPlay?: boolean;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const TempleCarousel = ({ temples, autoPlay = true }: TempleCarouselProps) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [perView, setPerView] = useState(() =>
    typeof window !== 'undefined' ? cardsForWidth(window.innerWidth) : 3
  );
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);

  const pageCount = Math.max(1, Math.ceil(temples.length / perView));
  const reduceMotion = prefersReducedMotion();
  const canAutoPlay = autoPlay && !reduceMotion && !paused && pageCount > 1;

  // Keep perView in sync with the viewport.
  useLayoutEffect(() => {
    const onResize = () => setPerView(cardsForWidth(window.innerWidth));
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Scroll the track so that the first card of `targetPage` is flush left.
  const goToPage = useCallback((targetPage: number) => {
    const track = trackRef.current;
    if (!track) return;
    const clamped = ((targetPage % pageCount) + pageCount) % pageCount; // wrap both ways
    const firstCardIdx = clamped * perView;
    const card = track.children[firstCardIdx] as HTMLElement | undefined;
    if (!card) return;
    track.scrollTo({
      left: card.offsetLeft,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
    setPage(clamped);
  }, [pageCount, perView, reduceMotion]);

  // Reset to the first slide whenever the temple list (filter/search) changes.
  useEffect(() => {
    const track = trackRef.current;
    if (track) track.scrollTo({ left: 0, behavior: 'auto' });
    setPage(0);
  }, [temples]);

  // Derive the active page from the real scroll position (covers swipe + wheel).
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const children = Array.from(track.children) as HTMLElement[];
        if (!children.length) return;
        // Find the card whose left edge is closest to the scroll position.
        let closest = 0;
        let min = Infinity;
        children.forEach((c, i) => {
          const d = Math.abs(c.offsetLeft - track.scrollLeft);
          if (d < min) { min = d; closest = i; }
        });
        setPage(Math.min(pageCount - 1, Math.floor(closest / perView)));
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => { track.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [pageCount, perView]);

  // Auto-play.
  useEffect(() => {
    if (!canAutoPlay) return;
    const id = window.setInterval(() => goToPage(page + 1), AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [canAutoPlay, page, goToPage]);

  const cardWidth = `calc((100% - ${(perView - 1) * GAP}px) / ${perView})`;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
    >
      {/* Controls row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, marginBottom: 16 }}>
        <CarouselButton
          label="Previous temples"
          disabled={pageCount <= 1}
          onClick={() => goToPage(page - 1)}
        >
          <ChevronLeft style={{ width: 20, height: 20 }} />
        </CarouselButton>
        <CarouselButton
          label="Next temples"
          disabled={pageCount <= 1}
          onClick={() => goToPage(page + 1)}
        >
          <ChevronRight style={{ width: 20, height: 20 }} />
        </CarouselButton>
      </div>

      {/* Track */}
      <div
        ref={trackRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="Temple live streams"
        className="live-carousel-track"
        style={{
          position: 'relative',
          display: 'flex',
          gap: GAP,
          overflowX: 'auto',
          scrollSnapType: 'x mandatory',
          scrollbarWidth: 'none',
          paddingBottom: 4,
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {temples.map(temple => (
          <div
            key={temple.id}
            style={{ flex: `0 0 ${cardWidth}`, width: cardWidth, scrollSnapAlign: 'start' }}
          >
            <TempleCard temple={temple} />
          </div>
        ))}
      </div>

      {/* Dots */}
      {pageCount > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 22 }}>
          {Array.from({ length: pageCount }).map((_, i) => {
            const active = i === page;
            return (
              <button
                key={i}
                type="button"
                aria-label={`Go to slide ${i + 1} of ${pageCount}`}
                aria-current={active}
                onClick={() => goToPage(i)}
                style={{
                  height: 8,
                  width: active ? 26 : 8,
                  borderRadius: 99,
                  border: 'none',
                  cursor: 'pointer',
                  padding: 0,
                  background: active ? '#54202e' : 'rgba(84, 32, 46,0.25)',
                  transition: 'width 0.3s ease, background 0.3s ease',
                }}
              />
            );
          })}
        </div>
      )}

      {/* Hide the native scrollbar on WebKit without losing swipe/scroll. */}
      <style>{`.live-carousel-track::-webkit-scrollbar { display: none; }`}</style>
    </div>
  );
};

// ── Arrow button ─────────────────────────────────────────────────────────────────
const CarouselButton = ({
  children, onClick, disabled, label,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    style={{
      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
      width: 44, height: 44, borderRadius: 99,
      background: '#FFF8F3',
      color: '#54202e',
      border: '1.5px solid rgba(84, 32, 46,0.22)',
      boxShadow: '0 2px 10px rgba(84, 32, 46,0.12)',
      cursor: disabled ? 'not-allowed' : 'pointer',
      opacity: disabled ? 0.4 : 1,
      transition: 'transform 0.2s ease, background 0.2s ease, border-color 0.2s ease',
    }}
    onMouseEnter={e => {
      if (disabled) return;
      const el = e.currentTarget;
      el.style.background = 'rgba(84, 32, 46,0.08)';
      el.style.borderColor = 'rgba(84, 32, 46,0.45)';
      el.style.transform = 'scale(1.06)';
    }}
    onMouseLeave={e => {
      const el = e.currentTarget;
      el.style.background = '#FFF8F3';
      el.style.borderColor = 'rgba(84, 32, 46,0.22)';
      el.style.transform = 'scale(1)';
    }}
  >
    {children}
  </button>
);

export default TempleCarousel;
