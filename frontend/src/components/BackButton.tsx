import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';
import { useNavigation } from '../context/NavigationContext';

// Defines the logical parent for each route. Used as fallback when there
// is no browser history (e.g. user navigated directly to a deep URL).
const PARENT_ROUTES: Record<string, string> = {
  '/horoscopes':            '/',
  '/zodiac':                '/',
  '/compatibility':         '/',
  '/birth-chart':           '/',
  '/palm-reading':          '/',
  '/tarot':                 '/',
  '/blog':                  '/',
  '/about':                 '/',
  '/contact':               '/',
  '/inner-voice':           '/',
  '/inner-voice/chat':      '/inner-voice',
  '/inner-voice/dashboard': '/inner-voice',
  '/inner-voice/future-path': '/inner-voice',
  '/inner-voice/wisdom':    '/inner-voice',
  '/name-destiny-report':   '/',
  '/puja':                  '/',
  '/chadhawa':              '/',
  '/shop':                  '/',
  '/astrologers':           '/',
  '/ratna-jyotish':         '/',
  '/avatar-live':           '/',
  '/avatar-live/darshan':   '/avatar-live',
  '/avatar-live/family':    '/avatar-live',
  '/muhurat-finder':        '/',
  '/lucky-vehicle-number':  '/',
  '/baby-name-jyotish':     '/',
  '/gemstone-calculator':   '/',
  '/solar-system':          '/',
  '/faq':                   '/',
  '/devotion':              '/',
  '/books-and-mantras':     '/',
  '/devotion/books':        '/devotion',
  '/devotion/mantras-chants': '/devotion',
  '/inner-voice/journal':   '/inner-voice',
  '/ratna-jyotish/result':  '/ratna-jyotish',
};

// Nested/dynamic routes: the first matching prefix decides the logical parent.
const NESTED_PARENTS: [string, string][] = [
  ['/zodiac/', '/zodiac'],
  ['/blog/', '/blog'],
  ['/devotion/', '/devotion'],
  ['/inner-voice/', '/inner-voice'],
  ['/avatar-live/darshan/', '/avatar-live/darshan'],
  ['/ratna-jyotish/', '/ratna-jyotish'],
  ['/puja/', '/puja'],
  ['/chadhawa/', '/chadhawa'],
  ['/shop/', '/shop'],
  ['/astrologers/', '/astrologers'],
];

export const getFallback = (pathname: string): string => {
  if (PARENT_ROUTES[pathname]) return PARENT_ROUTES[pathname];
  const nested = NESTED_PARENTS.find(([prefix]) => pathname.startsWith(prefix));
  return nested ? nested[1] : '/';
};

/**
 * True when browser history holds an earlier entry that belongs to this app.
 * React Router stores the entry's position in `history.state.idx` (0 = the first entry of this
 * session of the app, e.g. a deep link or a refresh), which survives refreshes unlike the router's
 * in-memory key. Outside a browser history (tests, MemoryRouter) fall back to the location key.
 */
export const hasPreviousAppEntry = (locationKey: string): boolean => {
  const idx = (typeof window !== 'undefined' ? (window.history.state as { idx?: number } | null)?.idx : undefined);
  if (typeof idx === 'number') return idx > 0;
  return locationKey !== 'default';
};

const BackButton = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { onBackOverride } = useNavigation();

  // Never render on the home page, or on pages that already have their own
  // equivalent back navigation built into the layout (e.g. AI Guru's sidebar
  // "← Inner Voice" link) — otherwise the two overlap.
  if (location.pathname === '/' || location.pathname === '/inner-voice/chat') return null;

  const handleBack = () => {
    if (onBackOverride) {
      onBackOverride();
      return;
    }
    if (hasPreviousAppEntry(location.key)) {
      navigate(-1);
    } else {
      // Deep link, refresh or arrival from another site: nothing of ours to go back to, so
      // go to the logical parent. `replace` keeps the dead-end entry from being kept behind us.
      navigate(getFallback(location.pathname), { replace: true });
    }
  };

  return (
    // Placed under the navbar at the top of the page (Layout's root is position:relative) and scrolls away with
    // the page heading, instead of floating over headings, dividers and fields while the page scrolls.
    // pointer-events-none on the wrapper so it never blocks clicks outside the button.
    <div className="absolute top-[82px] left-4 md:left-6 z-40 pointer-events-none">
      <AnimatePresence mode="wait">
        <motion.button
          key={location.pathname}
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.28, ease: [0.25, 0.46, 0.45, 0.94] }}
          onClick={handleBack}
          aria-label="Go back to previous page"
          className={[
            'pointer-events-auto',
            'group flex items-center gap-1.5',
            'px-3.5 py-2.5 rounded-xl',
            // glass surface
            'bg-[#FFF8F3] shadow-sm',
            // border — dim terracotta that brightens on hover
            'border border-[rgba(84,32,46,0.28)]',
            'hover:border-[#B96F58]',
            // text — dim terracotta → full terracotta
            'text-[#54202e]',
            'hover:text-[#722E40]',
            // glow on hover
            'hover:bg-[#F5DCD0]',
            'hover:shadow-[0_0_18px_rgba(84,32,46,0.10)]',
            // transitions
            'transition-all duration-300 ease-out',
            // accessibility
            'cursor-pointer select-none',
            'focus:outline-none',
            'focus-visible:ring-2 focus-visible:ring-[#B96F58]',
            'focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            // minimum touch target
            'min-h-[44px] min-w-[44px]',
          ].join(' ')}
        >
          {/* Arrow slides left on hover */}
          <ChevronLeft
            size={15}
            aria-hidden="true"
            className="flex-shrink-0 transition-transform duration-300 ease-out group-hover:-translate-x-0.5"
          />
          {/* Label */}
          <span
            className="text-[10px] tracking-[3px] uppercase leading-none"
            style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}
          >
            Back
          </span>
        </motion.button>
      </AnimatePresence>
    </div>
  );
};

export default BackButton;
