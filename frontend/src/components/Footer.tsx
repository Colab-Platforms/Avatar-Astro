import WaveDivider from '@/components/WaveDivider';
import { BrandMark } from "@/components/BrandMark";
import { Link } from 'react-router-dom';
import { Facebook, Instagram, Youtube } from 'lucide-react';
import { FEATURES, LUCKY_VEHICLE_FEATURE } from '@/data/featureCatalog';
import { useFeatureFlags } from '@/lib/featureFlags';

const exploreLinks = [
  { label: 'Daily Horoscope', path: '/horoscopes' },
  { label: FEATURES.compatibility.name, path: FEATURES.compatibility.path },
  { label: FEATURES.birthChart.name, path: FEATURES.birthChart.path },
  { label: LUCKY_VEHICLE_FEATURE.name, path: LUCKY_VEHICLE_FEATURE.path },
  { label: FEATURES.tarot.name, path: FEATURES.tarot.path },
  { label: FEATURES.ratna.name, path: FEATURES.ratna.path },
  { label: FEATURES.numerology.name, path: FEATURES.numerology.path },
];

const resourceLinks = [
  { label: 'Become an Astrologer', path: '/become-astrologer' },
  { label: 'Blog', path: '/blog' },
  { label: 'About Us', path: '/about' },
  { label: 'Contact', path: '/contact' },
  { label: 'FAQ', path: '/faq' },
];

// Legal pages. The pages themselves are still to be added; until then these paths show the site's not-found page.
const legalLinks = [
  { label: 'Privacy Policy', path: '/privacy-policy' },
  { label: 'Terms & Conditions', path: '/terms-and-conditions' },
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
  const year=new Date().getFullYear();

  const wrap = 'max-w-[1120px]';
  const pad = 'px-6 md:px-10';
  const rule = 'rgba(217, 163, 143, 0.32)'; // rose-gold separator
  const dim = '#EBCBBE'; // descriptions (8.6:1 on burgundy)
  const ring = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A38F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#54202E]';
  const linkCls = `w-fit rounded-sm max-md:inline-flex max-md:min-h-9 max-md:min-w-9 max-md:items-center text-[13.5px] font-medium leading-[1.35rem] transition-colors duration-200 text-[#F5DCD0] hover:text-[#D9A38F] hover:underline hover:decoration-1 hover:underline-offset-4 ${ring}`;

  const colHead = 'mb-2 text-sm font-semibold uppercase leading-5 tracking-[0.1em]';

  const Star = () => (
    <svg viewBox="0 0 24 24" className="h-3 w-3 shrink-0" fill="#D9A38F" aria-hidden="true"><path d="M12 1l2.4 8.6L23 12l-8.6 2.4L12 23l-2.4-8.6L1 12l8.6-2.4z" /></svg>
  );
  const Heading = ({ children }: { children: string }) => (
    <div className="mb-2">
      <p className={colHead} style={{ color: '#FFF4EC', marginBottom: 6 }}>{children}</p>
      <span aria-hidden="true" className="block h-px w-10" style={{ background: 'linear-gradient(to right, #D9A38F, transparent)' }} />
    </div>
  );

  return (
    <footer style={{ background: '#54202E', color: '#F5DCD0' }} className="relative w-full">
      <WaveDivider variant="footer" tone="burgundy" animated />
      <div className={`mx-auto w-full pb-2 pt-3 ${pad} ${wrap}`}>
        <div className="grid items-start gap-x-10 gap-y-5 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr] lg:gap-x-12">
          {/* Brand: the existing logo and wordmark, the tagline and the social links */}
          <div className="sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-3.5">
              <BrandMark alt="Bhagya Logo" size={52} />
              <p aria-hidden="true" className="uppercase leading-none"
                style={{ fontFamily: "'DM Sans', system-ui, sans-serif", fontSize: 'clamp(24px, 2.4vw, 30px)', letterSpacing: '0.12em', color: '#FCEAE1' }}
              >
                BHAGYA
              </p>
            </div>
            <p className="mt-4 max-w-sm text-base italic leading-relaxed md:text-[17px]">
              Discover your path, embrace your karma, and let ancient wisdom guide your journey.
            </p>
            <nav aria-label="Bhagya on social media" className="mt-5">
              <ul className="flex items-center gap-3">
                {socialLinks.map(({ Icon, href, label }) => (
                  <li key={label}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={label}
                      title={label}
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-200 border border-[#D9A38F]/45 bg-[#FCEAE1]/10 text-[#FCEAE1] hover:border-[#B96F58] hover:text-[#D9A38F] ${ring}`}
                    >
                      <Icon size={18} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* Explore */}
          <nav aria-label="Explore">
            <Heading>Explore</Heading>
            <div className="flex flex-col gap-0">
              {exploreLinks.filter((l) => !isPathDisabled(l.path)).map((link) => (
                <Link key={link.path} to={link.path} className={linkCls}>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>

          {/* Resources */}
          <nav aria-label="Resources">
            <Heading>Resources</Heading>
            <div className="flex flex-col gap-0">
              {resourceLinks.map((link) => (
                <Link key={link.path} to={link.path} className={linkCls}>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
        </div>

        {/* Bottom strip */}
        <div className="mt-4 flex items-center gap-3" aria-hidden="true">
          <span className="h-px flex-1" style={{ background: `linear-gradient(to right, transparent, ${rule})` }} />
          <Star />
          <span className="h-px flex-1" style={{ background: `linear-gradient(to left, transparent, ${rule})` }} />
        </div>
        <div className="flex flex-col items-center gap-1.5 pt-2 text-[13px] sm:flex-row sm:justify-center sm:gap-5" style={{ color: dim }}>
          <p>© {year} Bhagya. All rights reserved.</p>
          <nav aria-label="Legal">
            <ul className="flex items-center gap-4">
              {legalLinks.map((l, i) => (
                <li key={l.path} className="flex items-center gap-4">
                  {i > 0 && <span aria-hidden="true" className="h-3 w-px" style={{ background: rule }} />}
                  <Link to={l.path} className={`rounded-sm max-md:inline-flex max-md:min-h-9 max-md:items-center transition-colors duration-200 hover:text-[#D9A38F] hover:underline hover:underline-offset-4 ${ring}`}>{l.label}</Link>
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
