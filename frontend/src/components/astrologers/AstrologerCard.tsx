import { Link } from "react-router-dom";
import { BadgeCheck, Clock3, Phone, Star } from "lucide-react";
import { CHAT_ENABLED, CONSULTATION_ENABLED, formatCount, type Astrologer } from "@/data/astrologers";
import AstrologerIllustration from "./AstrologerIllustration";
import StartChatButton from "@/features/chat/components/StartChatButton";

/** Portrait: the approved photo when there is one, otherwise an original illustrated portrait. */
export const AstrologerAvatar = ({ a, size = 96, className = "" }: { a: Astrologer; size?: number; className?: string }) =>
  a.photo ? (
    <img
      src={a.photo}
      alt={`${a.name}, astrologer`}
      width={size}
      height={size}
      className={`rounded-full object-cover object-top ring-2 ring-[#B96F58]/70 ${className}`}
      style={{ width: size, height: size }}
      loading="lazy"
    />
  ) : (
    <AstrologerIllustration
      style={a.avatar}
      seed={Number(a.id.replace(/\D/g, "")) || 0}
      size={size}
      label={`Illustrated portrait of ${a.name}`}
      className={className}
    />
  );

export const StatusDot = ({ online }: { online: boolean }) => (
  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#805B58]">
    <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${online ? "bg-[#2F7D4B]" : "bg-[#9A8575]"}`} />
    {online ? "Online" : "Offline"}
  </span>
);

/** Hides entirely rather than showing ₹0 — a real, just-approved astrologer may not have set a price yet. */
export const PriceLine = ({ a }: { a: Astrologer }) => {
  if (a.pricePerMin == null) return <p className="text-[13px] text-[#805B58]">Pricing not set yet</p>;
  return (
    <p className="text-[#45232a]">
      {a.originalPricePerMin != null && a.originalPricePerMin > a.pricePerMin && (
        <span className="mr-1.5 text-[13px] text-[#805B58] line-through">₹{a.originalPricePerMin}</span>
      )}
      <span className="text-[17px] font-semibold">₹{a.pricePerMin}</span>
      <span className="text-[13px] text-[#805B58]">/min</span>
    </p>
  );
};

/** Chat is live (wallet + Socket.IO backed); Call stays hidden until a voice consultation
 * service is connected. */
export const ConsultButtons = ({ a, compact = false }: { a?: Astrologer; compact?: boolean }) => {
  if (!CHAT_ENABLED && !CONSULTATION_ENABLED) return null;
  const cls = `inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#54202e]/40 bg-[#FFF8F3] font-semibold text-[#54202e] hover:bg-[#54202e]/10 ${
    compact ? "px-3 py-2 text-sm" : "px-5 py-3 text-base"
  }`;
  return (
    <div className="flex gap-2">
      {CHAT_ENABLED && a && <StartChatButton astrologer={a} compact={compact} />}
      {CONSULTATION_ENABLED && (
        <button type="button" className={cls}>
          <Phone className="h-4 w-4" aria-hidden="true" /> Call
        </button>
      )}
    </div>
  );
};

export const AstrologerCard = ({ a }: { a: Astrologer }) => (
  <article
    className="relative flex h-full flex-col rounded-2xl border border-[#54202e]/20 bg-[#FFF8F3] p-4 shadow-[0_6px_24px_rgba(84,32,46,0.08)] sm:p-5"
    data-testid="astrologer-card"
  >
    <div className="absolute right-3 top-3 flex flex-col items-end gap-1">
      {a.recognition && (
        <span className="rounded-full bg-[#54202e] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#FCEAE1]">
          {a.recognition}
        </span>
      )}
    </div>

    <div className={`flex items-center gap-3 ${a.recognition ? "pr-20" : ""}`}>
      <AstrologerAvatar a={a} size={64} className="shrink-0" />
      <div className="min-w-0 flex-1">
        {/* The tick stays attached to the last word instead of wrapping onto its own line. */}
        <h3 className="font-home-serif text-[17px] font-semibold leading-snug text-[#45232a] [overflow-wrap:anywhere]">
          <Link to={`/astrologers/${a.slug}`} className="hover:text-[#54202e] focus-visible:underline">
            {a.name}
          </Link>
          {a.verified && <BadgeCheck className="ml-1 inline-block h-4 w-4 -translate-y-px align-middle text-[#54202e]" aria-label="Verified" />}
        </h3>
        <div className="mt-0.5"><StatusDot online={a.online} /></div>
      </div>
    </div>

    <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Expertise">
      {a.expertise.map((x) => (
        <li key={x} className="rounded-full border border-[#54202e]/25 bg-[#FCEAE1] px-2.5 py-0.5 text-[12.5px] leading-5 text-[#54202e]">
          {x}
        </li>
      ))}
    </ul>
    <p className="mt-2 text-[14px] leading-snug text-[#805B58]">{a.languages.join(" · ")}</p>

    {/* Chips wrap onto a second line on a narrow card instead of spilling out of their box. */}
    <dl className="mt-auto flex flex-wrap gap-2 pt-3 text-center text-[14px]">
      <div className="min-w-fit flex-1 rounded-lg bg-[#54202e]/5 px-2 py-1.5">
        <dt className="sr-only">Experience</dt>
        <dd className="flex items-center justify-center gap-1 whitespace-nowrap font-semibold text-[#45232a]">
          <Clock3 className="h-3.5 w-3.5 text-[#54202e]" aria-hidden="true" />
          {a.experienceYears != null ? `${a.experienceYears} yrs` : "—"}
        </dd>
      </div>
      <div className="min-w-fit flex-1 rounded-lg bg-[#54202e]/5 px-2 py-1.5">
        <dt className="sr-only">Rating</dt>
        <dd className="flex items-center justify-center gap-1 whitespace-nowrap font-semibold text-[#45232a]">
          <Star className="h-3.5 w-3.5 fill-[#B96F58] text-[#B96F58]" aria-hidden="true" />
          {a.rating != null ? a.rating.toFixed(1) : "New"}
        </dd>
      </div>
      <div className="min-w-fit flex-1 rounded-lg bg-[#54202e]/5 px-2 py-1.5">
        <dt className="sr-only">Consultations</dt>
        <dd className="whitespace-nowrap font-semibold text-[#45232a]">{formatCount(a.consultations)} <span className="text-xs font-normal text-[#805B58]">chats</span></dd>
      </div>
    </dl>

    <div className="mt-3 flex items-center justify-between gap-3">
      <PriceLine a={a} />
      <Link to={`/astrologers/${a.slug}`} className="text-[14px] font-semibold text-[#54202e] underline underline-offset-2">
        View profile
      </Link>
    </div>

    {(CHAT_ENABLED || CONSULTATION_ENABLED) && (
      <div className="mt-3">
        <ConsultButtons a={a} compact />
      </div>
    )}
  </article>
);

export default AstrologerCard;
