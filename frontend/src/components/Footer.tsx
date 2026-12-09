import { useState } from 'react';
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
const Footer = () => {
  const { isPathDisabled } = useFeatureFlags();
  const [email, setEmail] = useState('');
  const home = useLocation().pathname === '/';

  const [newsletter, setNewsletter] = useState<{ state: 'idle' | 'sending' | 'done' | 'error'; message?: string }>({ state: 'idle' });
  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletter.state === 'sending') return;
    setNewsletter({ state: 'sending' });
    const result = await subscribeNewsletter(email.trim());
    if (result.ok) {
      setEmail('');
      setNewsletter({ state: 'done', message: 'Thanks, we have received your subscription request.' });
    } else {
      // Keep the typed address so the visitor can retry.
      setNewsletter({ state: 'error', message: result.message || 'Something went wrong. Please try again.' });
    }
  };

  const wrap = home ? 'max-w-[1400px]' : 'max-w-[1600px]';
  const pad = home ? 'px-6' : 'px-6 md:px-12 lg:px-[72px]';
  const rule = 'rgba(245, 233, 214, 0.22)'; // translucent cream
  const dim = 'rgba(245, 233, 214, 0.85)'; // cream at 85% (5.8:1 on gerua)
  const ring = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E58A45] focus-visible:ring-offset-2 focus-visible:ring-offset-[#592209]';
  const linkCls = `w-fit rounded-sm text-sm font-medium leading-6 transition-colors duration-200 hover:text-[#E58A45] hover:underline hover:decoration-1 hover:underline-offset-4 ${ring}`;

  const colHead = 'mb-4 text-base font-semibold uppercase leading-7 tracking-[0.08em]';

  return (
    <footer style={{ background: '#592209', color: '#F5E9D6' }} className="w-full">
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
            <p className={colHead} style={{ color: '#F5E9D6' }}>Explore</p>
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
            <p className={colHead} style={{ color: '#F5E9D6' }}>Resources</p>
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
            <p className="mb-4 text-base font-semibold leading-7" style={{ color: '#F5E9D6' }}>
              Subscribe to our newsletter
            </p>
            <form onSubmit={handleNewsletter} aria-busy={newsletter.state === 'sending'} className="flex w-full max-w-[22rem] items-center gap-2.5">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                aria-label="Email address"
                required
                className={`h-10 min-w-0 flex-1 rounded-full border border-[#F5E9D6] bg-[#F5E9D6] px-[18px] text-base text-[#301607] outline-none placeholder:text-[#6B4A30] ${ring}`}
              />
              <button
                type="submit"
                disabled={newsletter.state === 'sending'}
                aria-label={newsletter.state === 'sending' ? 'Subscribing' : 'Subscribe'}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-200 bg-[#E58A45] text-[#301607] hover:bg-[#F5E9D6] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:bg-[#E58A45] ${ring}`}
              >
                {newsletter.state === 'sending' ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <ArrowRight size={18} />}
              </button>
            </form>
            {newsletter.message && (
              <p role={newsletter.state === 'error' ? 'alert' : 'status'} className="mt-2 max-w-sm text-sm" style={{ color: newsletter.state === 'error' ? '#FFD2B8' : dim }}>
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
                  color: '#F5E9D6',
                }}
              >
                BHAGYA
              </p>
            </div>
            <p className="text-sm" style={{ color: dim }}>
              2024 Bhagya. All rights reserved.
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
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200 border border-[#F5E9D6]/30 bg-[#F5E9D6]/10 text-[#F5E9D6] hover:border-[#E58A45] hover:text-[#E58A45] ${ring}`}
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
