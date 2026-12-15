import { useRef, useState } from "react";
import { useBackOverride } from "@/context/NavigationContext";
import { Loader2 } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import AskDivyaSection from "@/features/guru/AskDivyaSection";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import NameDestinyReport from "@/components/NameDestinyReport";
import CelebrityCarousel from "@/components/NameDestinyReport/sections/CelebrityCarousel";
import RecommendedSpellings from "@/components/NameDestinyReport/sections/RecommendedSpellings";
import NameNumerologyEducation from "@/components/NameNumerologyEducation";
import { buildProfile, checkName, type NameProfile } from "@/lib/numerology";
import { authedFetch, requireSignIn, SignInRequiredError } from "@/lib/authedFetch";
import { AUTH_API_BASE_URL } from "@/lib/authClient";
import { cleanNameInput, isValidBirthDate, localToday } from "@/lib/inputRules";

interface FormState {
  firstName: string;
  lastName: string;
  dob: string;
}

const emptyForm = (): FormState => ({ firstName: "", lastName: "", dob: "" });

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "#FFF8F3",
  border: "1px solid rgba(84, 32, 46,0.2)",
  borderBottom: "2px solid rgba(84, 32, 46,0.5)",
  borderRadius: 10,
  padding: "10px 14px",
  color: "#45232a",
  fontSize: 16,
  minHeight: 46,
  outline: "none",
};

export default function NameDestinyReportPage() {
  const { t } = useTranslation();
  useFeatureTitle(FEATURES.numerology);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [profile, setProfile] = useState<NameProfile | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useBackOverride(profile ? () => { setProfile(null); window.scrollTo({ top: 0 }); } : null, [Boolean(profile)]);
  const pageRef = useRef<HTMLDivElement>(null);
  // Back from a report returns to the name form (still filled in).
  useBackOverride(profile ? () => { setProfile(null); window.scrollTo({ top: 0 }); } : null, [!!profile]);
  // Result sections, Ask Divya and the About section fade up once as they scroll into view.
  useScrollReveal(
    pageRef,
    "[data-testid=recommendations], [data-testid=nd-results] > *, [data-testid=ask-divya]",
    [profile],
  );

  const today = localToday();

  function up<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // The details are checked first, so a wrong name or date is reported before any sign-in prompt.
    if (!form.firstName.trim() || !form.dob) {
      setError(i18n.t("namank.page.errRequired"));
      return;
    }
    if (!isValidBirthDate(form.dob, { today })) {
      setError(i18n.t("namank.page.errDob"));
      return;
    }
    const first = checkName(form.firstName);
    if (!first.ok) {
      setError(i18n.t("namank.page.errFirst", { error: first.error }));
      return;
    }
    if (form.lastName.trim()) {
      const last = checkName(form.lastName);
      if (!last.ok) {
        setError(i18n.t("namank.page.errLast", { error: last.error }));
        return;
      }
    }
    const result = buildProfile([form.firstName, form.lastName].filter((p) => p.trim()).join(" "), form.dob);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setError("");
    if (!requireSignIn(() => handleSubmit({ preventDefault() {} } as React.FormEvent))) return; // signed out: ask, keep the form, then run this once
    if (submitting) return;
    setSubmitting(true);
    try {
      const checkRes = await authedFetch(`${AUTH_API_BASE_URL}/name-analysis/check`, { method: "POST" });
      if (!checkRes.ok) {
        const body = await checkRes.json().catch(() => null);
        setError(body?.message || i18n.t("namank.page.errUnavailable"));
        return;
      }
    } catch (err) {
      if (!(err instanceof SignInRequiredError)) setError(i18n.t("namank.page.errUsage"));
      return;
    } finally {
      setSubmitting(false);
    }
    setError("");
    setProfile(result);
    window.scrollTo({ top: 0 });
  }

  return (
    <div ref={pageRef} className="mx-auto w-full max-w-[1600px] px-4 pb-8 pt-2 sm:px-6 lg:px-8">
      {/* One width system for the whole page: up to 1600px, full width below that, padding scales with the screen. */}
      {!profile && (
        <div className="grid gap-6 pt-16 sm:pt-12 lg:pt-[94px] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-x-10 lg:gap-y-1 xl:gap-x-14">
          {/* Source order is heading, carousel, form (the original reading order, kept on tablet and phone);
              on desktop the carousel takes the left column and the heading and form sit on the right. */}
          <div className="mx-auto w-full max-w-[640px] lg:col-start-2 lg:row-start-1 lg:mx-0 lg:max-w-none lg:self-start">
          <header className="mb-2 text-center lg:text-left">
            <p className="nd-rise mb-2 text-[12.5px] font-semibold uppercase tracking-[0.3em] text-[#54202e]">{t("namank.page.eyebrow")}</p>
            <h1 className="nd-rise t-h1 text-[#45232a]" style={{ animationDelay: "0.08s" }}>
              {FEATURES.numerology.name}
            </h1>
            <span aria-hidden="true" className="nd-line mx-auto lg:mx-0" />
            <p className="nd-rise t-lead mx-auto max-w-2xl text-[#805B58] lg:mx-0" style={{ animationDelay: "0.2s" }}>{FEATURES.numerology.subtitle}</p>
          </header>

          <p style={{ animationDelay: "0.28s" }} className="nd-rise t-body mx-auto mb-2 max-w-2xl text-center text-foreground/75 lg:mx-0 lg:mb-0 lg:text-left">
            {t("namank.page.intro")}
          </p>
          </div>

          <div id="celebrity-name-changes" className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-start" style={{ scrollMarginTop: 90 }}>
            <CelebrityCarousel inColumn />
          </div>

          <div className="nd-rise mx-auto w-full max-w-[640px] lg:col-start-2 lg:row-start-2 lg:mx-0 lg:max-w-none lg:self-start" style={{ animationDelay: "0.32s" }}>
          <form id="destiny-form" onSubmit={handleSubmit} noValidate style={{ padding: "6px 0 4px", scrollMarginTop: 100 }}>
            <div className="text-center lg:text-left" style={{ marginBottom: 6 }}>
              <h2 className="t-h2" style={{ color: "#45232a", marginBottom: 6 }}>
                {t("namank.page.detailsTitle")}
              </h2>
              <p style={{ color: "#805B58", fontStyle: "italic", fontSize: 15 }}>{t("namank.page.freeNote")}</p>
            </div>

            {error && (
              <div role="alert" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.3)", borderRadius: 10, padding: "12px 16px", color: "#9B2C1D", fontSize: 14, marginBottom: 14, textAlign: "center" }}>
                {error}
              </div>
            )}

            <div className="px-4 py-5 sm:px-7 sm:py-6 lg:py-5" style={{ background: "#FCEAE1", border: "1px solid rgba(84, 32, 46,0.22)", borderRadius: 20, boxShadow: "0 8px 26px rgba(84, 32, 46,0.10)" }}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" style={{ marginBottom: 14 }}>
                <div>
                  <label htmlFor="nd-first" style={{ display: "block", color: "#54202e", fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{t("namank.page.firstName")}</label>
                  <input id="nd-first" className="nd-input" style={inputStyle} maxLength={60} autoComplete="given-name" value={form.firstName} onChange={(e) => up("firstName", cleanNameInput(e.target.value))} placeholder={t("namank.page.firstPlaceholder")} />
                </div>
                <div>
                  <label htmlFor="nd-last" style={{ display: "block", color: "#54202e", fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{t("namank.page.lastName")} <span style={{ opacity: 0.6, fontWeight: 400 }}>{t("namank.page.optional")}</span></label>
                  <input id="nd-last" className="nd-input" style={inputStyle} maxLength={60} autoComplete="family-name" value={form.lastName} onChange={(e) => up("lastName", cleanNameInput(e.target.value))} placeholder={t("namank.page.lastPlaceholder")} />
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <label htmlFor="nd-dob" style={{ display: "block", color: "#54202e", fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{t("namank.page.dob")}</label>
                <input id="nd-dob" className="nd-input" type="date" min="1900-01-01" max={today} style={inputStyle} value={form.dob} onChange={(e) => up("dob", e.target.value)} />
              </div>

              <button
                type="submit"
                className="nd-btn shadow-[0_0_30px_rgba(84,32,46,0.35)] disabled:opacity-80"
                disabled={submitting}
                aria-busy={submitting}
                style={{
                  width: "100%", padding: "14px 18px", background: "#54202e", border: "none", borderRadius: 40,
                  color: "#FCEAE1", fontWeight: 800, fontSize: 15, letterSpacing: "0.05em", textTransform: "uppercase",
                  cursor: submitting ? "progress" : "pointer",
                }}
              >
                {submitting ? (
                  <span className="inline-flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {t("common.calculating", { defaultValue: "Calculating…" })}
                  </span>
                ) : (
                  t("namank.page.submit")
                )}
              </button>
            </div>
          </form>
          </div>

        </div>
      )}

      {profile && (
        <div className="nd-rise">
          <div id="celebrity-name-changes" style={{ scrollMarginTop: 90 }}>
            <CelebrityCarousel />
          </div>
          <RecommendedSpellings profile={profile} />
          <NameDestinyReport profile={profile} />
        </div>
      )}

      {profile && (
        <AskDivyaSection
          wide
          feature="numerology"
          context={`Name: ${profile.name}. Born ${profile.dob}. Destiny ${profile.destiny.result}, Soul Urge ${profile.soulUrge.result}, Personality ${profile.personality.result}, Chaldean ${profile.chaldean.result}, Life Path ${profile.lifePath.result}, Birth number ${profile.birth.result}.`}
        />
      )}

      <NameNumerologyEducation />
    </div>
  );
}
