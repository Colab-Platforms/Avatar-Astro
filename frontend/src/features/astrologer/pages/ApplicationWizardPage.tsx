import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Plus, Upload, X } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { AuthApiError } from "@/lib/authClient";
import { INDIAN_STATES } from "@/features/auth/constants/indianStates";
import { citiesForState } from "@/features/auth/constants/indianCities";
import { checkProfilePhotoFace } from "../lib/faceCheck";
import { Stepper, type StepDef } from "../components/Stepper";
import {
  useAcceptAgreements,
  useAstrologerApplication,
  useAstrologerConfig,
  useRemoveProfilePhoto,
  useSetSpecialties,
  useStartApplication,
  useSubmitApplication,
  useUpdateApplication,
  useUploadDocument,
  useRemoveDocument,
  useUploadProfilePhoto,
  useWithdrawApplication,
} from "../hooks/useAstrologerApplication";
import {
  AGREEMENT_LABELS,
  ALL_AGREEMENT_TYPES,
  EDITABLE_STATUSES,
  STATUS_LABELS,
  type AgreementType,
  type AstrologerApplication,
  type DocumentRequirement,
} from "../types";

// ── Input rules: allowed characters + maximum length per field ──────────────
const onlyName = (v: string) => v.replace(/[^\p{L}\p{M}\s.'-]/gu, "").replace(/\s{2,}/g, " ");
const onlyPlace = (v: string) => v.replace(/[^\p{L}\p{M}\s.,'-]/gu, "").replace(/\s{2,}/g, " ");
const onlyDigits = (v: string) => v.replace(/\D/g, "");
const FIELD_RULES: Record<string, { max: number; clean?: (v: string) => string; mode?: "numeric" | "email" }> = {
  fullLegalName: { max: 60, clean: onlyName },
  displayName: { max: 40, clean: onlyName },
  email: { max: 100, clean: (v) => v.replace(/\s/g, ""), mode: "email" },
  phone: { max: 15, clean: onlyDigits, mode: "numeric" },
  city: { max: 50, clean: onlyPlace },
  state: { max: 50, clean: onlyPlace },
  country: { max: 50, clean: onlyPlace },
  bio: { max: 500 },
  yearsOfExperience: { max: 2, clean: onlyDigits, mode: "numeric" },
  educationBackground: { max: 100 },
  certificationsText: { max: 150 },
  professionalIntro: { max: 500 },
  consultationExperience: { max: 500 },
};
const lim = (k: string) => ({ maxLength: FIELD_RULES[k].max, inputMode: FIELD_RULES[k].mode });
const applyRule = (k: string, v: string) => (FIELD_RULES[k]?.clean ? FIELD_RULES[k].clean!(v) : v).slice(0, FIELD_RULES[k]?.max ?? 1000);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const inputCls =
  "w-full rounded-lg border border-[#54202e]/30 bg-[#FFF8F3] px-3 py-2.5 text-base text-[#45232a] focus:border-[#B96F58] focus:outline-none focus:ring-2 focus:ring-[#B96F58]/40";
const labelCls = "mb-1 block text-sm font-medium text-[#54202e]";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#54202e] px-5 py-2.5 text-sm font-semibold text-[#FCEAE1] hover:bg-[#722E40] disabled:cursor-not-allowed disabled:opacity-50";
const ghostBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[#54202e]/30 bg-[#FFF8F3] px-5 py-2.5 text-sm font-semibold text-[#54202e] hover:bg-[#54202e]/5 disabled:cursor-not-allowed disabled:opacity-50";

const STEPS: StepDef[] = [
  { key: "personal", label: "Personal" },
  { key: "professional", label: "Professional" },
  { key: "documents", label: "Documents" },
  { key: "review", label: "Review & Submit" },
];

const COUNTRIES = ["India", "United States", "United Kingdom", "Canada", "Australia", "United Arab Emirates", "Singapore", "Nepal"] as const;
const OTHER = "__other";
const LANGUAGE_OPTIONS = ["Hindi", "English", "Marathi", "Gujarati", "Bengali", "Tamil", "Telugu", "Kannada", "Malayalam", "Punjabi", "Odia", "Urdu", "Sanskrit"] as const;
const chipCls = (on: boolean) =>
  `flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${on ? "border-[#54202e] bg-[#54202e] text-[#FCEAE1]" : "border-[#54202e]/30 bg-[#FFF8F3] text-[#45232a]"}`;

/** Dropdown of known options with an "Other" choice that reveals a text box (letters only, limited length). */
function SelectOrOther({ options, value, onChange, placeholder, disabled }: {
  options: readonly string[]; value: string; onChange: (v: string) => void; placeholder: string; disabled?: boolean;
}) {
  const [other, setOther] = useState(value !== "" && !options.includes(value));
  return (
    <div className="space-y-2">
      <select
        className={inputCls}
        disabled={disabled}
        value={other ? OTHER : value}
        onChange={(e) => {
          if (e.target.value === OTHER) { setOther(true); onChange(""); }
          else { setOther(false); onChange(e.target.value); }
        }}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
        <option value={OTHER}>Other (type below)</option>
      </select>
      {other && <input className={inputCls} maxLength={50} placeholder="Type here" value={value} onChange={(e) => onChange(onlyPlace(e.target.value).slice(0, 50))} />}
    </div>
  );
}

function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className={labelCls}>{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-[#805B58]">{hint}</p>}
    </div>
  );
}

/** Applicant-facing wizard (Part 3 of the brief). Each "Next" persists via PATCH before advancing, so a draft is never lost. */
export default function ApplicationWizardPage() {
  const user = useAuthStore((s) => s.user);
  const applicationQuery = useAstrologerApplication();
  const configQuery = useAstrologerConfig();
  const startApplication = useStartApplication();
  const [step, setStep] = useState(0);

  const application = applicationQuery.data;

  useEffect(() => {
    if (applicationQuery.isSuccess && application === null && !startApplication.isPending) {
      startApplication.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicationQuery.isSuccess, application]);

  if (applicationQuery.isLoading || configQuery.isLoading || (applicationQuery.isSuccess && application === null)) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#54202e]" />
      </div>
    );
  }

  if (applicationQuery.error || configQuery.error || !application || !configQuery.data) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-[#54202e]">We could not load your application. Please try again.</p>
        <button type="button" className={cnBtn()} onClick={() => { applicationQuery.refetch(); configQuery.refetch(); }}>
          Try again
        </button>
      </section>
    );
  }

  const editable = EDITABLE_STATUSES.includes(application.status);

  if (!editable) {
    return <SubmittedStatusView application={application} />;
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6 lg:px-8">
      <h1 className="font-home-serif text-3xl font-semibold text-[#54202e]">Astrologer Application</h1>
      <p className="mt-1 text-sm text-[#805B58]">
        Signed in as {user?.email}. Your progress is saved automatically as you move between steps.
      </p>
      <div className="mt-6">
        <Stepper steps={STEPS} current={step} />
      </div>

      <div className="mt-8">
        {step === 0 && <StepPersonal application={application} onNext={() => setStep(1)} />}
        {step === 1 && <StepProfessional application={application} config={configQuery.data} onNext={() => setStep(2)} onBack={() => setStep(0)} />}
        {step === 2 && <StepDocuments application={application} config={configQuery.data} onNext={() => setStep(3)} onBack={() => setStep(1)} />}
        {step === 3 && <StepReview application={application} onBack={() => setStep(2)} />}
      </div>
    </section>
  );
}

function cnBtn() {
  return primaryBtn + " mt-4";
}

// ── Step 1: Personal ────────────────────────────────────────────────────────

function StepPersonal({ application, onNext }: { application: AstrologerApplication; onNext: () => void }) {
  const user = useAuthStore((s) => s.user);
  const update = useUpdateApplication();
  const uploadPhoto = useUploadProfilePhoto();
  const removePhoto = useRemoveProfilePhoto();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [checkingFace, setCheckingFace] = useState(false);

  const [form, setForm] = useState({
    fullLegalName: application.fullLegalName ?? [user?.firstName, user?.lastName].filter(Boolean).join(" "),
    displayName: application.displayName ?? "",
    email: application.email ?? user?.email ?? "",
    phone: application.phone ?? "",
    city: application.city ?? "",
    state: application.state ?? "",
    country: application.country ?? "",
    bio: application.bio ?? "",
  });

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: applyRule(key, e.target.value) }));
  // Indian mobile numbers are exactly 10 digits; other countries allow up to 15 (international format).
  const phoneMax = form.country === "India" ? 10 : 15;

  async function onPickPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Image must be 10 MB or smaller.");
      return;
    }
    setError(null);
    setCheckingFace(true);
    const face = await checkProfilePhotoFace(file);
    setCheckingFace(false);
    if (!face.ok) {
      setError(face.reason);
      return;
    }
    uploadPhoto.mutate(file);
  }

  async function next() {
    if (!form.fullLegalName.trim() || !form.displayName.trim()) {
      setError("Full legal name and display name are required.");
      return;
    }
    if (form.fullLegalName.trim().length < 2 || form.displayName.trim().length < 2) {
      setError("Names must be at least 2 letters.");
      return;
    }
    if (!EMAIL_RE.test(form.email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!form.country || !form.state.trim() || !form.city.trim()) {
      setError("Select your country, state and city.");
      return;
    }
    if (form.country === "India" ? !/^[6-9]\d{9}$/.test(form.phone) : form.phone.length < 7 || form.phone.length > 15) {
      setError(form.country === "India" ? "Enter a valid 10-digit Indian mobile number." : "Enter a valid phone number (7 to 15 digits).");
      return;
    }
    if (!application.profilePhotoUrl && !uploadPhoto.data?.profilePhotoUrl) {
      setError("A profile photograph is required.");
      return;
    }
    setError(null);
    await update.mutateAsync(form);
    onNext();
  }

  const photoUrl = uploadPhoto.data?.profilePhotoUrl ?? application.profilePhotoUrl;

  return (
    <div className="space-y-5 rounded-2xl border border-[#54202e]/20 bg-[#FCEAE1]/60 p-6 sm:p-8">
      <div className="grid gap-8 lg:grid-cols-[230px_1fr]">
      <div className="flex flex-col items-center gap-4 text-center lg:items-start lg:text-left">
        <div className="relative h-32 w-32 shrink-0 overflow-hidden rounded-full border-2 border-[#B96F58]/60 bg-[#FFF8F3]">
          {photoUrl ? <img src={photoUrl} alt="Profile" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-xs text-[#9A8575]">No photo</div>}
        </div>
        <div className="flex flex-col items-center lg:items-start">
          <button type="button" className={ghostBtn} onClick={() => fileRef.current?.click()} disabled={uploadPhoto.isPending || checkingFace}>
            {uploadPhoto.isPending || checkingFace ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {checkingFace ? "Checking photo…" : photoUrl ? "Replace photo" : "Upload photo"}
          </button>
          {photoUrl && (
            <button type="button" className="ml-2 text-sm text-[#805B58] underline" onClick={() => removePhoto.mutate()} disabled={removePhoto.isPending}>
              Remove
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={onPickPhoto} />
          <p className="mt-1 text-xs text-[#805B58]">Clear photo of your face (only you), JPEG, PNG or WebP, up to 10 MB. Required.</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-6">
        <Field className="sm:col-span-3" label="Full legal name"><input className={inputCls} {...lim("fullLegalName")} value={form.fullLegalName} onChange={set("fullLegalName")} /></Field>
        <Field className="sm:col-span-3" label="Public display name" hint="Shown on your public profile"><input className={inputCls} {...lim("displayName")} value={form.displayName} onChange={set("displayName")} /></Field>
        <Field className="sm:col-span-3" label="Email"><input type="email" className={inputCls} {...lim("email")} value={form.email} onChange={set("email")} /></Field>
        <Field className="sm:col-span-3" label="Phone"><input type="tel" className={inputCls} inputMode="numeric" maxLength={phoneMax} placeholder={form.country === "India" ? "10-digit mobile number" : ""} value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: onlyDigits(e.target.value).slice(0, phoneMax) }))} /></Field>
        <Field className="sm:col-span-2" label="Country">
          <SelectOrOther
            key="country"
            options={COUNTRIES}
            value={form.country}
            placeholder="Select country"
            onChange={(v) => setForm((f) => ({ ...f, country: v, phone: v === "India" ? f.phone.slice(0, 10) : f.phone, state: v === f.country ? f.state : "", city: v === f.country ? f.city : "" }))}
          />
        </Field>
        <Field className="sm:col-span-2" label="State">
          {form.country === "India" ? (
            <select className={inputCls} value={form.state} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value, city: "" }))}>
              <option value="">Select state</option>
              {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          ) : (
            <input className={inputCls} {...lim("state")} placeholder="State / region" disabled={!form.country} value={form.state} onChange={set("state")} />
          )}
        </Field>
        <Field className="sm:col-span-2" label="City">
          {form.country === "India" ? (
            <SelectOrOther key={form.state} options={citiesForState(form.state)} value={form.city} placeholder={form.state ? "Select city" : "Select state first"} disabled={!form.state} onChange={(v) => setForm((f) => ({ ...f, city: v }))} />
          ) : (
            <input className={inputCls} {...lim("city")} placeholder="City" disabled={!form.country} value={form.city} onChange={set("city")} />
          )}
        </Field>
        <Field className="sm:col-span-6" label="Short professional biography" hint={`${form.bio.length}/${FIELD_RULES.bio.max} characters`}><textarea className={inputCls} {...lim("bio")} rows={4} value={form.bio} onChange={set("bio")} /></Field>
      </div>
      </div>

      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" className={primaryBtn} onClick={next} disabled={update.isPending}>
          {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Next
        </button>
      </div>
    </div>
  );
}

// ── Step 2: Professional ─────────────────────────────────────────────────────

function StepProfessional({
  application,
  config,
  onNext,
  onBack,
}: {
  application: AstrologerApplication;
  config: { specialties: { id: string; key: string; label: string }[] };
  onNext: () => void;
  onBack: () => void;
}) {
  const update = useUpdateApplication();
  const setSpecialties = useSetSpecialties();
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Set<string>>(new Set(application.specialties.map((s) => s.id)));
  const [primary, setPrimary] = useState<string | null>(application.specialties.find((s) => s.isPrimary)?.id ?? null);
  const [languages, setLanguages] = useState<string[]>(application.languages);
  const [langInput, setLangInput] = useState("");
  const [showOtherLang, setShowOtherLang] = useState(application.languages.some((l) => !(LANGUAGE_OPTIONS as readonly string[]).includes(l)));

  const otherOption = config.specialties.find((s) => s.key === "other");
  const [customLabel, setCustomLabel] = useState(application.specialties.find((s) => s.key === "other")?.label ?? "");

  const [form, setForm] = useState({
    yearsOfExperience: application.yearsOfExperience?.toString() ?? "",
    educationBackground: application.educationBackground ?? "",
    certificationsText: application.certificationsText ?? "",
    professionalIntro: application.professionalIntro ?? "",
    consultationExperience: application.consultationExperience ?? "",
  });
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: applyRule(key, e.target.value) }));

  function toggleSpecialty(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        if (primary === id) setPrimary(null);
      } else {
        next.add(id);
        if (!primary) setPrimary(id);
      }
      return next;
    });
  }

  const customLanguages = languages.filter((l) => !(LANGUAGE_OPTIONS as readonly string[]).includes(l));
  function toggleLanguage(l: string) {
    setLanguages((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : ls.length < 10 ? [...ls, l] : ls));
  }

  function addLanguage() {
    const v = langInput.trim();
    if (v && languages.length < 10 && !languages.some((l) => l.toLowerCase() === v.toLowerCase())) setLanguages((l) => [...l, v]);
    setLangInput("");
  }

  async function next() {
    if (selected.size === 0) return setError("Select at least one specialty.");
    if (otherOption && selected.has(otherOption.id) && !customLabel.trim()) return setError("Describe your specialty for \"Other\".");
    if (languages.length === 0) return setError("Add at least one language.");
    if (!form.yearsOfExperience) return setError("Years of experience is required.");
    if (Number(form.yearsOfExperience) > 60) return setError("Years of experience must be between 0 and 60.");
    setError(null);
    await Promise.all([
      setSpecialties.mutateAsync(
        Array.from(selected).map((id) => ({
          specialtyOptionId: id,
          isPrimary: id === primary,
          customLabel: otherOption && id === otherOption.id ? customLabel.trim() : undefined,
        })),
      ),
      update.mutateAsync({ ...form, yearsOfExperience: Number(form.yearsOfExperience), languages }),
    ]);
    onNext();
  }

  return (
    <div className="space-y-5 rounded-2xl border border-[#54202e]/20 bg-[#FCEAE1]/60 p-6 sm:p-8">
      <Field label="Specialties" hint="Select all that apply, then mark one as primary">
        <div className="flex flex-wrap gap-2">
          {config.specialties.map((s) => (
            <label key={s.id} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${selected.has(s.id) ? "border-[#54202e] bg-[#54202e] text-[#FCEAE1]" : "border-[#54202e]/30 bg-[#FFF8F3] text-[#45232a]"}`}>
              <input type="checkbox" className="sr-only" checked={selected.has(s.id)} onChange={() => toggleSpecialty(s.id)} />
              {s.label}
            </label>
          ))}
        </div>
        {selected.size > 0 && (
          <div className="mt-2">
            <label className="text-xs text-[#805B58]">Primary specialty:</label>
            <select className={`${inputCls} mt-1`} value={primary ?? ""} onChange={(e) => setPrimary(e.target.value)}>
              {Array.from(selected).map((id) => (
                <option key={id} value={id}>{config.specialties.find((s) => s.id === id)?.label}</option>
              ))}
            </select>
          </div>
        )}
        {otherOption && selected.has(otherOption.id) && (
          <div className="mt-2">
            <label className="text-xs text-[#805B58]">Describe your specialty</label>
            <input
              className={`${inputCls} mt-1`}
              placeholder="e.g. KP Astrology"
              value={customLabel}
              maxLength={40}
              onChange={(e) => setCustomLabel(onlyPlace(e.target.value).slice(0, 40))}
            />
            <p className="mt-1 text-xs text-[#805B58]">Shown on your public profile in place of "Other".</p>
          </div>
        )}
      </Field>

      <Field label="Languages spoken" hint="Select all that you speak (up to 10)">
        <div className="flex flex-wrap gap-2">
          {LANGUAGE_OPTIONS.map((l) => (
            <label key={l} className={chipCls(languages.includes(l))}>
              <input type="checkbox" className="sr-only" checked={languages.includes(l)} onChange={() => toggleLanguage(l)} />
              {l}
            </label>
          ))}
          <label className={chipCls(showOtherLang)}>
            <input type="checkbox" className="sr-only" checked={showOtherLang} onChange={() => setShowOtherLang((v) => !v)} />
            Other
          </label>
        </div>
        {showOtherLang && (
          <div className="mt-2 flex gap-2">
            <input className={inputCls} maxLength={30} value={langInput} onChange={(e) => setLangInput(onlyName(e.target.value).slice(0, 30))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLanguage(); } }} placeholder="Type another language" />
            <button type="button" className={ghostBtn} onClick={addLanguage}><Plus className="h-4 w-4" /> Add</button>
          </div>
        )}
        {customLanguages.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {customLanguages.map((l) => (
              <li key={l} className="flex items-center gap-1 rounded-full bg-[#54202e]/10 px-3 py-1 text-sm text-[#54202e]">
                {l}
                <button type="button" aria-label={`Remove ${l}`} onClick={() => setLanguages((ls) => ls.filter((x) => x !== l))}><X className="h-3.5 w-3.5" /></button>
              </li>
            ))}
          </ul>
        )}
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Years of professional experience"><input type="text" className={inputCls} {...lim("yearsOfExperience")} placeholder="e.g. 5" value={form.yearsOfExperience} onChange={set("yearsOfExperience")} /></Field>
        <Field label="Education / training background"><input className={inputCls} {...lim("educationBackground")} value={form.educationBackground} onChange={set("educationBackground")} /></Field>
      </div>
      <Field label="Certifications (if any)" hint="Not required — explain your training below if you have no formal certificate"><input className={inputCls} {...lim("certificationsText")} value={form.certificationsText} onChange={set("certificationsText")} /></Field>
      <Field label="Professional introduction" hint={`${form.professionalIntro.length}/${FIELD_RULES.professionalIntro.max} characters`}><textarea className={inputCls} {...lim("professionalIntro")} rows={3} value={form.professionalIntro} onChange={set("professionalIntro")} /></Field>
      <Field label="Consultation experience" hint={`${form.consultationExperience.length}/${FIELD_RULES.consultationExperience.max} characters`}><textarea className={inputCls} {...lim("consultationExperience")} rows={3} value={form.consultationExperience} onChange={set("consultationExperience")} /></Field>

      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex justify-between gap-3">
        <button type="button" className={ghostBtn} onClick={onBack}>Back</button>
        <button type="button" className={primaryBtn} onClick={next} disabled={update.isPending || setSpecialties.isPending}>
          {update.isPending || setSpecialties.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Next
        </button>
      </div>
    </div>
  );
}

// ── Step 3: Documents ────────────────────────────────────────────────────────

const VERIFICATION_LABEL: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Pending review", cls: "bg-[#F6E7D2] text-[#8A5A12]" },
  UNDER_REVIEW: { label: "Under review", cls: "bg-[#F6E7D2] text-[#8A5A12]" },
  VERIFIED: { label: "Verified", cls: "bg-[#E3EBDD] text-[#3F5E3D]" },
  REJECTED: { label: "Rejected", cls: "bg-red-50 text-red-800" },
  RESUBMISSION_REQUIRED: { label: "Resubmission required", cls: "bg-red-50 text-red-800" },
};

const MAX_EXTRA_DOCUMENTS = 5;

/** Any number (up to 5) of additional supporting documents, beyond the fixed slots above. */
function ExtraDocuments({ application, acceptedMimeTypes }: { application: AstrologerApplication; acceptedMimeTypes: string[] }) {
  const upload = useUploadDocument();
  const removeDoc = useRemoveDocument();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const extras = application.documents.filter((d) => d.requirementId == null);
  const canAdd = application.status === "DRAFT" || application.status === "MORE_INFORMATION_REQUIRED";

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!acceptedMimeTypes.includes(file.type)) return setError("Please choose a PDF, JPG or PNG file.");
    if (file.size > 10 * 1024 * 1024) return setError("File must be 10 MB or smaller.");
    setError(null);
    upload.mutate({ file });
  }

  if (!canAdd && extras.length === 0) return null;
  return (
    <div className="space-y-2 rounded-xl border border-dashed border-[#54202e]/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium text-[#45232a]">Additional documents</p>
          <p className="text-xs text-[#805B58]">Want to add more? Upload up to {MAX_EXTRA_DOCUMENTS} more PDF, JPG or PNG files (10 MB each).</p>
        </div>
        {canAdd && (
          <>
            <input ref={fileRef} type="file" accept={acceptedMimeTypes.join(",")} className="sr-only" onChange={onPick} />
            <button type="button" className={ghostBtn} onClick={() => fileRef.current?.click()} disabled={upload.isPending || extras.length >= MAX_EXTRA_DOCUMENTS}>
              {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Add another document
            </button>
          </>
        )}
      </div>
      {extras.length > 0 && (
        <ul className="space-y-1 text-sm text-[#45232a]">
          {extras.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 rounded-lg bg-[#FFF8F3] px-3 py-2">
              <span className="truncate">{d.fileName}</span>
              <span className="flex shrink-0 items-center gap-3">
                <span className="text-xs text-[#805B58]">{VERIFICATION_LABEL[d.verificationStatus]?.label ?? d.verificationStatus}</span>
                {canAdd && (
                  <button type="button" aria-label={`Remove ${d.fileName}`} className="text-[#805B58] hover:text-red-700 disabled:opacity-50" disabled={removeDoc.isPending} onClick={() => removeDoc.mutate(d.id)}>
                    <X className="h-4 w-4" />
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

function DocumentSlot({ requirement, application }: { requirement: DocumentRequirement; application: AstrologerApplication }) {
  const upload = useUploadDocument();
  const removeDoc = useRemoveDocument();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const existing = application.documents.find((d) => d.requirementId === requirement.id);
  const canReplace = application.status === "DRAFT" || existing?.verificationStatus === "RESUBMISSION_REQUIRED" || !existing;

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!requirement.acceptedMimeTypes.includes(file.type)) {
      setError(`Accepted types: ${requirement.acceptedMimeTypes.join(", ")}`);
      return;
    }
    if (file.size > requirement.maxSizeMb * 1024 * 1024) {
      setError(`File must be ${requirement.maxSizeMb} MB or smaller.`);
      return;
    }
    setError(null);
    upload.mutate({ file, requirementId: requirement.id });
  }

  const status = existing ? VERIFICATION_LABEL[existing.verificationStatus] : null;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-[#54202e]/20 bg-[#FFF8F3] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-medium text-[#45232a]">{requirement.label}{requirement.isRequired && <span className="ml-1 text-red-700">*</span>}</p>
        {existing ? (
          <p className="mt-0.5 truncate text-sm text-[#805B58]">{existing.fileName} (v{existing.version})</p>
        ) : (
          <p className="mt-0.5 text-sm text-[#9A8575]">No file uploaded yet</p>
        )}
        {existing?.rejectionReason && <p className="mt-0.5 text-sm text-red-700">{existing.rejectionReason}</p>}
        {error && <p className="mt-0.5 text-sm text-red-700">{error}</p>}
      </div>
      <div className="flex items-center gap-2">
        {status && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${status.cls}`}>{status.label}</span>}
        <button
          type="button"
          className={ghostBtn}
          disabled={!canReplace || upload.isPending}
          title={canReplace ? undefined : "Can be replaced only while in draft or after a resubmission request"}
          onClick={() => fileRef.current?.click()}
        >
          {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {existing ? "Replace" : "Upload"}
        </button>
        {existing && !requirement.isRequired && (application.status === "DRAFT" || application.status === "MORE_INFORMATION_REQUIRED") && (
          <button type="button" className={ghostBtn} disabled={removeDoc.isPending} onClick={() => removeDoc.mutate(existing.id)} aria-label={`Remove ${existing.fileName}`}>
            {removeDoc.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />} Remove
          </button>
        )}
        <input ref={fileRef} type="file" accept={requirement.acceptedMimeTypes.join(",")} className="sr-only" onChange={onPick} />
      </div>
    </div>
  );
}

function StepDocuments({
  application,
  config,
  onNext,
  onBack,
}: {
  application: AstrologerApplication;
  config: { documentRequirements: DocumentRequirement[] };
  onNext: () => void;
  onBack: () => void;
}) {
  const groups = useMemo(() => {
    const map = new Map<string, DocumentRequirement[]>();
    for (const r of config.documentRequirements) {
      if (!map.has(r.group)) map.set(r.group, []);
      map.get(r.group)!.push(r);
    }
    return Array.from(map.entries());
  }, [config.documentRequirements]);

  const [choice, setChoice] = useState<Record<string, string>>({});
  const [docError, setDocError] = useState<string | null>(null);

  const missing = groups.filter(([, options]) => options.some((o) => o.isRequired) && !options.some((o) => application.documents.some((d) => d.requirementId === o.id)));

  function handleNext() {
    if (missing.length > 0) {
      setDocError(`Please upload your ${missing.map(([, o]) => o.find((x) => x.isRequired)!.label).join(", ")} to continue.`);
      return;
    }
    setDocError(null);
    onNext();
  }

  return (
    <div className="space-y-5 rounded-2xl border border-[#54202e]/20 bg-[#FCEAE1]/60 p-6 sm:p-8">
      <p className="text-sm text-[#805B58]">
        Your Aadhaar card is required (PDF, JPG or PNG). An experience letter and other supporting documents are optional
        but help us verify you faster.
      </p>
      {groups.map(([group, options]) => {
        if (options.length === 1) return <DocumentSlot key={options[0].id} requirement={options[0]} application={application} />;
        const existingChoiceId =
          choice[group] ?? options.find((o) => application.documents.some((d) => d.requirementId === o.id))?.id ?? options[0].id;
        const chosen = options.find((o) => o.id === existingChoiceId)!;
        return (
          <div key={group} className="space-y-2">
            <label className="text-sm font-medium text-[#54202e]">Government identity document (choose one)</label>
            <select className={inputCls} value={existingChoiceId} onChange={(e) => setChoice((c) => ({ ...c, [group]: e.target.value }))}>
              {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
            <DocumentSlot requirement={chosen} application={application} />
          </div>
        );
      })}

      <ExtraDocuments application={application} acceptedMimeTypes={config.documentRequirements[0]?.acceptedMimeTypes ?? ["application/pdf", "image/jpeg", "image/png"]} />

      {docError && missing.length > 0 && <p className="text-sm text-red-700">{docError}</p>}
      <div className="flex justify-between gap-3">
        <button type="button" className={ghostBtn} onClick={onBack}>Back</button>
        <button type="button" className={primaryBtn} onClick={handleNext}>Next</button>
      </div>
    </div>
  );
}

// ── Step 4: Review & Submit ─────────────────────────────────────────────────

function StepReview({ application, onBack }: { application: AstrologerApplication; onBack: () => void }) {
  const acceptAgreements = useAcceptAgreements();
  const submit = useSubmitApplication();
  const withdraw = useWithdrawApplication();
  const [checked, setChecked] = useState<Set<string>>(new Set(application.agreements.map((a) => a.agreementType)));
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit() {
    setFormError(null);
    try {
      if (checked.size < ALL_AGREEMENT_TYPES.length) {
        setFormError("Please accept all four agreements before submitting.");
        return;
      }
      await acceptAgreements.mutateAsync(Array.from(checked) as AgreementType[]);
      await submit.mutateAsync();
    } catch (e) {
      setFormError(e instanceof AuthApiError || e instanceof Error ? e.message : "Could not submit your application.");
    }
  }

  return (
    <div className="space-y-5 rounded-2xl border border-[#54202e]/20 bg-[#FCEAE1]/60 p-6 sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Review k="Full legal name" v={application.fullLegalName} />
        <Review k="Display name" v={application.displayName} />
        <Review k="Email" v={application.email} />
        <Review k="Phone" v={application.phone} />
        <Review k="City / State / Country" v={[application.city, application.state, application.country].filter(Boolean).join(", ")} />
        <Review k="Experience" v={application.yearsOfExperience != null ? `${application.yearsOfExperience} years` : null} />
        <Review k="Specialties" v={application.specialties.map((s) => s.label).join(", ")} />
        <Review k="Languages" v={application.languages.join(", ")} />
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#B96F58]">Documents</p>
        <ul className="mt-1 space-y-1 text-[#45232a]">
          {application.documents.length === 0 && <li className="text-[#9A8575]">No documents uploaded</li>}
          {application.documents.map((d) => <li key={d.id}>{d.fileName} — {VERIFICATION_LABEL[d.verificationStatus]?.label ?? d.verificationStatus}</li>)}
        </ul>
      </div>

      <div className="space-y-2 rounded-xl border border-[#54202e]/20 bg-[#FFF8F3] p-4">
        <p className="font-medium text-[#45232a]">Agreements</p>
        {ALL_AGREEMENT_TYPES.map((type) => (
          <label key={type} className="flex items-start gap-2 text-sm text-[#805B58]">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#54202e]"
              checked={checked.has(type)}
              onChange={() => setChecked((prev) => { const next = new Set(prev); if (next.has(type)) next.delete(type); else next.add(type); return next; })}
            />
            I accept the {AGREEMENT_LABELS[type]}
          </label>
        ))}
      </div>

      {formError && <p className="text-sm text-red-700">{formError}</p>}

      <div className="flex flex-wrap justify-between gap-3">
        <div className="flex gap-3">
          <button type="button" className={ghostBtn} onClick={onBack}>Back</button>
          <button
            type="button"
            className="text-sm text-[#805B58] underline"
            onClick={() => { if (window.confirm("Withdraw this application? You can start a new one afterward.")) withdraw.mutate(); }}
            disabled={withdraw.isPending}
          >
            Withdraw application
          </button>
        </div>
        <button type="button" className={primaryBtn} onClick={handleSubmit} disabled={submit.isPending || acceptAgreements.isPending}>
          {submit.isPending || acceptAgreements.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Submit application
        </button>
      </div>
    </div>
  );
}

function Review({ k, v }: { k: string; v: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wider text-[#B96F58]">{k}</dt>
      <dd className="mt-0.5 text-sm text-[#45232a]">{v || "—"}</dd>
    </div>
  );
}

// ── Non-editable status view (submitted/under review/approved/rejected/...) ──

function SubmittedStatusView({ application }: { application: AstrologerApplication }) {
  const withdraw = useWithdrawApplication();
  const canWithdraw = ["SUBMITTED", "UNDER_REVIEW", "INTERVIEW_PENDING", "MORE_INFORMATION_REQUIRED"].includes(application.status);
  return (
    <section className="mx-auto w-full max-w-2xl px-4 pb-16 pt-10 sm:px-6">
      <h1 className="font-home-serif text-3xl font-semibold text-[#54202e]">Astrologer Application</h1>
      <div className="mt-6 rounded-2xl border border-[#54202e]/20 bg-[#FCEAE1]/60 p-6">
        <p className="text-sm text-[#805B58]">Current status</p>
        <p className="mt-1 text-2xl font-semibold text-[#45232a]">{STATUS_LABELS[application.status]}</p>
        {application.timeline.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-[#54202e]/15 pt-4 text-sm text-[#805B58]">
            {application.timeline.slice().reverse().map((t, i) => (
              <li key={i}>
                <span className="font-medium text-[#45232a]">{STATUS_LABELS[t.toStatus]}</span> — {new Date(t.at).toLocaleString()}
                {t.reason && <span className="block text-[#805B58]">{t.reason}</span>}
              </li>
            ))}
          </ul>
        )}
        {application.documents.some((d) => d.verificationStatus === "RESUBMISSION_REQUIRED") && (
          <p className="mt-4 text-sm text-red-700">One or more documents need resubmission. Contact support or wait for the wizard to reopen that step.</p>
        )}
        {canWithdraw && (
          <button
            type="button"
            className="mt-5 text-sm text-[#805B58] underline"
            onClick={() => { if (window.confirm("Withdraw this application?")) withdraw.mutate(); }}
            disabled={withdraw.isPending}
          >
            Withdraw application
          </button>
        )}
      </div>
      <Link to="/dashboard" className="mt-5 inline-block text-sm font-semibold text-[#54202e] underline">Back to dashboard</Link>
    </section>
  );
}
