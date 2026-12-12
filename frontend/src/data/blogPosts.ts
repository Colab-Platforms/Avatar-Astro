export interface BlogPost {
  id: number;
  title: string;
  excerpt: string;
  category: string;
  date: string;
  /** Picture shown on the card (a file in public/images/blog). */
  image: string;
  /** Symbol shown only if the picture cannot load. */
  symbol: string;
  readTime: string;
}

/**
 * Blog cards. Every card is Vedic (sidereal) astrology. Revised on 2026-12-10: the earlier Western-style cards (Mercury
 * Retrograde Survival Guide 2024, Venus in Capricorn, Full Moon Rituals for Each Zodiac Sign, Saturn Return, the 12 Houses) were
 * rewritten as their Vedic counterparts on the same topic and picture, rather than deleted; revised cards carry the revision date.
 */
export const blogPosts: BlogPost[] = [
  {
    id: 1,
    title: 'Understanding Your Janma Rashi: The Moon Sign in Vedic Astrology',
    excerpt: "While your Surya Rashi (the Sun's sidereal sign) represents your core identity, your Janma Rashi (the Moon's sidereal sign) reveals your emotional landscape and innermost needs...",
    category: 'Vedic Basics',
    date: '2024-01-15',
    image: '/images/blog/moon-signs.jpg',
    symbol: '🌙',
    readTime: '5 min read',
  },
  {
    id: 2,
    title: 'Budha Vakri (Mercury Retrograde): A Calm Vedic Guide',
    excerpt: 'In Vedic astrology a vakri (retrograde) graha turns its results inward, for review. Here is what Budha vakri traditionally means and a calm way to plan around it...',
    category: 'Grahas & Gochar',
    date: '2026-12-10',
    image: '/images/blog/mercury-retrograde.jpg',
    symbol: '☿',
    readTime: '7 min read',
  },
  {
    id: 3,
    title: 'The 12 Bhavas: The Houses of Your Kundali',
    excerpt: 'Each bhava of your Kundali, counted whole-sign from the Lagna, stands for an area of life. Here is what the twelve bhavas traditionally show...',
    category: 'Vedic Basics',
    date: '2026-12-10',
    image: '/images/blog/twelve-houses.jpg',
    symbol: '🏠',
    readTime: '10 min read',
  },
  {
    id: 4,
    title: 'Shukra in Makara Rashi: Love Gets Serious',
    excerpt: 'When Shukra (Venus) transits the sidereal Makara Rashi, a sign of its friend Shani, relationships traditionally take on a more committed and practical tone...',
    category: 'Grahas & Gochar',
    date: '2026-12-10',
    image: '/images/blog/venus-capricorn.jpg',
    symbol: '♀',
    readTime: '4 min read',
  },
  {
    id: 5,
    title: 'Purnima Practices for Each Rashi',
    excerpt: 'Purnima, the full-Moon tithi, is traditionally kept with prayer, fasting and charity. Simple Purnima practices suggested for each Janma Rashi...',
    category: 'Rituals & Practices',
    date: '2026-12-10',
    image: '/images/blog/full-moon-rituals.jpg',
    symbol: '🌕',
    readTime: '8 min read',
  },
  {
    id: 6,
    title: "Shani Sade Sati: Saturn's Long Cycle Over Your Rashi",
    excerpt: 'Shani takes about 29 and a half years to travel the zodiac. Vedic astrology watches its seven-and-a-half-year Sade Sati around your Janma Rashi, a time traditionally linked with effort and maturity...',
    category: 'Grahas & Gochar',
    date: '2026-12-10',
    image: '/images/blog/saturn-return.jpg',
    symbol: '♄',
    readTime: '6 min read',
  },
];
