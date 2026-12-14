import { useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { Baby } from "lucide-react";
import LocationPicker from "@/features/ratna/LocationPicker";
import type { PlaceResult } from "@/features/ratna/types";
import type { NamePreference } from "./types";
import { cleanNameInput, localToday } from "@/lib/inputRules";

export interface BabyNameFormValues {
  preferredName: string;
  dateOfBirth: string;
  timeOfBirth: string;
  timeApproximate: boolean;
  place: PlaceResult;
  preference: NamePreference;
}

const PREFS: { value: NamePreference; label: string }[] = [
  { value: "boy", label: "babyName.form.prefBoy" },
  { value: "girl", label: "babyName.form.prefGirl" },
  { value: "neutral", label: "babyName.form.prefNeutral" },
  { value: "all", label: "babyName.form.prefAll" },
];

const input = "w-full rounded-xl border border-[#54202e]/25 bg-[#FFF8F3] px-4 py-2.5 text-[16px] text-[#45232a] outline-none focus:border-[#54202e]";
const label = "mb-1.5 block text-[14px] font-bold text-[#54202e]";
const NAME_RE = /^[A-Za-z][A-Za-z .'’-]{1,59}$/;

export const todayIso = () => localToday(); // local date: UTC would still be "yesterday" in India before 5:30 am

/** Every required field is validated here; nothing is assumed (no default time, no default place). */
export function validateBabyForm(v: { preferredName: string; dateOfBirth: string; timeOfBirth: string; place: PlaceResult | null }, today = todayIso()): Record<string, string> {
  const e: Record<string, string> = {};
  if (v.preferredName.trim() && !NAME_RE.test(v.preferredName.trim())) e.preferredName = i18n.t("babyName.error.nameFormat");
  if (!v.dateOfBirth) e.dateOfBirth = i18n.t("babyName.error.dobMissing");
  else if (v.dateOfBirth > today) e.dateOfBirth = i18n.t("babyName.error.dobFuture");
  else if (v.dateOfBirth < "1900-01-01") e.dateOfBirth = i18n.t("babyName.error.dobOld");
  if (!v.timeOfBirth) e.timeOfBirth = i18n.t("babyName.error.tobMissing");
  if (!v.place) e.place = i18n.t("babyName.error.placeMissing");
  return e;
}

export default function BabyNameForm({ onSubmit, busy, serverError }: { onSubmit: (v: BabyNameFormValues) => void; busy: boolean; serverError?: string }) {
  const { t } = useTranslation();
  const [preferredName, setPreferredName] = useState("");
  const [dateOfBirth, setDob] = useState("");
  const [timeOfBirth, setTime] = useState("");
  const [timeApproximate, setApprox] = useState(false);
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [preference, setPreference] = useState<NamePreference>("all");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validateBabyForm({ preferredName, dateOfBirth, timeOfBirth, place });
    setErrors(e);
    if (Object.keys(e).length || !place) return;
    onSubmit({ preferredName: preferredName.trim(), dateOfBirth, timeOfBirth, timeApproximate, place, preference });
  };

  const err = (k: string) => errors[k] && <p role="alert" id={`baby-${k}-err`} className="mt-1.5 text-sm text-[#9B2C1D]">⚠ {errors[k]}</p>;

  return (
    <form id="baby-form" onSubmit={submit} noValidate className="mx-auto w-full max-w-[720px] rounded-3xl border border-[#54202e]/20 bg-[#FCEAE1] p-5 shadow-[0_14px_40px_-24px_rgba(84,32,46,0.45)] sm:p-6 lg:max-w-none">
      <div className="mb-4 flex items-center justify-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#54202e] text-[#D9A38F]"><Baby size={20} aria-hidden="true" /></span>
        <h2 className="t-h2 text-[#45232a]">{t("babyName.form.title")}</h2>
      </div>

      {serverError && <div role="alert" className="mb-4 rounded-xl border border-[#9B2C1D]/30 bg-[#9B2C1D]/5 px-4 py-3 text-center text-sm text-[#9B2C1D]">⚠ {serverError}</div>}

      <div className="mb-4">
        <label htmlFor="baby-name" className={label}>{t("babyName.form.preferredName")} <span className="font-normal opacity-60">({t("common.optional")})</span></label>
        <input id="baby-name" className={input} maxLength={60} value={preferredName} onChange={(e) => setPreferredName(cleanNameInput(e.target.value, { latinOnly: true }))} placeholder={t("babyName.form.preferredPlaceholder")} aria-invalid={!!errors.preferredName} aria-describedby={errors.preferredName ? "baby-preferredName-err" : undefined} autoComplete="off" />
        {err("preferredName")}
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="baby-dob" className={label}>{t("common.dateOfBirth")} *</label>
          <input id="baby-dob" type="date" min="1900-01-01" max={todayIso()} className={input} value={dateOfBirth} onChange={(e) => setDob(e.target.value)} aria-invalid={!!errors.dateOfBirth} aria-describedby={errors.dateOfBirth ? "baby-dateOfBirth-err" : undefined} />
          {err("dateOfBirth")}
        </div>
        <div>
          <label htmlFor="baby-tob" className={label}>{t("babyName.form.exactTime")} *</label>
          <input id="baby-tob" type="time" className={input} value={timeOfBirth} onChange={(e) => setTime(e.target.value)} aria-invalid={!!errors.timeOfBirth} aria-describedby={errors.timeOfBirth ? "baby-timeOfBirth-err" : undefined} />
          {err("timeOfBirth")}
        </div>
      </div>

      <label className="mb-4 flex cursor-pointer items-start gap-2.5 text-sm text-[#805B58]">
        <input type="checkbox" checked={timeApproximate} onChange={(e) => setApprox(e.target.checked)} className="mt-1 h-4 w-4 accent-[#54202e]" />
        <span>{t("babyName.form.approx")}</span>
      </label>

      <div className="mb-4">
        <span id="baby-place-label" className={label}>{t("common.placeOfBirth")} *</span>
        <LocationPicker value={place} onSelect={setPlace} error={errors.place} />
        {errors.place && !place && <p role="alert" className="mt-1.5 text-sm text-[#9B2C1D]">⚠ {errors.place}</p>}
      </div>

      <fieldset className="mb-5">
        <legend className={label}>{t("babyName.form.namePreference")}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PREFS.map((p) => (
            <label key={p.value} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-2.5 text-[15px] ${preference === p.value ? "border-[#54202e] bg-[#54202e]/10 font-semibold text-[#45232a]" : "border-[#54202e]/20 text-[#805B58]"}`}>
              <input type="radio" name="baby-pref" value={p.value} checked={preference === p.value} onChange={() => setPreference(p.value)} className="h-4 w-4 accent-[#54202e]" />
              {t(p.label)}
            </label>
          ))}
        </div>
      </fieldset>

      <button type="submit" disabled={busy} className="w-full rounded-full bg-[#54202e] px-6 py-3.5 text-[15px] font-extrabold uppercase tracking-wider text-[#FCEAE1] shadow-[0_0_30px_rgba(84,32,46,0.35)] disabled:opacity-60">
        {busy ? t("common.calculating") : `✦ ${t("babyName.form.submit")} ✦`}
      </button>
    </form>
  );
}
