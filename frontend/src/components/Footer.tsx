import WaveDivider from '@/components/WaveDivider';
import { BrandMark } from "@/components/BrandMark";
import { Link, useLocation } from 'react-router-dom';
import { Facebook, Instagram, Youtube } from 'lucide-react';
import { FEATURES } from '@/data/featureCatalog';
import { useFeatureFlags } from '@/lib/featureFlags';

const exploreLinks = [
  { label: 'Daily Horoscope', path: '/horoscopes' },
  { label: FEATURES.compatibility.name, path: FEATURES.compatibility.path },
  { label: FEATURES.birthChart.name, path: FEATURES.birthChart.path },
];

const resourceLinks = [
  { label: 'Become an Astrologer', path: '/become-astrologer' },
  { label: 'Blog', path: '/blog' },
  { label: 'About Us', path: '/about' },
  { label: 'Contact', path: '/contact' },
  { label: 'FAQ', path: '/faq' },
];

/** X (formerly Twitter) mark: lucide has no X glyph, so it is drawn inline and sized/coloured like the other icons. */
const XIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

// Official Bhagya profiles. Order is the display order.
const socialLinks = [
  { Icon: Instagram, href: 'https://www.instagram.com/mybhagyaa?cnvx=MTVvdHN5dHFvaTAycQ==', label: 'Bhagya on Instagram' },
  { Icon: XIcon, href: 'https://x.com/Mybhagyaa', label: 'Bhagya on X (Twitter)' },
  { Icon: Youtube, href: 'https://www.youtube.com/@MyBhagya', label: 'Bhagya on YouTube' },
  { Icon: Facebook, href: 'https://www.facebook.com/profile.php?id=61597062023442', label: 'Bhagya on Facebook' },
];

/**
 * Shared footer, gerua on every route. Only the content width differs: the homepage
 * lines up with its 1400px container, other routes keep the wider original layout.
 */
const Footer = () => {
  const { isPathDisabled } = useFeatureFlags();
  const home = useLocation().pathname === '/';
  const year=new Date().getFullYear();

  const wrap = home ? 'max-w-[1400px] 2xl:max-w-none' : 'max-w-[1600px]';
  const pad = home ? 'px-6 2xl:px-[7vw]' : 'px-6 md:px-12 lg:px-[72px]';
  const rule = 'rgba(217, 163, 143, 0.32)'; // rose-gold separator
  const dim = '#EBCBBE'; // descriptions (8.6:1 on burgundy)
  const ring = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A38F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#54202E]';
  const linkCls = `w-fit rounded-sm text-[13.5px] font-medium leading-6 transition-colors duration-200 text-[#F5DCD0] hover:text-[#D9A38F] hover:underline hover:decoration-1 hover:underline-offset-4 ${ring}`;

  const colHead = 'mb-2.5 text-sm font-semibold uppercase leading-6 tracking-[0.08em]';

  return (
    <footer style={{ background: '#54202E', color: '#F5DCD0' }} className="relative w-full">
      <WaveDivider variant="footer" tone="burgundy" animated />
      <div className={`mx-auto w-full pb-4 pt-5 ${pad} ${wrap}`}>
        <div className="mb-5 grid items-start gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr] lg:gap-x-10">
          {/* Intro */}
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="max-w-md lg:max-w-xs text-base italic leading-snug md:text-lg">
              Discover your path, embrace your karma, and let ancient wisdom guide your journey.
            </p>
          </div>

          {/* Explore */}
          <nav aria-label="Explore">
            <p className={colHead} style={{ color: '#FFF4EC' }}>Explore</p>
            <div className="flex flex-col gap-1">
              {exploreLinks.filter((l) => !isPathDisabled(l.path)).map((link) => (
                <Link key={link.path} to={link.path} className={linkCls}>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>

          {/* Resources */}
          <nav aria-label="Resources">
            <p className={colHead} style={{ color: '#FFF4EC' }}>Resources</p>
            <div className="flex flex-col gap-1">
              {resourceLinks.map((link) => (
                <Link key={link.path} to={link.path} className={linkCls}>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
        </div>

        <div className="flex flex-col gap-3 pt-3 md:flex-row md:items-center md:justify-between" style={{ borderTop: `1px solid ${rule}` }}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
            <div className="flex items-center gap-3">
              <BrandMark alt="Bhagya Logo" size={32} />
              <p aria-hidden="true" className="uppercase leading-none"
                style={{
                  fontFamily: "'DM Sans', system-ui, sans-serif",
                  fontSize: 'clamp(18px, 2vw, 22px)',
                  letterSpacing: '0.12em',
                  color: '#FCEAE1',
                }}
              >
                BHAGYA
              </p>
            </div>
            <p className="text-[13px]" style={{ color: dim }}>
              {year} Bhagya. All rights reserved.
            </p>
          </div>

          <nav aria-label="Bhagya on social media">
            <ul className="flex items-center gap-3">
              {socialLinks.map(({ Icon, href, label }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    title={label}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors duration-200 border border-[#FCEAE1]/30 bg-[#FCEAE1]/10 text-[#FCEAE1] hover:border-[#B96F58] hover:text-[#B96F58] ${ring}`}
                  >
                    <Icon size={17} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
