import { useState } from 'react';
import WaveDivider from '@/components/WaveDivider';
import { BrandMark } from "@/components/BrandMark";
import { Link, useLocation } from 'react-router-dom';
import { Facebook, Instagram, Youtube, ArrowRight, Loader2 } from 'lucide-react';
import { FEATURES } from '@/data/featureCatalog';
import { subscribeNewsletter } from '@/lib/inquiry';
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
// Same rule the server applies, so an obviously wrong address is caught before sending.
const NEWSLETTER_EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;

const Footer = () => {
  const { isPathDisabled } = useFeatureFlags();
  const [email, setEmail] = useState('');
  const home = useLocation().pathname === '/';
  const year=new Date().getFullYear();
  const [newsletter, setNewsletter] = useState<{ state: 'idle' | 'sending' | 'done' | 'error'; message?: string }>({ state: 'idle' });
  // Addresses accepted during this visit, so the same address isn't sent twice (the server keeps no subscriber list).
  const [subscribed, setSubscribed] = useState<string[]>([]);
  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletter.state === 'sending') return;
    const address = email.trim().toLowerCase();
    if (!NEWSLETTER_EMAIL_RE.test(address)) {
      setNewsletter({ state: 'error', message: 'Please enter a valid email address.' });
      return;
    }
    if (subscribed.includes(address)) {
      setNewsletter({ state: 'done', message: "You're already subscribed with this email." });
      return;
    }
    setNewsletter({ state: 'sending', message: 'Subscribing...' });
    const result = await subscribeNewsletter(address);
    if (result.ok) {
      setEmail('');
      setSubscribed((list) => [...list, address]);
      setNewsletter({ state: 'done', message: 'Thank you for subscribing!' });
    } else {
      // Keep the typed address so the visitor can retry.
      setNewsletter({ state: 'error', message: result.message || 'Something went wrong. Please try again.' });
    }
  };

  const wrap = home ? 'max-w-[1400px]' : 'max-w-[1600px]';
  const pad = home ? 'px-6' : 'px-6 md:px-12 lg:px-[72px]';
  const rule = 'rgba(217, 163, 143, 0.32)'; // rose-gold separator
  const dim = '#EBCBBE'; // descriptions (8.6:1 on burgundy)
  const ring = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9A38F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#54202E]';
  const linkCls = `w-fit rounded-sm text-sm font-medium leading-6 transition-colors duration-200 text-[#F5DCD0] hover:text-[#D9A38F] hover:underline hover:decoration-1 hover:underline-offset-4 ${ring}`;

  const colHead = 'mb-4 text-base font-semibold uppercase leading-7 tracking-[0.08em]';

  return (
    <footer style={{ background: '#54202E', color: '#F5DCD0' }} className="relative w-full">
      <WaveDivider variant="footer" tone="burgundy" animated />
      <div className={`mx-auto w-full pb-6 pt-10 ${pad} ${wrap}`}>
        <div className="mb-8 grid items-start gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr_1.35fr] lg:gap-x-12">
          {/* Intro */}
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="max-w-md lg:max-w-xs text-xl italic leading-snug md:text-[22px]">
              Discover your path, embrace your karma, and let ancient wisdom guide your journey.
            </p>
          </div>

          {/* Explore */}
          <nav aria-label="Explore">
            <p className={colHead} style={{ color: '#FFF4EC' }}>Explore</p>
            <div className="flex flex-col gap-3">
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
            <div className="flex flex-col gap-3">
              {resourceLinks.map((link) => (
                <Link key={link.path} to={link.path} className={linkCls}>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>

          {/* Social + newsletter */}
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="mb-4 text-base font-semibold leading-7" style={{ color: '#FFF4EC' }}>
              Subscribe to our newsletter
            </p>
            <form onSubmit={handleNewsletter} noValidate aria-busy={newsletter.state === 'sending'} className="flex w-full max-w-[22rem] items-center gap-2.5">
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (newsletter.state === 'error') setNewsletter({ state: 'idle' });
                }}
                placeholder="Enter your email"
                aria-label="Email address"
                autoComplete="email"
                maxLength={254}
                aria-invalid={newsletter.state === 'error'}
                aria-describedby={newsletter.message ? 'newsletter-msg' : undefined}
                required
                className={`h-10 min-w-0 flex-1 rounded-full border border-[#FCEAE1] bg-[#FCEAE1] px-[18px] text-base text-[#45232a] outline-none placeholder:text-[#805B58] ${ring}`}
              />
              <button
                type="submit"
                disabled={newsletter.state === 'sending'}
                aria-label={newsletter.state === 'sending' ? 'Subscribing' : 'Subscribe'}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-200 bg-[#B96F58] text-[#FFF4EC] hover:bg-[#D9A38F] hover:text-[#54202E] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:bg-[#B96F58] ${ring}`}
              >
                {newsletter.state === 'sending' ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <ArrowRight size={18} />}
              </button>
            </form>
            {newsletter.message && (
              <p id="newsletter-msg" role={newsletter.state === 'error' ? 'alert' : 'status'} className="mt-2 max-w-sm text-sm" style={{ color: newsletter.state === 'error' ? '#FFD2B8' : dim }}>
                {newsletter.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4 pt-5 md:flex-row md:items-center md:justify-between" style={{ borderTop: `1px solid ${rule}` }}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
            <div className="flex items-center gap-3">
              <BrandMark alt="Bhagya Logo" size={40} />
              <p aria-hidden="true" className="uppercase leading-none"
                style={{
                  fontFamily: "'DM Sans', system-ui, sans-serif",
                  fontSize: 'clamp(22px, 3vw, 28px)',
                  letterSpacing: '0.12em',
                  color: '#FCEAE1',
                }}
              >
                BHAGYA
              </p>
            </div>
            <p className="text-sm" style={{ color: dim }}>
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
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200 border border-[#FCEAE1]/30 bg-[#FCEAE1]/10 text-[#FCEAE1] hover:border-[#B96F58] hover:text-[#B96F58] ${ring}`}
                  >
                    <Icon size={20} aria-hidden="true" />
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
