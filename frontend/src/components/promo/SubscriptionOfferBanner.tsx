import { useId, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatPrice, resolveHeadline, safeCtaHref, type PromoGift, type PromoOffer } from "@/lib/promoOffers";

/**
 * The subscription promo banner. Everything shown is data: headline, gift list, gift count, price and button text.
 * The price is the plan's own price (from the subscription module), never a copy kept here. The same component is
 * used on the home page and in the admin live preview, which is why layout follows the banner's own width
 * (container queries) and not the browser window.
 */
const CSS = `
.spb{container-type:inline-size;container-name:spb;width:100%;font-family:'Playfair Display',Georgia,serif;color:#FFF2D4}
.spb *{box-sizing:border-box}
.spb-card{position:relative;overflow:hidden;border-radius:16px;isolation:isolate;
  background:radial-gradient(120% 90% at 8% 0%,#651B35 0%,rgba(101,27,53,0) 60%),radial-gradient(90% 80% at 100% 100%,#4a1128 0%,rgba(74,17,40,0) 65%),linear-gradient(135deg,#390E1D 0%,#2b0a16 55%,#24070F 100%);
  border:2px solid transparent;background-clip:padding-box;
  box-shadow:0 0 0 2px #B58A2A,0 0 0 4px rgba(36,7,15,.9),0 0 0 5px rgba(212,175,55,.55),0 22px 44px -26px rgba(36,7,15,.75);padding:clamp(18px,2.6cqi,32px)}
.spb-velvet{position:absolute;inset:0;z-index:-2;opacity:.5;pointer-events:none;background:repeating-linear-gradient(100deg,rgba(255,255,255,.035) 0 2px,rgba(0,0,0,0) 2px 9px),radial-gradient(60% 50% at 20% 10%,rgba(176,52,96,.35),rgba(176,52,96,0) 70%),radial-gradient(50% 60% at 85% 95%,rgba(120,24,60,.4),rgba(120,24,60,0) 70%)}
.spb-decor{display:none;position:absolute;z-index:0;pointer-events:none;user-select:none}
.spb-sun{display:none;position:absolute;z-index:-1;pointer-events:none;opacity:.9}
.spb-bgimg{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover}
.spb-veil{position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,rgba(36,7,15,.78),rgba(36,7,15,.25) 60%,rgba(36,7,15,.55))}
.spb-arc{position:absolute;z-index:-1;left:50%;top:0;width:min(62%,760px);transform:translateX(-30%);opacity:.9;pointer-events:none}
.spb-grid{display:grid;gap:clamp(18px,2.6cqi,36px);align-items:center;grid-template-columns:1fr}
.spb-left{display:flex;flex-direction:column;align-items:center;text-align:center;gap:clamp(8px,1.2cqi,14px)}
.spb-brand{display:flex;flex-direction:column;align-items:center;gap:2px;font-family:Cinzel,'Playfair Display',serif;font-weight:600;color:#F5D48A;font-size:clamp(1.4rem,3cqi,2rem);letter-spacing:.02em}
.spb-brand svg{width:1.5em;height:auto}
.spb-rule{display:flex;align-items:center;gap:8px;width:min(14rem,70%);color:#D4AF37}
.spb-rule::before,.spb-rule::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,transparent,#D4AF37)}
.spb-rule::after{transform:scaleX(-1)}
.spb-rule i{width:6px;height:6px;transform:rotate(45deg);background:#D4AF37}
.spb-gold{background:linear-gradient(180deg,#FFF2D4 0%,#F5D48A 38%,#D4AF37 72%,#B8892A 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.spb-h{margin:0;font-weight:600;line-height:1.1;font-size:clamp(1.65rem,4.6cqi,3.1rem);text-wrap:balance;filter:drop-shadow(0 2px 0 rgba(36,7,15,.55))}
.spb-price{position:relative;display:flex;flex-direction:column;align-items:center;padding:.2em 1.6em .35em;border:1.5px solid #D4AF37;border-radius:30px/46px;background:linear-gradient(180deg,rgba(101,27,53,.55),rgba(36,7,15,.75));box-shadow:inset 0 0 0 4px rgba(36,7,15,.7),inset 0 0 0 5px rgba(212,175,55,.4);min-width:min(100%,17rem)}
.spb-price::before,.spb-price::after{content:"\\2726";position:absolute;top:50%;transform:translateY(-50%);color:#D4AF37;font-size:.9rem;font-family:serif}
.spb-price::before{left:.85rem}.spb-price::after{right:.85rem}
.spb-amount{font-weight:700;line-height:1.02;font-size:clamp(2.6rem,8.4cqi,5rem);font-variant-numeric:lining-nums}
.spb-sub{font-size:clamp(.95rem,2cqi,1.3rem);color:#FFF2D4;margin-top:-.1em}
.spb-valid{font-family:'DM Sans',system-ui,sans-serif;font-size:.78rem;letter-spacing:.06em;color:#F5D48A;opacity:.9}
.spb-cta{display:inline-flex;align-items:center;justify-content:center;margin-top:clamp(2px,.8cqi,10px);padding:.7em 2.2em;border-radius:999px;border:1.5px solid #FFF2D4;cursor:pointer;
  font-family:'Playfair Display',Georgia,serif;font-weight:600;font-size:clamp(1.05rem,2.3cqi,1.5rem);color:#3a0e1c;text-decoration:none;
  background:linear-gradient(180deg,#F8DE92 0%,#E0B94A 48%,#C9A02E 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.65),0 8px 18px -8px rgba(0,0,0,.7);transition:filter .2s,transform .2s}
.spb-cta:hover{filter:brightness(1.06)}.spb-cta:active{transform:translateY(1px)}
.spb-cta:focus-visible{outline:3px solid #FFF2D4;outline-offset:3px}
.spb-hamper{border:3px solid transparent;border-radius:8px;padding:clamp(8px,1.2cqi,14px);
  background:linear-gradient(#2e0b18,#2e0b18) padding-box,linear-gradient(135deg,#8a6a1f,#f1d37a 30%,#a8801e 60%,#e9c866) border-box;box-shadow:0 18px 30px -18px rgba(0,0,0,.8)}
.spb-gifts{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:10px;--cols:var(--cm)}
.spb-gift{position:relative;flex:0 0 calc((100% - (var(--cols) - 1) * 10px) / var(--cols));max-width:15rem;min-width:0;display:flex;flex-direction:column;align-items:center;padding:6px 4px 12px;border-radius:6px;
  background:radial-gradient(90% 70% at 50% 35%,#7a1b40 0%,#5c1230 55%,#3f0c21 100%);box-shadow:inset 0 0 22px rgba(20,2,10,.75),inset 0 0 0 1px rgba(212,175,55,.22)}
.spb-img{width:100%;aspect-ratio:1/.92;display:flex;align-items:center;justify-content:center}
.spb-img img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(0,0,0,.45))}
.spb-img svg{width:42%;height:auto;color:#D4AF37;opacity:.8}
.spb-label{position:relative;margin-top:-14px;max-width:100%;padding:.32em .9em;border-radius:999px;text-align:center;font-weight:600;line-height:1.2;font-size:clamp(.8rem,1.55cqi,1.05rem);color:#3a0e1c;text-wrap:balance;
  background:linear-gradient(180deg,#F8DE92,#D9B23E 60%,#C29A2A);border:1px solid rgba(255,242,212,.85);box-shadow:0 3px 7px -2px rgba(0,0,0,.6)}
.spb-qty{margin-left:.35em;font-family:'DM Sans',system-ui,sans-serif;font-size:.8em;font-weight:700;opacity:.8}
.spb-orn{display:block;width:100%;height:auto;margin-top:8px;opacity:.9}
@media (prefers-reduced-motion:no-preference){
  .spb-card{animation:spbIn .7s cubic-bezier(.2,.7,.2,1) both}
  .spb-gift{animation:spbRise .6s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(120ms + var(--i,0) * 80ms)}
  .spb-cta{position:relative;overflow:hidden}
  .spb-cta::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.55) 50%,transparent 65%);transform:translateX(-120%)}
  .spb-cta:hover::after{transform:translateX(120%);transition:transform .8s ease}
}
@keyframes spbIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes spbRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@container spb (min-width:640px){.spb-gifts{--cols:var(--ct)}}
@container spb (min-width:900px){
  .spb-card{padding-left:clamp(48px,7.4cqi,110px)}
  .spb-grid{grid-template-columns:35fr 65fr;gap:clamp(18px,2.4cqi,40px)}
  .spb-card{padding-top:clamp(16px,2.1cqi,28px);padding-bottom:clamp(16px,2.1cqi,28px)}
  .spb-left{gap:clamp(6px,.8cqi,10px)}
  .spb-brand{font-size:clamp(1.25rem,2.3cqi,1.9rem)}
  .spb-h{font-size:clamp(1.6rem,2.85cqi,2.6rem)}
  .spb-amount{font-size:clamp(2.4rem,5cqi,4.2rem)}
  .spb-price{padding:.1em 1.4em .25em}
  .spb-cta{padding:.55em 2em;font-size:clamp(1rem,1.7cqi,1.4rem);margin-top:2px}
  .spb-decor,.spb-sun{display:block}
  .spb-lamp{left:0;bottom:0;height:clamp(180px,30cqi,330px);width:auto;max-height:80%}
  .spb-lotus{right:0;bottom:0;height:clamp(56px,8.5cqi,120px);width:auto;z-index:0}
  .spb-sun{right:2.6%;top:2.5%;width:clamp(50px,6cqi,86px)}
  .spb-moon{display:block;position:absolute;z-index:-1;pointer-events:none;left:36%;top:6%;width:clamp(30px,3.6cqi,52px);opacity:.9}
  .spb-grid.spb-nogifts{grid-template-columns:1fr}
  .spb-hamper{position:relative;z-index:1;align-self:end}
  .spb-gifts{--cols:var(--cd)}
}
.spb-footer{display:flex;justify-content:center;margin-top:2px}
.spb-later{background:none;border:0;cursor:pointer;padding:.35em .9em;font-family:inherit;font-size:.95rem;color:#E8C26B;text-decoration:underline;text-underline-offset:4px;text-decoration-color:rgba(232,194,107,.45)}
.spb-later:hover{color:#FFF2D4}.spb-later:focus-visible{outline:2px solid #FFF2D4;outline-offset:2px}
/* Pop-up layout: compact two columns (40/60) with the gifts always in a 2-wide grid */
@container spb (min-width:640px){
  .spb--popup .spb-card{padding:clamp(16px,2.4cqi,24px)}
  .spb--popup .spb-grid{grid-template-columns:40fr 60fr;gap:clamp(14px,2.4cqi,24px);align-items:center}
  .spb--popup .spb-left{gap:6px}
  .spb--popup .spb-brand{font-size:1.5rem}
  .spb--popup .spb-h{font-size:clamp(1.5rem,3.1cqi,2.25rem)}
  .spb--popup .spb-amount{font-size:clamp(2.4rem,5.2cqi,3.4rem)}
  .spb--popup .spb-sub{font-size:1rem}
  .spb--popup .spb-price{padding:.1em 1.4em .25em;min-width:0}
  .spb--popup .spb-cta{padding:.55em 1.9em;font-size:1.15rem;margin-top:4px}
  .spb--popup .spb-gifts{--cols:2;gap:8px}
  .spb--popup .spb-many .spb-gifts{--cols:3}
  .spb--popup .spb-img{aspect-ratio:1/.7;position:relative}
  .spb--popup .spb-img img{position:absolute;inset:0}
  .spb--popup .spb-label{font-size:.85rem}
  .spb--popup .spb-hamper{padding:8px;align-self:center}
  .spb--popup .spb-orn{margin-top:4px;max-height:22px}
}
/* Pop-up, narrow: keep it tight so the button stays near the top */
@container spb (max-width:639px){
  .spb--popup .spb-card{padding:16px 14px}
  .spb--popup .spb-grid{gap:12px}
  .spb--popup .spb-left{gap:4px}
  .spb--popup .spb-brand{font-size:1.2rem}
  .spb--popup .spb-h{font-size:clamp(1.45rem,6.4cqi,2rem)}
  .spb--popup .spb-amount{font-size:clamp(2.2rem,10cqi,3rem)}
  .spb--popup .spb-price{padding:.05em 1.4em .2em}
  .spb--popup .spb-cta{margin-top:2px;padding:.5em 2em;font-size:1.1rem}
  .spb--popup .spb-gifts{gap:8px}
  .spb--popup .spb-img{aspect-ratio:1/.8}
  .spb--popup .spb-hamper{padding:8px}
}
@container spb (max-width:639px){.spb-arc{opacity:.3;width:100%;transform:translateX(-50%)}}
@container spb (max-width:420px){.spb-card{border-radius:12px}.spb-price{padding-inline:1.2em}.spb-gift{padding:8px 6px 10px}}
`;

const Lotus = () => (
  <svg viewBox="0 0 64 36" fill="none" stroke="#D4AF37" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
    <path d="M32 3C24 10 24 22 32 31C40 22 40 10 32 3Z" fill="#D4AF37" fillOpacity=".25" />
    <path d="M30 31C18 29 10 22 8 12C20 12 28 18 30 31ZM34 31C46 29 54 22 56 12C44 12 36 18 34 31Z" />
    <path d="M26 33C14 34 6 30 2 24C12 22 22 26 26 33ZM38 33C50 34 58 30 62 24C52 22 42 26 38 33Z" />
  </svg>
);
const GiftFallback = () => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="7" y="19" width="34" height="22" rx="2" /><path d="M5 12h38v7H5zM24 12v29M24 12c-3-7-11-7-11-2s8 2 11 2c3 0 11 3 11-2s-8-5-11 2z" />
  </svg>
);

/** Columns per row at each banner width: a single row up to four gifts, then a balanced grid. */
export function giftColumns(n: number) {
  const cd = n <= 4 ? Math.max(1, n) : n <= 6 ? 3 : 4;
  const ct = n <= 4 ? Math.max(1, n) : 3;
  const cm = n === 1 ? 1 : 2;
  return { cd, ct, cm };
}

function Gift({ g, i }: { g: PromoGift; i: number }) {
  const showQty = g.quantity > 1 && !new RegExp(`\\b${g.quantity}\\b`).test(g.name);
  return (
    <li className="spb-gift" style={{ ["--i" as string]: i } as CSSProperties}>
      <div className="spb-img">
        {g.imageUrl ? <img src={g.imageUrl} alt={g.name} loading="lazy" decoding="async" width={272} height={272} /> : <GiftFallback />}
      </div>
      <span className="spb-label">
        {g.name}
        {showQty && <span className="spb-qty">×{g.quantity}</span>}
      </span>
    </li>
  );
}

export interface SubscriptionOfferBannerProps {
  offer: PromoOffer;
  /** Admin preview: the button is inert. */
  preview?: boolean;
  className?: string;
  /**
   * Integration hook for Subscribe Now. When given it is called on click and the banner does not navigate
   * (the host decides: open checkout, start a flow, track analytics). Without it the banner falls back to the
   * offer's destination / plan checkout path, and is inert if neither exists.
   */
  onCtaClick?: (offer: PromoOffer) => void;
  /** Set false to hide the banner entirely. Default true. */
  visible?: boolean;
  /** "popup" = compact 40/60 modal layout with a fixed 2-wide gift grid. Default "banner". */
  layout?: "banner" | "popup";
  /** Extra content under the button in the left column (e.g. a "Maybe Later" action). */
  footer?: ReactNode;
}

export default function SubscriptionOfferBanner({ offer, preview = false, className = "", onCtaClick, visible = true, layout = "banner", footer }: SubscriptionOfferBannerProps) {
  const headingId = useId();
  if (!visible) return null;
  // The count always comes from the gifts actually present, so it cannot drift from what is on show.
  const gifts = [...offer.gifts].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  const count = gifts.length;
  const headline = resolveHeadline(offer, count);
  const cols = giftColumns(count);
  const href = safeCtaHref(offer);
  const external = !!href && /^https?:/i.test(href);
  const style = { "--cd": cols.cd, "--ct": cols.ct, "--cm": cols.cm } as CSSProperties;

  return (
    <section className={`spb${layout === "popup" ? " spb--popup" : ""} ${className}`} aria-labelledby={headingId} data-testid="subscription-offer-banner">
      <style>{CSS}</style>
      <div className="spb-card">
        {offer.backgroundImageUrl && <img className="spb-bgimg" src={offer.backgroundImageUrl} alt="" aria-hidden="true" decoding="async" />}
        {offer.backgroundImageUrl && <div className="spb-veil" aria-hidden="true" />}
        <div className="spb-velvet" aria-hidden="true" />
        <img className="spb-decor spb-lamp" src="/images/promo/decor-lamp.webp" alt="" aria-hidden="true" width={152} height={494} loading="lazy" decoding="async" />
        <img className="spb-decor spb-lotus" src="/images/promo/decor-lotus-right.webp" alt="" aria-hidden="true" width={174} height={141} loading="lazy" decoding="async" />
        <img className="spb-sun" src="/images/promo/celestial-sun.svg" alt="" aria-hidden="true" width={120} height={120} />
        <img className="spb-moon" style={{ display: "none" }} src="/images/promo/celestial-moon.svg" alt="" aria-hidden="true" width={80} height={80} />
        <img className="spb-arc" src="/images/promo/zodiac-arc.svg" alt="" aria-hidden="true" width={800} height={410} />
        <div className={`spb-grid${count === 0 ? " spb-nogifts" : ""}`}>
          <div className="spb-left">
            <div className="spb-brand"><Lotus /><span>MyBhagya</span></div>
            <div className="spb-rule" aria-hidden="true"><i /></div>
            <h2 id={headingId} className="spb-h spb-gold" data-testid="promo-headline">{headline}</h2>
            <div className="spb-price" data-testid="promo-price">
              <span className="spb-amount spb-gold">{formatPrice(offer.plan.price, offer.plan.currency)}</span>
              <span className="spb-sub">{offer.subtitle || "Subscription Offer"}</span>
              {offer.plan.validityDays ? <span className="spb-valid">Valid for {offer.plan.validityDays} days</span> : null}
            </div>
            {onCtaClick && !preview ? (
              <button type="button" className="spb-cta" onClick={() => onCtaClick(offer)}>{offer.ctaText}</button>
            ) : preview || !href ? (
              // Preview, or checkout not connected yet (development): shown, but it goes nowhere.
              <button type="button" className="spb-cta" tabIndex={preview ? -1 : 0} aria-disabled="true" title={!preview ? "Checkout is not connected yet" : undefined} onClick={(e) => e.preventDefault()}>{offer.ctaText}</button>
            ) : external ? (
              <a className="spb-cta" href={href} rel="noopener noreferrer">{offer.ctaText}</a>
            ) : (
              <Link className="spb-cta" to={href}>{offer.ctaText}</Link>
            )}
            {footer && <div className="spb-footer">{footer}</div>}
          </div>
          {count > 0 && (
            <div className={`spb-hamper${count > 4 ? " spb-many" : ""}`} style={style}>
              <ul className="spb-gifts" aria-label="Free gifts included">
                {gifts.map((g, i) => <Gift key={g.id} g={g} i={i} />)}
              </ul>
              <img className="spb-orn" src="/images/promo/hamper-ornament.svg" alt="" aria-hidden="true" width={640} height={56} loading="lazy" />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
