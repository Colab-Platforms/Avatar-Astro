import { useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { usePrefill } from "@/features/profile/usePrefill";
import { toPlaceResult, type ProfileNeed } from "@/features/profile/profile";
import LocationPicker from "@/features/ratna/LocationPicker";
import type { PlaceResult } from "@/features/ratna/types";
import { parseRegistration, SCOPE_LABEL, type Scope } from "./registration";
import { VEHICLE_TYPE_LABEL, type Mode, type VehicleType } from "./types";
import { cleanNameInput, localToday } from "@/lib/inputRules";

export interface VehicleFormValues {
  name: string;
  dateOfBirth: string;
  timeOfBirth: string;
  place: PlaceResult;
  vehicleType: VehicleType;
  mode: Mode;
  scope: Scope;
  existing: string;
  compare: string[];
  preferred: string;
  range: { min: number; max: number } | null;
}

const MODES: { value: Mode; label: string }[] = [
  { value: "find", label: "vehicle.form.modeFind" },
  { value: "check", label: "vehicle.form.modeCheck" },
  { value: "compare", label: "vehicle.form.modeCompare" },
];

const input = "w-full rounded-xl border border-[#54202e]/30 bg-[#FFF8F3] min-h-[40px] px-3 py-1.5 text-sm text-[#45232a] outline-none transition-colors placeholder:text-[#A17D75] focus:border-[#54202e] focus:ring-2 focus:ring-[#B96F58]/35 aria-[invalid=true]:border-[#9B2C1D]";
const label = "mb-1 block text-[13px] font-semibold text-[#54202e]";
const NAME_RE = /^[A-Za-z][A-Za-z .'’-]{1,59}$/;
export const todayIso = () => localToday(); // local date: UTC would still be "yesterday" in India before 5:30 am

export interface FormState {
  name: string; dateOfBirth: string; timeOfBirth: string; place: PlaceResult | null; mode: Mode;
  existing: string; compare: string[]; preferred: string; rangeMin: string; rangeMax: string;
}

/** Every required field is validated here; nothing is assumed (no default time, no default place). */
export function validateVehicleForm(v: FormState, today = todayIso()): Record<string, string> {
  const e: Record<string, string> = {};
  if (v.name.trim() && !NAME_RE.test(v.name.trim())) e.name = i18n.t("babyName.error.nameFormat");
  if (!v.dateOfBirth) e.dateOfBirth = i18n.t("vehicle.error.dobMissing");
  else if (v.dateOfBirth > today) e.dateOfBirth = i18n.t("babyName.error.dobFuture");
  else if (v.dateOfBirth < "1900-01-01") e.dateOfBirth = i18n.t("babyName.error.dobOld");
  if (!v.timeOfBirth) e.timeOfBirth = i18n.t("vehicle.error.tobMissing");
  if (!v.place) e.place = i18n.t("vehicle.error.placeMissing");

  if (v.mode === "check") {
    const r = parseRegistration(v.existing);
    if (!r.ok) e.existing = r.error;
  }
  if (v.mode === "compare") {
    const filled = v.compare.map((c) => c.trim()).filter(Boolean);
    const bad = filled.map((c) => parseRegistration(c)).find((r) => !r.ok);
    if (filled.length < 2) e.compare = i18n.t("vehicle.error.compareMin");
    else if (bad && !bad.ok) e.compare = bad.error;
  }
  if (v.preferred.trim()) {
    if (!/^\d{1,4}$/.test(v.preferred.trim()) || Number(v.preferred) === 0) e.preferred = i18n.t("vehicle.error.preferred");
  }
  if (v.rangeMin.trim() || v.rangeMax.trim()) {
    const lo = Number(v.rangeMin);
    const hi = Number(v.rangeMax);
    if (!/^\d{1,4}$/.test(v.rangeMin.trim()) || !/^\d{1,4}$/.test(v.rangeMax.trim()) || lo < 1 || hi > 9999) e.range = "Please enter both ends of the range, between 1 and 9999.";
    else if (lo > hi) e.range = "The first number of the range must not be larger than the second.";
  }
  return e;
}

const PROFILE_NEEDS: readonly ProfileNeed[] = ["name", "dateOfBirth", "birthTime", "birthPlace"];

export default function VehicleForm({ onSubmit, busy, serverError }: { onSubmit: (v: VehicleFormValues) => void; busy: boolean; serverError?: string }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [dateOfBirth, setDob] = useState("");
  const [timeOfBirth, setTime] = useState("");
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [vehicleType, setVehicleType] = useState<VehicleType>("four-wheeler");
  const [mode, setMode] = useState<Mode>("find");
  const [scope, setScope] = useState<Scope>("number");
  const [existing, setExisting] = useState("");
  const [compare, setCompare] = useState<string[]>(["", "", ""]);
  const [preferred, setPreferred] = useState("");
  const [rangeMin, setRangeMin] = useState("");
  const [rangeMax, setRangeMax] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Saved details fill the empty fields; anything typed or restored is left alone.
  const { saveNew } = usePrefill(PROFILE_NEEDS, (p) => {
    if (p.fullName && p.fullName.length <= 60) setName((v) => v || p.fullName);
    if (p.dateOfBirth) setDob((v) => v || p.dateOfBirth!);
    if (p.birthTime) setTime((v) => v || p.birthTime!);
    if (p.birthPlace) setPlace((v) => v ?? toPlaceResult(p.birthPlace));
  });

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validateVehicleForm({ name, dateOfBirth, timeOfBirth, place, mode, existing, compare, preferred, rangeMin, rangeMax });
    setErrors(e);
    if (Object.keys(e).length || !place) return;
    const hasRange = rangeMin.trim() && rangeMax.trim();
    saveNew({ fullName: name, gender: "", dateOfBirth, birthTime: timeOfBirth, birthTimeUnknown: false, birthPlace: place });
    onSubmit({
      name: name.trim(), dateOfBirth, timeOfBirth, place, vehicleType, mode, scope,
      existing: existing.trim(),
      compare: compare.map((c) => c.trim()).filter(Boolean),
      preferred: preferred.trim() ? preferred.trim().padStart(4, "0") : "",
      range: hasRange ? { min: Number(rangeMin), max: Number(rangeMax) } : null,
    });
  };

  const err = (k: string) => errors[k] && <p role="alert" className="mt-1.5 text-sm text-[#9B2C1D]">⚠ {errors[k]}</p>;
  const chip = (active: boolean) => `flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[13px] leading-tight transition-colors focus-within:ring-2 focus-within:ring-[#B96F58]/40 ${active ? "border-[#54202e] bg-[#54202e]/10 font-semibold text-[#45232a]" : "border-[#54202e]/20 bg-[#FFF8F3]/60 text-[#805B58] hover:border-[#54202e]/45"}`;

  return (
    <form id="vehicle-form" onSubmit={submit} noValidate className="w-full">
      {serverError && <div role="alert" className="mb-4 rounded-xl border border-[#9B2C1D]/30 bg-[#9B2C1D]/5 px-4 py-3 text-center text-sm text-[#9B2C1D]">⚠ {serverError}</div>}

      <div className="grid gap-5 lg:grid-cols-2 lg:gap-0">
        <fieldset className="lg:pr-7">
          <legend className="mb-3 text-base font-semibold leading-tight tracking-[0.01em] text-[#54202E]" style={{ fontFamily: "Cinzel, Georgia, serif" }}>Your Details</legend>
          <div className="mb-3">
          <div>
            <label htmlFor="veh-name" className={label}>{t("vehicle.form.fullName")} <span className="font-normal opacity-60">({t("common.optional")})</span></label>
            <input id="veh-name" className={input} maxLength={60} value={name} onChange={(e) => setName(cleanNameInput(e.target.value, { latinOnly: true }))} placeholder={t("vehicle.form.namePlaceholder")} autoComplete="name" aria-invalid={!!errors.name} />
            {err("name")}
          </div>
          </div>
          <div className="mb-3 grid grid-cols-1 items-end gap-3 min-[380px]:grid-cols-2">
            <div>
              <label htmlFor="veh-dob" className={label}>{t("common.dateOfBirth")} *</label>
              <input id="veh-dob" type="date" min="1900-01-01" max={todayIso()} className={input} value={dateOfBirth} onChange={(e) => setDob(e.target.value)} aria-invalid={!!errors.dateOfBirth} />
              {err("dateOfBirth")}
            </div>
            <div>
              <label htmlFor="veh-tob" className={label}>{t("babyName.form.exactTime")} *</label>
              <input id="veh-tob" type="time" className={input} value={timeOfBirth} onChange={(e) => setTime(e.target.value)} aria-invalid={!!errors.timeOfBirth} />
              {err("timeOfBirth")}
            </div>
          </div>
          <div>
          <div>
            <span className={label}>{t("common.placeOfBirth")} *</span>
            <LocationPicker value={place} onSelect={setPlace} error={errors.place} />
            {errors.place && !place && <p role="alert" className="mt-1.5 text-sm text-[#9B2C1D]">⚠ {errors.place}</p>}
          </div>
          </div>
        </fieldset>

        <div className="lg:border-l lg:border-[#EBCBBE] lg:pl-7">
          <fieldset>
            <legend className="mb-3 text-base font-semibold leading-tight tracking-[0.01em] text-[#54202E]" style={{ fontFamily: "Cinzel, Georgia, serif" }}>Your Vehicle Preferences</legend>
            <div className="mb-3">
              <span className={label}>{t("vehicle.form.vehicleType")}</span>
              <div role="radiogroup" aria-label={t("vehicle.form.vehicleType")} className="grid grid-cols-2 gap-2">
                {(Object.keys(VEHICLE_TYPE_LABEL) as VehicleType[]).map((t) => (
                  <label key={t} className={chip(vehicleType === t)}>
                    <input type="radio" name="veh-type" value={t} checked={vehicleType === t} onChange={() => setVehicleType(t)} className="h-4 w-4 accent-[#54202e]" />
                    {VEHICLE_TYPE_LABEL[t]}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-[11.5px] leading-snug text-[#805B58]">{t("vehicle.form.vehicleTypeNote")}</p>
            </div>

            <div className="mb-3">
              <span className={label}>{t("vehicle.form.whatToDo")}</span>
              <div role="radiogroup" aria-label={t("vehicle.form.whatToDo")} className="grid grid-cols-1 gap-2">
                {MODES.map((m) => (
                  <label key={m.value} className={chip(mode === m.value)}>
                    <input type="radio" name="veh-mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} className="h-4 w-4 accent-[#54202e]" />
                    {t(m.label)}
                  </label>
                ))}
              </div>
            </div>

            {mode === "check" && (
              <div className="mb-3">
                <label htmlFor="veh-existing" className={label}>{t("vehicle.form.existingNumber")} *</label>
                <input id="veh-existing" className={input} maxLength={20} value={existing} onChange={(e) => setExisting(e.target.value)} placeholder={t("vehicle.form.existingPlaceholder")} autoCapitalize="characters" aria-invalid={!!errors.existing} />
                {err("existing")}
              </div>
            )}

            {mode === "compare" && (
              <div className="mb-3">
                <span className={label}>{t("vehicle.form.numbersToCompare")} * <span className="font-normal opacity-60">({t("vehicle.form.twoOrThree")})</span></span>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {compare.map((c, i) => (
                    <div key={i}>
                      <label htmlFor={`veh-cmp-${i}`} className="sr-only">{t("vehicle.form.numberN", { n: i + 1 })}</label>
                      <input id={`veh-cmp-${i}`} className={input} maxLength={20} value={c} onChange={(e) => setCompare((cur) => cur.map((x, j) => (j === i ? e.target.value : x)))} placeholder={["0007", "0021", "0786"][i]} />
                    </div>
                  ))}
                </div>
                {err("compare")}
              </div>
            )}

            {mode !== "compare" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="veh-pref" className={label}>{t("vehicle.form.preferredNumber")} <span className="font-normal opacity-60">({t("common.optional")})</span></label>
                  <input id="veh-pref" inputMode="numeric" className={input} maxLength={4} value={preferred} onChange={(e) => setPreferred(e.target.value.replace(/\D/g, ""))} placeholder={t("vehicle.form.preferredPlaceholder")} aria-invalid={!!errors.preferred} />
                  {err("preferred")}
                </div>
                <div>
                  <span className={label}>{t("vehicle.form.preferredRange")} <span className="font-normal opacity-60">({t("common.optional")})</span></span>
                  <div className="flex items-center gap-2">
                    <label htmlFor="veh-min" className="sr-only">{t("vehicle.form.rangeFrom")}</label>
                    <input id="veh-min" inputMode="numeric" className={input} maxLength={4} value={rangeMin} onChange={(e) => setRangeMin(e.target.value.replace(/\D/g, ""))} placeholder="0001" />
                    <span aria-hidden="true">{t("vehicle.form.rangeTo")}</span>
                    <label htmlFor="veh-max" className="sr-only">{t("vehicle.form.rangeToLabel")}</label>
                    <input id="veh-max" inputMode="numeric" className={input} maxLength={4} value={rangeMax} onChange={(e) => setRangeMax(e.target.value.replace(/\D/g, ""))} placeholder="9999" />
                  </div>
                  {err("range")}
                </div>
              </div>
            )}
          </fieldset>
            <details className="mt-1 rounded-lg border border-[#54202e]/20 bg-white/50 px-3 py-2 text-sm">
              <summary className="cursor-pointer text-[13px] font-semibold text-[#54202e]">{t("vehicle.form.whichDigits")}</summary>
              <div role="radiogroup" aria-label={t("vehicle.form.digitsToEvaluate")} className="mt-3 grid gap-2">
                {(Object.keys(SCOPE_LABEL) as Scope[]).map((s) => (
                  <label key={s} className={chip(scope === s)}>
                    <input type="radio" name="veh-scope" value={s} checked={scope === s} onChange={() => setScope(s)} className="h-4 w-4 accent-[#54202e]" />
                    {SCOPE_LABEL[s]}{s === "number" ? " (default)" : ""}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-[#805B58]">{t("vehicle.form.digitsNote")}</p>
            </details>
        </div>
      </div>

      <button type="submit" disabled={busy} className="mx-auto mt-5 flex w-full max-w-sm items-center justify-center rounded-full bg-[#54202e] px-6 py-2.5 text-sm font-semibold tracking-wide text-[#FCEAE1] shadow-[0_8px_22px_rgba(84,32,46,0.3)] transition hover:bg-[#722E40] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] focus-visible:ring-offset-2 disabled:opacity-60">
        {busy ? t("common.calculating") : "Calculate My Lucky Number"}
      </button>
    </form>
  );
}
