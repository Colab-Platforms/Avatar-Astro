import { useState } from "react";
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
  background: "#FBF5EC",
  border: "1px solid rgba(89,34,9,0.2)",
  borderBottom: "2px solid rgba(89,34,9,0.5)",
  borderRadius: 10,
  padding: "10px 14px",
  color: "#301607",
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
    }
    setError("");
    setProfile(result);
    window.scrollTo({ top: 0 });
  }

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "8px 20px 32px" }}>
      {!profile && (
        <>
          <header className="mx-auto mb-4 max-w-3xl px-4 pt-[88px] text-center sm:pt-12">
            <p className="mb-2 text-[12.5px] font-semibold uppercase tracking-[0.3em] text-[#592209]">{t("namank.page.eyebrow")}</p>
            <h1 className="t-h1 mb-3 text-[#301607]">
              {FEATURES.numerology.name}
            </h1>
            <p className="t-lead mx-auto max-w-2xl text-[#4A2E1F]">{FEATURES.numerology.subtitle}</p>
          </header>

          <p className="t-body mx-auto mb-2 max-w-2xl px-4 text-center text-foreground/75">
            {t("namank.page.intro")}
          </p>

          <div id="celebrity-name-changes" style={{ scrollMarginTop: 90 }}>
            <CelebrityCarousel />
          </div>

          <form id="destiny-form" onSubmit={handleSubmit} noValidate style={{ maxWidth: 600, margin: "0 auto", padding: "16px 0 12px", scrollMarginTop: 100 }}>
            <div style={{ textAlign: "center", marginBottom: 18 }}>
              <h2 className="t-h2" style={{ color: "#301607", marginBottom: 6 }}>
                {t("namank.page.detailsTitle")}
              </h2>
              <p style={{ color: "#6B4A37", fontStyle: "italic", fontSize: 15 }}>{t("namank.page.freeNote")}</p>
            </div>

            {error && (
              <div role="alert" style={{ background: "rgba(248,113,113,0.08)", border: "1px solid rgba(248,113,113,0.3)", borderRadius: 10, padding: "12px 16px", color: "#9B2C1D", fontSize: 14, marginBottom: 14, textAlign: "center" }}>
                ⚠ {error}
              </div>
            )}

            <div className="px-4 py-5 sm:px-7 sm:py-6" style={{ background: "#F5E9D6", border: "1px solid rgba(89,34,9,0.22)", borderRadius: 20, boxShadow: "0 8px 26px rgba(89,34,9,0.10)" }}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" style={{ marginBottom: 16 }}>
                <div>
                  <label htmlFor="nd-first" style={{ display: "block", color: "#592209", fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{t("namank.page.firstName")}</label>
                  <input id="nd-first" style={inputStyle} maxLength={60} autoComplete="given-name" value={form.firstName} onChange={(e) => up("firstName", cleanNameInput(e.target.value))} placeholder={t("namank.page.firstPlaceholder")} />
                </div>
                <div>
                  <label htmlFor="nd-last" style={{ display: "block", color: "#592209", fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{t("namank.page.lastName")} <span style={{ opacity: 0.6, fontWeight: 400 }}>{t("namank.page.optional")}</span></label>
                  <input id="nd-last" style={inputStyle} maxLength={60} autoComplete="family-name" value={form.lastName} onChange={(e) => up("lastName", cleanNameInput(e.target.value))} placeholder={t("namank.page.lastPlaceholder")} />
                </div>
              </div>

              <div style={{ marginBottom: 20 }}>
                <label htmlFor="nd-dob" style={{ display: "block", color: "#592209", fontWeight: 700, fontSize: 14, marginBottom: 6 }}>{t("namank.page.dob")}</label>
                <input id="nd-dob" type="date" min="1900-01-01" max={today} style={inputStyle} value={form.dob} onChange={(e) => up("dob", e.target.value)} />
              </div>

              <button
                type="submit"
                style={{
                  width: "100%", padding: "14px 18px", background: "#592209", border: "none", borderRadius: 40,
                  color: "#F5E9D6", fontWeight: 800, fontSize: 15, letterSpacing: "0.05em", textTransform: "uppercase",
                  cursor: "pointer", boxShadow: "0 0 30px rgba(89,34,9,0.35)",
                }}
              >
                {t("namank.page.submit")}
              </button>
            </div>
          </form>
        </>
      )}

      {profile && (
        <>
          <div id="celebrity-name-changes" style={{ scrollMarginTop: 90 }}>
            <CelebrityCarousel />
          </div>
          <RecommendedSpellings profile={profile} />
          <NameDestinyReport profile={profile} />
        </>
      )}

      {profile && (
        <AskDivyaSection
          feature="numerology"
          context={`Name: ${profile.name}. Born ${profile.dob}. Destiny ${profile.destiny.result}, Soul Urge ${profile.soulUrge.result}, Personality ${profile.personality.result}, Chaldean ${profile.chaldean.result}, Life Path ${profile.lifePath.result}, Birth number ${profile.birth.result}.`}
        />
      )}

      <NameNumerologyEducation />
    </div>
  );
}
