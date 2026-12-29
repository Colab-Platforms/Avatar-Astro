import { useId, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { formatPrice, resolveHeadline, safeCtaHref, type PromoGift, type PromoOffer } from "@/lib/promoOffers";

/**
 * "Premium Gift Ticket" - the compact voucher-style subscription offer used by the pop-up.
 * Pure presentation: every visible value (price, currency, headline, gift list, gift count, labels, button text)
 * comes from the `offer` prop, so changing the offer data changes the ticket. Layout follows the ticket's own
 * width (container queries): side by side from ~480px, stacked below that. Any number of gifts reflows in a 2-wide grid.
 */
const CSS = `
.gt-wrap{container-type:inline-size;container-name:gt;width:100%;font-family:'Playfair Display',Georgia,serif;color:#FFF2D4;filter:drop-shadow(0 16px 26px rgba(0,0,0,.45))}
.gt-wrap *{box-sizing:border-box}
.gt,.gt-in{--m:radial-gradient(circle 5px at 0 8px,#0000 4px,#000 5.3px) 0 0/100% 16px no-repeat round,
  radial-gradient(circle 5px at 100% 8px,#0000 4px,#000 5.3px) 0 0/100% 16px no-repeat round,
  radial-gradient(circle 5px at 8px 0,#0000 4px,#000 5.3px) 0 0/16px 100% round no-repeat,
  radial-gradient(circle 5px at 8px 100%,#0000 4px,#000 5.3px) 0 0/16px 100% round no-repeat;
  -webkit-mask:var(--m);-webkit-mask-composite:source-in;mask:var(--m);mask-composite:intersect}
.gt{padding:3px;background:linear-gradient(135deg,#8a6a1f,#f1d37a 28%,#a8801e 55%,#e9c866 80%,#8a6a1f)}
.gt-in{position:relative;overflow:hidden;min-height:294px;display:grid;grid-template-columns:minmax(0,1fr) 1px minmax(0,1.1fr);align-items:center;gap:0 clamp(12px,3cqi,20px);padding:26px clamp(16px,4.2cqi,26px) 20px;
  background:radial-gradient(110% 90% at 0% 0%,#6b1d38 0%,rgba(107,29,56,0) 60%),radial-gradient(90% 80% at 100% 100%,#4a1128 0%,rgba(74,17,40,0) 65%),linear-gradient(135deg,#3b0f1f,#2a0914 60%,#22060f)}
.gt-in::before{content:"";position:absolute;inset:0;opacity:.5;pointer-events:none;background:repeating-linear-gradient(100deg,rgba(255,255,255,.03) 0 2px,transparent 2px 9px)}
.gt-arc{position:absolute;left:-8%;top:-30%;width:70%;opacity:.35;pointer-events:none}
.gt-sun{position:absolute;left:4%;bottom:-26px;width:84px;opacity:.55;pointer-events:none}
.gt-star{position:absolute;color:#E8C26B;font-size:.8rem;line-height:1;pointer-events:none;opacity:.85}
.gt-left{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;text-align:center;gap:7px}
.gt-brand{display:flex;align-items:center;gap:8px;font-family:Cinzel,'Playfair Display',serif;font-weight:600;color:#F5D48A;font-size:1.05rem;letter-spacing:.06em}
.gt-brand img{width:26px;height:auto}
.gt-rule{display:block;width:70%;height:1px;background:linear-gradient(90deg,transparent,#D4AF37,transparent)}
.gt-gold{background:linear-gradient(180deg,#FFF2D4 0%,#F5D48A 38%,#D4AF37 72%,#B8892A 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}
.gt-h{margin:0;font-weight:600;line-height:1.12;font-size:clamp(1.05rem,4.4cqi,1.4rem);text-wrap:balance}
.gt-amount{font-weight:700;line-height:1;font-size:clamp(2.1rem,9cqi,2.9rem);font-variant-numeric:lining-nums}
.gt-sub{font-size:.8rem;color:#F5D48A;letter-spacing:.05em;margin-top:-2px}
.gt-valid{font-family:'DM Sans',system-ui,sans-serif;font-size:.7rem;color:#F5D48A;opacity:.85}
.gt-cta{display:inline-flex;align-items:center;justify-content:center;margin-top:4px;padding:.55em 1.9em;border-radius:999px;border:1.5px solid #FFF2D4;cursor:pointer;font-family:inherit;font-weight:600;font-size:1rem;color:#3a0e1c;text-decoration:none;
  background:linear-gradient(180deg,#F8DE92 0%,#E0B94A 48%,#C9A02E 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.65),0 6px 14px -6px rgba(0,0,0,.7);transition:filter .2s,transform .2s}
.gt-cta:hover{filter:brightness(1.06)}.gt-cta:active{transform:translateY(1px)}.gt-cta:focus-visible{outline:3px solid #FFF2D4;outline-offset:3px}
.gt-div{align-self:stretch;margin:6px 0;width:1px;background:linear-gradient(180deg,transparent,#D4AF37 18%,#D4AF37 82%,transparent);opacity:.8}
.gt-gifts{position:relative;z-index:1;list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.gt-gift{display:flex;flex-direction:column;align-items:center;padding:6px 4px 9px;border-radius:6px;min-width:0;
  background:radial-gradient(90% 70% at 50% 35%,#7a1b40 0%,#5c1230 55%,#3f0c21 100%);box-shadow:inset 0 0 16px rgba(20,2,10,.7),inset 0 0 0 1px rgba(212,175,55,.28)}
.gt-img{width:100%;height:clamp(62px,14cqi,80px);display:flex;align-items:center;justify-content:center}
.gt-img img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 4px 5px rgba(0,0,0,.45))}
.gt-img svg{width:40%;height:auto;color:#D4AF37;opacity:.8}
.gt-label{margin-top:-2px;max-width:100%;padding:.2em .75em;border-radius:999px;text-align:center;font-weight:600;line-height:1.15;font-size:clamp(.66rem,2.5cqi,.78rem);color:#3a0e1c;text-wrap:balance;
  background:linear-gradient(180deg,#F8DE92,#D9B23E 60%,#C29A2A);border:1px solid rgba(255,242,212,.8);box-shadow:0 2px 5px -1px rgba(0,0,0,.6)}
.gt-qty{margin-left:.3em;font-family:'DM Sans',system-ui,sans-serif;font-size:.85em;font-weight:700;opacity:.8}
.gt-in.gt-nogifts{grid-template-columns:1fr}
@container gt (max-width:479px){
  .gt-in{grid-template-columns:1fr;gap:12px;min-height:0;padding:30px 16px 18px}
  .gt-div{width:100%;height:1px;margin:0;align-self:auto;background:linear-gradient(90deg,transparent,#D4AF37 18%,#D4AF37 82%,transparent)}
  .gt-h{font-size:clamp(1.3rem,6.2cqi,1.6rem)}
  .gt-amount{font-size:clamp(2.5rem,12cqi,3rem)}
  .gt-img{height:clamp(70px,23cqi,96px)}
  .gt-label{font-size:.78rem}
  .gt-sun{display:none}
}
`;

const GiftFallback = () => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <rect x="7" y="19" width="34" height="22" rx="2" />
    <path d="M5 12h38v7H5zM24 12v29M24 12c-3-7-11-7-11-2s8 2 11 2c3 0 11 3 11-2s-8-5-11 2z" />
  </svg>
);

function Gift({ g }: { g: PromoGift }) {
  const showQty = g.quantity > 1 && !new RegExp(`\\b${g.quantity}\\b`).test(g.name);
  return (
    <li className="gt-gift">
      <div className="gt-img">{g.imageUrl ? <img src={g.imageUrl} alt={g.name} loading="lazy" decoding="async" width={120} height={120} /> : <GiftFallback />}</div>
      <span className="gt-label">
        {g.name}
        {showQty && <span className="gt-qty">×{g.quantity}</span>}
      </span>
    </li>
  );
}

export interface GiftTicketProps {
  offer: PromoOffer;
  /** Subscribe Now handler. When set, the ticket never navigates itself. */
  onCtaClick?: (offer: PromoOffer) => void;
  className?: string;
}

export default function GiftTicket({ offer, onCtaClick, className = "" }: GiftTicketProps) {
  const headingId = useId();
  const gifts = [...offer.gifts].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  const count = gifts.length;
  const href = safeCtaHref(offer);
  const external = !!href && /^https?:/i.test(href);
  const style = { "--n": count } as CSSProperties;

  return (
    <div className={`gt-wrap ${className}`} data-testid="gift-ticket" style={style}>
      <style>{CSS}</style>
      <section className="gt" aria-labelledby={headingId}>
        <div className={`gt-in${count === 0 ? " gt-nogifts" : ""}`}>
          <img className="gt-arc" src="/images/promo/zodiac-arc.svg" alt="" aria-hidden="true" width={800} height={410} />
          <img className="gt-sun" src="/images/promo/celestial-sun.svg" alt="" aria-hidden="true" width={120} height={120} />
          <span className="gt-star" style={{ left: "47%", top: "14%" }} aria-hidden="true">✦</span>
          <span className="gt-star" style={{ left: "9%", bottom: "12%", fontSize: ".6rem" }} aria-hidden="true">✦</span>
          <div className="gt-left">
            <div className="gt-brand">
              <img src="/bhagya-logo-sm.png" alt="" aria-hidden="true" width={26} height={29} />
              <span>MYBHAGYA</span>
            </div>
            <span className="gt-rule" aria-hidden="true" />
            <h2 id={headingId} className="gt-h gt-gold" data-testid="promo-headline">{resolveHeadline(offer, count)}</h2>
            <div className="gt-amount gt-gold" data-testid="promo-price">{formatPrice(offer.plan.price, offer.plan.currency)}</div>
            <div className="gt-sub">{offer.subtitle || "Subscription Offer"}</div>
            {offer.plan.validityDays ? <div className="gt-valid">Valid for {offer.plan.validityDays} days</div> : null}
            {onCtaClick ? (
              <button type="button" className="gt-cta" onClick={() => onCtaClick(offer)}>{offer.ctaText}</button>
            ) : !href ? (
              <button type="button" className="gt-cta" aria-disabled="true" title="Checkout is not connected yet" onClick={(e) => e.preventDefault()}>{offer.ctaText}</button>
            ) : external ? (
              <a className="gt-cta" href={href} rel="noopener noreferrer">{offer.ctaText}</a>
            ) : (
              <Link className="gt-cta" to={href}>{offer.ctaText}</Link>
            )}
          </div>
          {count > 0 && (
            <>
              <span className="gt-div" aria-hidden="true" />
              <ul className="gt-gifts" aria-label="Free gifts included">
                {gifts.map((g) => <Gift key={g.id} g={g} />)}
              </ul>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
