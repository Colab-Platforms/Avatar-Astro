import { Link, useParams } from "react-router-dom";
import { BadgeCheck, Clock3, Loader2, Star, Users } from "lucide-react";
import { AstrologerAvatar, ConsultButtons, PriceLine, StatusDot } from "@/components/astrologers/AstrologerCard";
import { CHAT_ENABLED, CONSULTATION_ENABLED, formatCount } from "@/data/astrologers";
import { usePublicAstrologer } from "@/features/astrologer/public/hooks";

const Stat = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
  <div className="rounded-xl border border-[#54202e]/20 bg-[#FFF8F3] p-4 text-center">
    <div className="mx-auto mb-1 flex h-8 w-8 items-center justify-center text-[#54202e]" aria-hidden="true">
      {icon}
    </div>
    <p className="text-xl font-semibold text-[#45232a]">{value}</p>
    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#805B58]">{label}</p>
  </div>
);

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-[#54202e]/20 bg-[#FFF8F3] p-5">
    <h2 className="mb-2 font-home-serif text-xl font-semibold text-[#54202e]">{title}</h2>
    <div className="space-y-2 text-base leading-[1.6] text-[#805B58]">{children}</div>
  </section>
);

/** Detailed profile page for one astrologer (route: /astrologers/:slug), backed by the real published-profile API. */
const AstrologerProfile = () => {
  const { slug } = useParams();
  const query = usePublicAstrologer(slug);

  if (query.isLoading) {
    return (
      <section className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#54202e]" />
      </section>
    );
  }

  const a = query.data;
  if (!a) {
    return (
      <section className="mx-auto max-w-xl px-4 pb-20 pt-12 text-center" data-testid="astrologer-missing">
        <h1 className="t-h1 text-[#54202e]">Astrologer not found</h1>
        <p className="mt-3 text-lg text-[#805B58]">This profile does not exist or is no longer listed.</p>
        <Link to="/astrologers" className="mt-5 inline-block rounded-lg bg-[#54202e] px-6 py-3 font-semibold text-[#FCEAE1] hover:bg-[#722E40]">
          Consult Astrologers
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-5xl px-4 pb-16 pt-10 sm:px-6" data-testid="astrologer-profile">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <header className="flex flex-col items-center gap-5 rounded-2xl border border-[#54202e]/20 bg-[#FFF8F3] p-6 text-center sm:flex-row sm:text-left">
            <AstrologerAvatar a={a} size={150} className="shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                {a.recognition && (
                  <span className="rounded-full bg-[#54202e] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-[#FCEAE1]">
                    {a.recognition}
                  </span>
                )}
              </div>
              <h1 className="mt-2 flex flex-wrap items-center justify-center gap-2 t-h1 text-[#45232a] sm:justify-start">
                {a.name}
                {a.verified && <BadgeCheck className="h-6 w-6 text-[#54202e]" aria-label="Verified" />}
              </h1>
              <div className="mt-1">
                <StatusDot online={a.online} />
              </div>
              <p className="mt-2 text-base text-[#805B58]">{a.expertise.join(", ")}</p>
              <p className="text-base text-[#805B58]">{a.languages.join(", ")}</p>
            </div>
          </header>

          <div className="grid grid-cols-3 gap-3">
            <Stat icon={<Clock3 className="h-5 w-5" />} label="Experience" value={a.experienceYears != null ? `${a.experienceYears} years` : "—"} />
            <Stat icon={<Star className="h-5 w-5" />} label="Rating" value={a.rating != null ? a.rating.toFixed(1) : "New"} />
            <Stat icon={<Users className="h-5 w-5" />} label="Consultations" value={formatCount(a.consultations)} />
          </div>

          <Block title="About">
            <p>{a.about || "No bio provided yet."}</p>
          </Block>
          <Block title="Areas of expertise">
            <ul className="flex flex-wrap gap-2">
              {a.expertise.map((x) => (
                <li key={x} className="rounded-full border border-[#54202e]/30 bg-[#FCEAE1] px-3 py-1 text-sm text-[#54202e]">
                  {x}
                </li>
              ))}
            </ul>
          </Block>
          <Block title="Languages">
            <p>{a.languages.join(", ")}</p>
          </Block>
          {a.qualifications.length > 0 && (
            <Block title="Experience and qualifications">
              <ul className="list-disc space-y-1 pl-5">
                {a.qualifications.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </Block>
          )}
          {a.availability && (
            <Block title="Availability">
              <p>{a.availability}</p>
            </Block>
          )}
          {a.gallery.length > 0 && (
            <Block title="Gallery">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {a.gallery.map((src, i) => (
                  <li key={src}>
                    <img src={src} alt={`${a.name}, photo ${i + 1}`} loading="lazy" className="aspect-[4/3] w-full rounded-lg object-cover" />
                  </li>
                ))}
              </ul>
            </Block>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Consultation">
          <div className="rounded-2xl border border-[#54202e]/25 bg-[#FFF8F3] p-5 shadow-[0_6px_24px_rgba(84,32,46,0.08)]">
            <h2 className="t-card-title text-[#54202e]">Consultation</h2>
            <div className="mt-2">
              <PriceLine a={a} />
            </div>
            {a.availability && <p className="mt-1 text-sm text-[#805B58]">{a.availability}</p>}
            {(CHAT_ENABLED || CONSULTATION_ENABLED) && (
              <div className="mt-4">
                <ConsultButtons a={a} />
              </div>
            )}
          </div>
          <Link to="/astrologers" className="mt-4 inline-block text-sm font-semibold text-[#54202e] underline underline-offset-2">
            All astrologers
          </Link>
        </aside>
      </div>
    </section>
  );
};

export default AstrologerProfile;
