// Where "Back" goes. Shared by every Back control, so they all behave the same way.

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
  '/faq':                   '/',
  '/muhurat-finder':        '/',
  '/lucky-vehicle-number':  '/',
  '/baby-name-jyotish':     '/',
  '/name-destiny-report':   '/',
  '/puja':                  '/',
  '/chadhawa':              '/',
  '/shop':                  '/',
  '/astrologers':           '/',
  '/ratna-jyotish':         '/',
  '/avatar-live':           '/',
  '/avatar-live/darshan':   '/avatar-live',
  '/avatar-live/family':    '/avatar-live',
};

// Nested/dynamic routes: the first matching prefix decides the logical parent.
const NESTED_PARENTS: [string, string][] = [
  ['/zodiac/', '/zodiac'],
  ['/blog/', '/blog'],
  ['/dashboard/readings/', '/dashboard/readings'],
  ['/dashboard/conversations/', '/dashboard/conversations'],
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
