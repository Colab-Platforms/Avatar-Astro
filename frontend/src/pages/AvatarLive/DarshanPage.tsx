import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Play, ArrowRight } from 'lucide-react';
import DevotionLayout from '@/components/DevotionLayout';
import PartnershipModal from '@/components/PartnershipModal';
import TempleCarousel from './TempleCarousel';
import { liveTemples as staticTemples, streamCategories, type StreamCategory, type LiveTemple } from '@/data/liveStreams';
import { useDarshanTemples } from '@/hooks/useDarshanTemples';
import { useDarshanLiveEvents } from '@/hooks/useDarshanLiveEvents';

// ── Page ───────────────────────────────────────────────────────────────────────
const DarshanPage = () => {
  const [partnerOpen, setPartnerOpen] = useState(false);
  const [query, setQuery]    = useState('');
  const [active, setActive]  = useState<StreamCategory | 'All'>('All');

  // Live status is pushed from the backend over SSE (see useDarshanLiveEvents)
  // straight into the TanStack Query cache that useDarshanTemples reads —
  // no polling involved.
  useDarshanLiveEvents();
  const { data: statuses } = useDarshanTemples();

  // Static content (name, description, timings, images...) stays local;
  // only `isLive` is overlaid from the backend, which is the sole source
  // of truth for YouTube live status.
  const liveTemples: LiveTemple[] = useMemo(() => {
    if (!statuses) return staticTemples;
    const statusBySlug = new Map(statuses.map(t => [t.slug, t.isLive]));
    return staticTemples.map(t =>
      statusBySlug.has(t.slug) ? { ...t, isLive: statusBySlug.get(t.slug)! } : t
    );
  }, [statuses]);

  const featured = liveTemples.find(t => t.isLive) ?? liveTemples[0];

  const filtered = liveTemples.filter(t => {
    const matchQ   = !query || t.name.toLowerCase().includes(query.toLowerCase()) || t.city.toLowerCase().includes(query.toLowerCase());
    const matchCat = active === 'All' || t.category === active;
    return matchQ && matchCat;
  });

  return (
    <DevotionLayout>
      <div className="relative z-10" style={{ paddingTop: 80 }}>

        {/* ── HERO ──────────────────────────────────────────────────────── */}
        <section className="text-center px-4 sm:px-8 lg:px-12 pt-8 pb-9 sm:pt-12 sm:pb-11">
          <div style={{ maxWidth: 820, margin: '0 auto' }}>
            <div className="flex items-center justify-center gap-2.5 sm:gap-3 mb-4 sm:mb-5">
              <div className="h-px w-8 sm:w-14" style={{ background: 'linear-gradient(to right, transparent, rgba(84, 32, 46,0.35))' }} />
              <p className="tracking-[0.22em] sm:tracking-[0.32em]" style={{ fontSize: 11, fontWeight: 700, color: '#54202e', textTransform: 'uppercase' }}>Live Streams</p>
              <div className="h-px w-8 sm:w-14" style={{ background: 'linear-gradient(to left, transparent, rgba(84, 32, 46,0.35))' }} />
            </div>

            <h1
              className="font-display font-bold tracking-wide sm:tracking-[0.08em] uppercase leading-[1.08] mb-4 sm:mb-5 break-words"
              style={{ fontSize: 'clamp(36px, 5.5vw, 68px)' }}
            >
              <span style={{ color: '#45232a' }}>Live </span>
              <span style={{ color: '#54202e' }}>Darshan</span>
            </h1>

            <p className="mb-7 sm:mb-9" style={{ fontSize: 'clamp(16px, 2.2vw, 20px)', color: 'rgba(69, 35, 42,0.68)', lineHeight: 1.65 }}>
              Experience divine blessings through live temple broadcasts, aartis, and sacred rituals.
            </p>

            {/* Search */}
            <div style={{ maxWidth: 520, margin: '0 auto', position: 'relative' }}>
              <Search style={{ position: 'absolute', left: 18, top: '50%', transform: 'translateY(-50%)', width: 20, height: 20, color: '#54202e', pointerEvents: 'none' }} />
              <input
                type="text"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search temples, cities, deities..."
                style={{
                  width: '100%', height: 52, paddingLeft: 50, paddingRight: 18,
                  fontSize: 16, color: '#45232a', background: '#FFFFFF',
                  border: '1.5px solid rgba(84, 32, 46,0.22)', borderRadius: 14,
                  boxShadow: '0 4px 20px rgba(84, 32, 46,0.08)', outline: 'none',
                }}
                onFocus={e => { (e.target as HTMLInputElement).style.borderColor = 'rgba(84, 32, 46,0.55)'; }}
                onBlur={e => { (e.target as HTMLInputElement).style.borderColor = 'rgba(84, 32, 46,0.22)'; }}
              />
            </div>
          </div>
        </section>

        {/* ── FILTER PILLS ──────────────────────────────────────────────── */}
        <div className="sticky top-[68px] z-40 py-3 sm:py-4 px-4 sm:px-8 lg:px-12 border-b border-[#E8DED0]"
          style={{ background: 'rgba(248,242,232,0.92)', backdropFilter: 'blur(12px)' }}>
          <div style={{ maxWidth: 1280, margin: '0 auto', display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 2 }}>
            {(['All', ...streamCategories] as const).map(cat => (
              <button
                key={cat}
                onClick={() => setActive(cat as StreamCategory | 'All')}
                style={{
                  flexShrink: 0,
                  padding: '8px 16px', borderRadius: 99, fontSize: 12, fontWeight: 600,
                  fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '0.04em', cursor: 'pointer',
                  border: active === cat ? '1.5px solid #54202e' : '1.5px solid rgba(84, 32, 46,0.25)',
                  background: active === cat ? 'rgba(84, 32, 46,0.08)' : 'transparent',
                  color: active === cat ? '#54202e' : '#7A5C42',
                  transition: 'all 0.2s',
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* ── FEATURED LIVE ─────────────────────────────────────────────── */}
        <section className="px-4 sm:px-8 lg:px-12 pt-7 pb-9 sm:pt-10 sm:pb-12">
          <div style={{ maxWidth: 1280, margin: '0 auto' }}>
            <p style={{ fontSize: 14, fontWeight: 700, letterSpacing: '0.28em', color: '#54202e', textTransform: 'uppercase', marginBottom: 16 }}>
              🔴 Featured Live
            </p>

            <Link to={`/avatar-live/darshan/${featured.slug}`} style={{ textDecoration: 'none', display: 'block' }}>
              <div
                className="relative overflow-hidden rounded-3xl min-h-[270px] sm:min-h-[340px] lg:min-h-[360px] flex flex-col justify-end"
                style={{
                  background: featured.gradient,
                  boxShadow: '0 16px 56px rgba(84, 32, 46,0.2)',
                  cursor: 'pointer',
                  transition: 'transform 0.3s ease',
                }}
                onMouseEnter={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1.005)'; }}
                onMouseLeave={e => { (e.currentTarget as HTMLElement).style.transform = 'scale(1)'; }}
              >
                {featured.image && (
                  <img src={`/images/temples/${featured.image}`} alt={featured.name}
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center' }}
                    onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                )}
                <div
                  className="absolute inset-0 sm:hidden"
                  style={{ background: 'linear-gradient(to top, rgba(255, 248, 243,0.96) 0%, rgba(255, 248, 243,0.82) 55%, rgba(255, 248, 243,0.22) 100%)' }}
                />
                <div
                  className="hidden sm:block absolute inset-0"
                  style={{ background: 'linear-gradient(to right, #FFF8F3 0%, rgba(255, 248, 243,0.72) 45%, rgba(84, 32, 46,0.08) 75%, transparent 100%)' }}
                />

                {/* Content overlay */}
                <div className="relative z-10 p-6 sm:p-10 lg:p-12 flex flex-col justify-end">
                  <div style={{
                    background: featured.isLive ? '#C62828' : '#FFF8F3',
                    color: featured.isLive ? '#FFF8F3' : '#45232a',
                    border: featured.isLive ? '1px solid rgba(255,255,255,0.22)' : '1px solid rgba(84, 32, 46,0.22)',
                    fontSize: 12, fontWeight: 700, padding: '5px 12px', borderRadius: 99, letterSpacing: '0.15em',
                    display: 'inline-flex', alignItems: 'center', gap: 6, width: 'fit-content', marginBottom: 14,
                  }}>
                    <span style={{ width: 7, height: 7, background: featured.isLive ? '#FFF8F3' : '#9C7B62', borderRadius: '50%' }} />
                    {featured.isLive ? 'LIVE NOW' : 'FEATURED'}
                  </div>
                  <h2
                    className="font-display uppercase tracking-normal sm:tracking-wide leading-[1.1] break-words"
                    style={{
                      fontSize: 'clamp(24px, 4.2vw, 44px)',
                      fontWeight: 800,
                      color: '#45232a',
                      marginBottom: 8,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {featured.name}
                  </h2>
                  <p className="mb-4 sm:mb-5 flex items-center gap-2" style={{ fontSize: 'clamp(15px, 2vw, 18px)', color: 'rgba(69, 35, 42,1)' }}>
                    <MapPin style={{ width: 16, height: 16, flexShrink: 0 }} />
                    <span>{featured.city}, {featured.state}</span>
                  </p>
                  <div style={{
                    display: 'inline-flex', alignItems: 'center', gap: 8,
                    background: '#FCEAE1',
                    border: '1px solid rgba(84, 32, 46,0.18)',
                    color: '#45232a', fontSize: 14, fontWeight: 700,
                    letterSpacing: '0.08em', padding: '12px 24px', borderRadius: 12,
                    fontFamily: "'DM Sans', system-ui, sans-serif", width: 'fit-content',
                  }}>
                    <Play style={{ width: 16, height: 16 }} /> Watch Now
                  </div>
                </div>
              </div>
            </Link>
          </div>
        </section>

        {/* ── TEMPLE GRID ───────────────────────────────────────────────── */}
        <section className="px-4 sm:px-8 lg:px-12 pb-12 sm:pb-16">
          <div style={{ maxWidth: 1280, margin: '0 auto' }}>
            <div className="flex flex-wrap items-baseline sm:items-center justify-between gap-2 mb-6">
              <h2 className="font-display font-bold tracking-wide uppercase" style={{ fontSize: 'clamp(24px, 4vw, 33px)', color: '#45232a' }}>
                All Temples
                <span className="ml-2.5 sm:ml-3" style={{ fontSize: 16, color: '#6B4E3D', fontWeight: 400, fontFamily: "'DM Sans', system-ui, sans-serif", textTransform: 'none', letterSpacing: 0 }}>
                  {filtered.length} streams
                </span>
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ width: 8, height: 8, background: '#C62828', borderRadius: '50%' }} />
                <span style={{ fontSize: 13, color: '#7A5C42', fontWeight: 600 }}>{liveTemples.filter(t => t.isLive).length} live now</span>
              </div>
            </div>

            {filtered.length > 0 ? (
              <TempleCarousel temples={filtered} autoPlay={query.trim() === ''} />
            ) : (
              <div style={{ textAlign: 'center', paddingTop: 64, paddingBottom: 64 }}>
                <p style={{ fontSize: 22, color: '#9C7B62', fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '0.1em' }}>No temples found</p>
                <p style={{ fontSize: 14, color: '#B09070', marginTop: 8 }}>Try a different search</p>
              </div>
            )}
          </div>
        </section>

        {/* ── CTA ───────────────────────────────────────────────────────── */}
        <section className="px-4 sm:px-8 lg:px-12 pb-12 sm:pb-16">
          <div style={{ maxWidth: 1280, margin: '0 auto' }}>
            <div
              className="px-5 py-8 sm:px-10 sm:py-9 flex flex-col items-center text-center gap-4"
              style={{
                background: 'rgba(84, 32, 46,0.25)', borderRadius: 20,
                border: '1.5px solid rgba(84, 32, 46,0.15)',
                boxShadow: '0 4px 24px rgba(84, 32, 46,0.2)',
              }}
            >
              <div style={{ fontSize: 32 }}>🛕</div>
              <h3 className="font-display uppercase tracking-wide" style={{ fontSize: 'clamp(22px, 3.5vw, 30px)', color: '#45232a', fontWeight: 700 }}>Is Your Temple Not Listed?</h3>
              <p style={{ fontSize: 'clamp(15px, 2vw, 17px)', color: 'rgba(69, 35, 42,0.68)', maxWidth: 460 }}>
                We partner with temples across India to bring darshan to devotees worldwide. Contact us to add your temple.
              </p>
              <button type="button" onClick={() => setPartnerOpen(true)} style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                background: '#FCEAE1',
                color: '#45232a', fontSize: 13, fontWeight: 700,
                letterSpacing: '0.1em', textTransform: 'uppercase',
                padding: '14px 28px', borderRadius: 12,
                fontFamily: "'DM Sans', system-ui, sans-serif", cursor: 'pointer', border: 'none',
              }}>
                <ArrowRight style={{ width: 15, height: 15 }} /> Partner With Us
              </button>
            </div>
          </div>
        </section>
      </div>
      <PartnershipModal open={partnerOpen} onOpenChange={setPartnerOpen} />
    </DevotionLayout>
  );
};

export default DarshanPage;
