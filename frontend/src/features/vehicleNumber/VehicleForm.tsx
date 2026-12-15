import { useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { Bike, Car, CalendarCheck, GitCompareArrows, MoreHorizontal, Search, Truck, type LucideIcon } from "lucide-react";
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

const input = "w-full rounded-xl border border-[#54202e]/25 bg-[#FFF8F3] px-3.5 py-2 text-[15px] text-[#45232a] outline-none transition-colors focus:border-[#B96F58] focus:ring-2 focus:ring-[#B96F58]/25";
const label = "mb-1 block text-[13px] font-bold text-[#54202e]";
const VEHICLE_ICON: Record<VehicleType, LucideIcon> = { "two-wheeler": Bike, "four-wheeler": Car, commercial: Truck, other: MoreHorizontal };
const MODE_ICON: Record<Mode, LucideIcon> = { find: Search, check: CalendarCheck, compare: GitCompareArrows };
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

  const err = (k: string) => errors[k] && <p role="alert" className="mt-1 text-[13px] text-[#9B2C1D]">{errors[k]}</p>;
  // Selectable card: the real radio stays in the DOM (visually hidden) so keyboard, screen readers and labels work as before.
  const card = (active: boolean, extra = "") => `group relative flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-[14px] leading-tight transition-all focus-within:ring-2 focus-within:ring-[#B96F58]/50 ${active ? "border-[#B96F58] bg-gradient-to-br from-[#FFF1E6] to-[#F7DCC8] font-semibold text-[#45232a] shadow-[0_2px_10px_-4px_rgba(185,111,88,0.7)]" : "border-[#54202e]/20 bg-[#FFFDF9] text-[#805B58] hover:border-[#B96F58]/60 hover:bg-[#FFF5EC]"} ${extra}`;
  const panel = "rounded-2xl border border-[#54202e]/15 bg-white/60 p-3.5 shadow-[0_6px_18px_-14px_rgba(84,32,46,0.5)]";
  const legend = "mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#8E4F43]";
  const num = (n: string) => <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-[#54202e] text-[10px] text-[#F4CDB8]">{n}</span>;

  return (
    <form id="vehicle-form" onSubmit={submit} noValidate className="mx-auto w-full max-w-[1150px] rounded-3xl border border-[#54202e]/20 bg-gradient-to-b from-[#FFFAF4] to-[#FBEEE2] p-3.5 shadow-[0_18px_40px_-26px_rgba(84,32,46,0.55)] sm:p-5">
      <h2 className="sr-only">{t("vehicle.form.title")}</h2>
      {serverError && <div role="alert" className="mb-3 rounded-xl border border-[#9B2C1D]/30 bg-[#9B2C1D]/5 px-4 py-2 text-center text-sm text-[#9B2C1D]">{serverError}</div>}

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2 lg:items-stretch">
        <div className="contents lg:flex lg:flex-col lg:gap-3.5">
        <fieldset className={`${panel} [&_.ratna-input]:!py-2 [&_.ratna-input]:!text-[15px] order-1 lg:order-none`}>
          <legend className="sr-only">{t("vehicle.form.aboutYou")}</legend>
          <p className={legend} aria-hidden="true">{num("1")} {t("vehicle.form.birthDetails", { defaultValue: "Your Birth Details" })}</p>
          <div className="mb-2.5">
            <label htmlFor="veh-name" className={label}>{t("vehicle.form.fullName")} <span className="font-normal opacity-60">({t("common.optional")})</span></label>
            <input id="veh-name" className={input} maxLength={60} value={name} onChange={(e) => setName(cleanNameInput(e.target.value, { latinOnly: true }))} placeholder={t("vehicle.form.namePlaceholder")} autoComplete="name" aria-invalid={!!errors.name} />
            {err("name")}
          </div>
          <div className="mb-2.5 grid grid-cols-2 gap-3">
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
            <span className={label}>{t("common.placeOfBirth")} *</span>
            <LocationPicker value={place} onSelect={setPlace} />
            {errors.place && !place && <p role="alert" className="mt-1 text-[13px] text-[#9B2C1D]">{errors.place}</p>}
          </div>
        </fieldset>
          <fieldset className={`${panel} order-4 lg:order-none lg:flex-1`}>
            <legend className="sr-only">{t("vehicle.form.preferredNumber")}</legend>
            <p className={legend} aria-hidden="true">{num("4")} {t("vehicle.form.numberPrefs", { defaultValue: "Number Preferences" })}</p>

            {mode === "check" && (
              <div className="mb-2.5 max-w-md">
                <label htmlFor="veh-existing" className={label}>{t("vehicle.form.existingNumber")} *</label>
                <input id="veh-existing" className={input} maxLength={20} value={existing} onChange={(e) => setExisting(e.target.value)} placeholder={t("vehicle.form.existingPlaceholder")} autoCapitalize="characters" aria-invalid={!!errors.existing} />
                {err("existing")}
              </div>
            )}

            {mode === "compare" && (
              <div className="mb-2.5">
                <span className={label}>{t("vehicle.form.numbersToCompare")} * <span className="font-normal opacity-60">({t("vehicle.form.twoOrThree")})</span></span>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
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
              <div className="mb-2.5 grid grid-cols-1 gap-3 sm:grid-cols-[1.25fr_1fr_1fr]">
                <div>
                  <label htmlFor="veh-pref" className={`${label} whitespace-nowrap`}>{t("vehicle.form.preferredNumber")} <span className="font-normal opacity-60">({t("common.optional")})</span></label>
                  <input id="veh-pref" inputMode="numeric" className={input} maxLength={4} value={preferred} onChange={(e) => setPreferred(e.target.value.replace(/\D/g, ""))} placeholder={t("vehicle.form.preferredPlaceholder")} aria-invalid={!!errors.preferred} />
                  {err("preferred")}
                </div>
                <div>
                  <label htmlFor="veh-min" className={label}>{t("vehicle.form.rangeFrom")} <span className="font-normal opacity-60">({t("common.optional")})</span></label>
                  <input id="veh-min" inputMode="numeric" className={input} maxLength={4} value={rangeMin} onChange={(e) => setRangeMin(e.target.value.replace(/\D/g, ""))} placeholder="0001" aria-invalid={!!errors.range} />
                </div>
                <div>
                  <label htmlFor="veh-max" className={label}>{t("vehicle.form.rangeToLabel")} <span className="font-normal opacity-60">({t("common.optional")})</span></label>
                  <input id="veh-max" inputMode="numeric" className={input} maxLength={4} value={rangeMax} onChange={(e) => setRangeMax(e.target.value.replace(/\D/g, ""))} placeholder="9999" aria-invalid={!!errors.range} />
                </div>
                {errors.range && <div className="sm:col-span-3">{err("range")}</div>}
              </div>
            )}

          </fieldset>
        </div>
        <div className="contents lg:flex lg:flex-col lg:gap-3.5">
          <fieldset className={`${panel} order-2 lg:order-none`}>
            <legend className="sr-only">{t("vehicle.form.yourVehicle")}</legend>
            <p className={legend} aria-hidden="true">{num("2")} {t("vehicle.form.yourVehicle")}</p>
            <div role="radiogroup" aria-label={t("vehicle.form.vehicleType")} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(VEHICLE_TYPE_LABEL) as VehicleType[]).map((vt) => {
                const Icon = VEHICLE_ICON[vt];
                return (
                  <label key={vt} className={card(vehicleType === vt, "flex-col justify-center gap-1 py-2.5 text-center")}>
                    <input type="radio" name="veh-type" value={vt} checked={vehicleType === vt} onChange={() => setVehicleType(vt)} className="sr-only" />
                    <Icon size={20} aria-hidden="true" className={vehicleType === vt ? "text-[#B96F58]" : "text-[#8E4F43]/70"} />
                    <span>{VEHICLE_TYPE_LABEL[vt]}</span>
                  </label>
                );
              })}
            </div>
            <p className="sr-only">{t("vehicle.form.vehicleTypeNote")}</p>
          </fieldset>
          <fieldset className={`${panel} order-3 lg:order-none`}>
            <legend className="sr-only">{t("vehicle.form.whatToDo")}</legend>
            <p className={legend} aria-hidden="true">{num("3")} {t("vehicle.form.whatToDo")}</p>
            <div role="radiogroup" aria-label={t("vehicle.form.whatToDo")} className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {MODES.map((m) => {
                const Icon = MODE_ICON[m.value];
                return (
                  <label key={m.value} className={card(mode === m.value)}>
                    <input type="radio" name="veh-mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} className="sr-only" />
                    <Icon size={18} aria-hidden="true" className={`shrink-0 ${mode === m.value ? "text-[#B96F58]" : "text-[#8E4F43]/70"}`} />
                    <span>{t(m.label)}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <fieldset className={`${panel} order-5 lg:order-none lg:flex-1`}>
            <legend className="sr-only">{t("vehicle.form.digitsToEvaluate")}</legend>
            <p className={legend} aria-hidden="true">{num("5")} {t("vehicle.form.digitsToEvaluate")}</p>
                <span className="sr-only" id="veh-scope-label">{t("vehicle.form.whichDigits")}</span>
                <div role="radiogroup" aria-labelledby="veh-scope-label" className="grid grid-cols-1 gap-1.5 sm:grid-cols-[1.4fr_1fr_1fr]">
                  {(Object.keys(SCOPE_LABEL) as Scope[]).map((s) => (
                    <label key={s} className={card(scope === s, "text-[13px]")}>
                      <input type="radio" name="veh-scope" value={s} checked={scope === s} onChange={() => setScope(s)} className="sr-only" />
                      <span aria-hidden="true" className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${scope === s ? "border-[#B96F58] bg-[#B96F58]" : "border-[#54202e]/30"}`} />
                      <span>{SCOPE_LABEL[s]}{s === "number" ? " (default)" : ""}</span>
                    </label>
                  ))}
                </div>
                {mode !== "find" && <p className="mt-1.5 text-[11px] text-[#805B58]">{t("vehicle.form.digitsNote")}</p>}
              
          </fieldset>
        </div>
      </div>

      <button type="submit" disabled={busy} aria-busy={busy} className="mt-3.5 w-full rounded-full bg-gradient-to-r from-[#54202e] to-[#7A2F3F] px-6 py-3 text-base font-extrabold uppercase tracking-wider text-[#FCEAE1] shadow-[0_8px_24px_-8px_rgba(84,32,46,0.6)] transition-opacity hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B96F58] disabled:cursor-not-allowed disabled:opacity-60">
        {busy ? t("common.calculating") : `${t("vehicle.form.submit")}`}
      </button>
    </form>
  );
}
