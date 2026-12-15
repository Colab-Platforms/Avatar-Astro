import { useState } from "react";
import i18n from "@/i18n";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import LocationPicker from "@/features/ratna/LocationPicker";
import type { PlaceResult } from "@/features/ratna/types";
import { addDays, addMonths, daysBetween, todayAt } from "./format";
import type { EventCard } from "./events";
import type { Direction, MuhuratSearchRequest, TimeOfDay } from "./types";

export type RangePreset = "7d" | "15d" | "30d" | "90d" | "3m" | "6m" | "custom";

export interface MuhuratFormValues {
  place: PlaceResult;
  startDate: string;
  endDate: string;
  preferences: NonNullable<MuhuratSearchRequest["preferences"]>;
  personal?: MuhuratSearchRequest["personal"];
  /** Set aside the user's own weekday and time filters (set from the results page; mandatory restrictions are never set aside). */
  relax?: boolean;
}

const input = "w-full rounded-xl border border-[#54202e]/25 bg-[#FFF8F3] px-4 py-3 text-base text-[#45232a] outline-none focus:border-[#54202e]";
const label = "mb-2 block text-[15px] font-bold text-[#54202e]";
const chip = (active: boolean) => `flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-2.5 text-[15px] ${active ? "border-[#54202e] bg-[#54202e]/10 font-semibold text-[#45232a]" : "border-[#54202e]/20 text-[#805B58]"}`;

const PRESETS: { id: RangePreset; label: string; fallback: string }[] = [
  { id: "7d", label: "muhurat.form.next7", fallback: "Next 7 days" },
  { id: "15d", label: "muhurat.form.next15", fallback: "Next 15 days" },
  { id: "30d", label: "muhurat.form.next30", fallback: "Next 30 days" },
  { id: "90d", label: "muhurat.form.next90", fallback: "Next 90 days" },
  { id: "custom", label: "muhurat.form.custom", fallback: "Custom range" },
];
const NAKSHATRAS = ["Ashwini", "Bharani", "Krittika", "Rohini", "Mrigashira", "Ardra", "Punarvasu", "Pushya", "Ashlesha", "Magha", "Purva Phalguni", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Vishakha", "Anuradha", "Jyeshtha", "Mula", "Purva Ashadha", "Uttara Ashadha", "Shravana", "Dhanishta", "Shatabhisha", "Purva Bhadrapada", "Uttara Bhadrapada", "Revati"];
const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const DAYS_OF: Partial<Record<RangePreset, number>> = { "7d": 7, "15d": 15, "30d": 30, "90d": 90 };
const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DIRECTIONS: Direction[] = ["North", "East", "South", "West"];

/** The dates a preset means, counted from today AT THE EVENT PLACE (not the viewer's zone). */
export const presetRange = (preset: Exclude<RangePreset, "custom">, timezone: string, now: Date = new Date()): { startDate: string; endDate: string } => {
  const startDate = todayAt(timezone, now);
  const n = DAYS_OF[preset];
  const endDate = n ? addDays(startDate, n - 1) : addDays(addMonths(startDate, preset === "3m" ? 3 : 6), -1);
  return { startDate, endDate };
};

export function validateRange(startDate: string, endDate: string, today: string): string | null {
  if (!startDate || !endDate) return i18n.t("muhurat.form.errBoth");
  if (endDate < startDate) return i18n.t("muhurat.form.errOrder");
  if (startDate < today) return i18n.t("muhurat.form.errPast");
  if (daysBetween(startDate, endDate) + 1 > 366) return i18n.t("muhurat.form.errLong");
  return null;
}

export default function MuhuratForm({ event, onBack, onSubmit, busy, serverError }: { event: EventCard; onBack: () => void; onSubmit: (v: MuhuratFormValues) => void; busy: boolean; serverError?: string }) {
  const { t } = useTranslation();
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [preset, setPreset] = useState<RangePreset>("30d");
  const [mode, setMode] = useState<"general" | "personal">("general");
  const [birthDate, setBirthDate] = useState("");
  const [birthTime, setBirthTime] = useState("");
  const [birthPlace, setBirthPlace] = useState<PlaceResult | null>(null);
  const [knownNak, setKnownNak] = useState("");
  const [knownSign, setKnownSign] = useState("");
  const [startDate, setStart] = useState("");
  const [endDate, setEnd] = useState("");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("any");
  const [direction, setDirection] = useState<Direction | "">("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const today = todayAt(place?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!place) e.place = i18n.t("muhurat.form.errPlace");
    const range = preset === "custom" ? { startDate, endDate } : place ? presetRange(preset, place.timezone) : { startDate: "", endDate: "" };
    if (place) { const r = validateRange(range.startDate, range.endDate, todayAt(place.timezone)); if (r) e.range = r; }
    let personal: MuhuratSearchRequest["personal"];
    if (mode === "personal") {
      if (birthDate) {
        if (!birthTime) e.birth = i18n.t("muhurat.form.errBirthTime", { defaultValue: "Please enter the time of birth, or clear the date of birth." });
        else if (!birthPlace) e.birth = i18n.t("muhurat.form.errBirthPlace", { defaultValue: "Please select the birth place from the search results." });
        else personal = { birthDate, birthTime, birthPlace: { name: birthPlace.name, latitude: birthPlace.latitude, longitude: birthPlace.longitude, timezone: birthPlace.timezone } };
      } else if (knownNak || knownSign) personal = { nakshatra: knownNak || undefined, moonSign: knownSign || undefined };
      else e.birth = i18n.t("muhurat.form.errBirthAny", { defaultValue: "Enter your birth details, or your birth nakshatra or Moon sign, or choose General." });
    }
    setErrors(e);
    if (Object.keys(e).length || !place) return;
    onSubmit({
      place, ...range, personal,
      preferences: { weekdays: weekdays.length ? weekdays : undefined, timeOfDay, direction: event.id === "travel" && direction ? direction : undefined },
    });
  };

  const err = (k: string) => errors[k] && <p role="alert" className="mt-1.5 text-sm text-[#9B2C1D]">{errors[k]}</p>;

  return (
    <form id="muhurat-form" onSubmit={submit} noValidate className="mx-auto max-w-[1100px] rounded-3xl border border-[#54202e]/20 bg-[#54202e]/5 p-4 sm:p-5">
      <button type="button" onClick={onBack} className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#54202e] hover:underline">
        <ArrowLeft size={16} aria-hidden="true" /> {t("muhurat.form.changeEvent")}
      </button>
      <h2 data-testid="form-event" className="sr-only">{t(`muhurat.events.${event.id}.label`, { defaultValue: event.label })}</h2>

      {serverError && <div role="alert" className="mb-4 rounded-xl border border-[#9B2C1D]/30 bg-[#9B2C1D]/5 px-4 py-3 text-center text-sm text-[#9B2C1D]">{serverError}</div>}

      <div className="grid grid-cols-1 gap-x-8 lg:grid-cols-2">
      <div>
      <fieldset className="mb-4">
        <legend className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#8E4F43]">{t("muhurat.form.whereLegend")}</legend>
        <span className={label}>{t("muhurat.form.eventLocation")} *</span>
        <LocationPicker value={place} onSelect={setPlace} error={errors.place} />
        {err("place")}
        {place ? (
          <dl data-testid="place-details" className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 rounded-xl border border-[#54202e]/15 bg-white/50 p-3 text-sm text-[#805B58] sm:grid-cols-3">
            <div><dt className="text-xs uppercase tracking-wider text-[#8E4F43]">{t("muhurat.form.city")}</dt><dd>{place.name}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-[#8E4F43]">{t("muhurat.form.state")}</dt><dd>{place.admin1 ?? "—"}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-[#8E4F43]">{t("muhurat.form.country")}</dt><dd>{place.country ?? "—"}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-[#8E4F43]">{t("muhurat.form.latitude")}</dt><dd>{place.latitude.toFixed(4)}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-[#8E4F43]">{t("muhurat.form.longitude")}</dt><dd>{place.longitude.toFixed(4)}</dd></div>
            <div><dt className="text-xs uppercase tracking-wider text-[#8E4F43]">{t("muhurat.form.timeZone")}</dt><dd>{place.timezone}</dd></div>
          </dl>
        ) : (
          <p className="sr-only">{t("muhurat.form.placeHelp")}</p>
        )}
        <p data-testid="location-note" className="mt-2 text-xs text-[#805B58]">{t("muhurat.form.locationNote", { defaultValue: "Sunrise, sunset, Rahu Kaal and every Muhurat window depend on the place. Times are calculated for the location you choose and shown in its local time zone, not your browser's." })}</p>
      </fieldset>

      <fieldset className="mb-4">
        <legend className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#8E4F43]">{t("muhurat.form.whenLegend")}</legend>
        <div role="radiogroup" aria-label={t("muhurat.form.dateRange")} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PRESETS.map((p) => (
            <label key={p.id} className={chip(preset === p.id)}>
              <input type="radio" name="muhurat-range" value={p.id} checked={preset === p.id} onChange={() => setPreset(p.id)} className="h-4 w-4 accent-[#54202e]" />
              {t(p.label, { defaultValue: p.fallback })}
            </label>
          ))}
        </div>
        {preset === "custom" && (
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="muhurat-start" className={label}>{t("muhurat.form.startDate")} *</label>
              <input id="muhurat-start" type="date" min={today} className={input} value={startDate} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div>
              <label htmlFor="muhurat-end" className={label}>{t("muhurat.form.endDate")} *</label>
              <input id="muhurat-end" type="date" min={startDate || today} className={input} value={endDate} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
        )}
        {err("range")}
        <p className="mt-2 text-xs text-[#805B58]">{t("muhurat.form.datesNote")}</p>
      </fieldset>

      </div>
      <div>
      <fieldset className="mb-4">
        <legend className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#8E4F43]">{t("muhurat.form.modeLegend", { defaultValue: "General or personalized" })}</legend>
        <div role="radiogroup" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <label className={chip(mode === "general")}><input type="radio" name="muhurat-mode" checked={mode === "general"} onChange={() => setMode("general")} className="h-4 w-4 accent-[#54202e]" />{t("muhurat.form.modeGeneral", { defaultValue: "General Muhurat" })}</label>
          <label className={chip(mode === "personal")}><input type="radio" name="muhurat-mode" checked={mode === "personal"} onChange={() => setMode("personal")} className="h-4 w-4 accent-[#54202e]" />{t("muhurat.form.modePersonal", { defaultValue: "Personalized (my birth details)" })}</label>
        </div>
        {mode === "personal" ? (
          <div data-testid="personal-fields" className="mt-4 space-y-4 rounded-xl border border-[#54202e]/15 bg-white/50 p-4">
            <p className="text-xs text-[#805B58]">{t("muhurat.form.personalNote", { defaultValue: "With birth details, the Moon's Tara Bala and Chandra Bala are checked for every time. Birth-chart (lagna and planet) matching is not performed." })}</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><label htmlFor="muhurat-bdate" className={label}>{t("muhurat.form.birthDate", { defaultValue: "Date of birth" })}</label><input id="muhurat-bdate" type="date" className={input} value={birthDate} onChange={(e) => setBirthDate(e.target.value)} /></div>
              <div><label htmlFor="muhurat-btime" className={label}>{t("muhurat.form.birthTime", { defaultValue: "Time of birth" })}</label><input id="muhurat-btime" type="time" className={input} value={birthTime} onChange={(e) => setBirthTime(e.target.value)} /></div>
            </div>
            <div><span className={label}>{t("muhurat.form.birthPlace", { defaultValue: "Birth place" })}</span><LocationPicker value={birthPlace} onSelect={setBirthPlace} /></div>
            <p className="text-xs font-semibold text-[#8E4F43]">{t("muhurat.form.orKnown", { defaultValue: "Or, if you already know them:" })}</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div><label htmlFor="muhurat-nak" className={label}>{t("muhurat.form.knownNakshatra", { defaultValue: "Birth nakshatra" })}</label><select id="muhurat-nak" className={input} value={knownNak} onChange={(e) => setKnownNak(e.target.value)}><option value="">—</option>{NAKSHATRAS.map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
              <div><label htmlFor="muhurat-sign" className={label}>{t("muhurat.form.knownSign", { defaultValue: "Birth Moon sign" })}</label><select id="muhurat-sign" className={input} value={knownSign} onChange={(e) => setKnownSign(e.target.value)}><option value="">—</option>{SIGNS.map((n) => <option key={n} value={n}>{n}</option>)}</select></div>
            </div>
            {err("birth")}
          </div>
        ) : <p className="mt-2 text-xs text-[#805B58]">{t("muhurat.form.generalNote", { defaultValue: "A general Muhurat uses no birth details and is not personalized to you." })}</p>}
      </fieldset>

      <p data-testid="convention-note" className="mb-4 rounded-xl border border-[#54202e]/15 bg-white/50 p-3 text-xs text-[#805B58]"><span className="font-bold text-[#54202e]">{t("muhurat.form.conventionLabel", { defaultValue: "Panchang convention" })}:</span> {t("muhurat.form.conventionDefault", { defaultValue: "Drik Ganita · Lahiri (Chitrapaksha) ayanamsa · Amanta months (the default, and the only one calculated). Traditions differ between regions; the exact rules used are shown with your results." })}</p>

      <details className="mb-0 rounded-xl border border-[#54202e]/20 bg-white/50 p-3">
        <summary className="cursor-pointer text-sm font-semibold text-[#54202e]">{t("muhurat.form.preferences")} <span className="font-normal opacity-60">({t("common.optional")})</span></summary>
        <div className="mt-4 space-y-5">
          <div>
            <span className={label}>{t("muhurat.form.preferredWeekdays")}</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("muhurat.form.preferredWeekdays")}>
              {WEEKDAY_KEYS.map((d, i) => (
                <label key={d} className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm ${weekdays.includes(i) ? "border-[#54202e] bg-[#54202e] text-[#D9A38F]" : "border-[#54202e]/25 text-[#54202e]"}`}>
                  <input type="checkbox" className="sr-only" checked={weekdays.includes(i)} onChange={() => setWeekdays((c) => (c.includes(i) ? c.filter((x) => x !== i) : [...c, i]))} />
                  {t(`muhurat.weekdayShort.${d}`)}
                </label>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-[#805B58]">{t("muhurat.form.weekdaysNote")}</p>
          </div>
          <div>
            <label htmlFor="muhurat-tod" className={label}>{t("muhurat.form.timeOfDay")}</label>
            <select id="muhurat-tod" className={input} value={timeOfDay} onChange={(e) => setTimeOfDay(e.target.value as TimeOfDay)}>
              <option value="any">{t("muhurat.form.todAny")}</option>
              <option value="morning">{t("muhurat.form.todMorning")}</option>
              <option value="afternoon">{t("muhurat.form.todAfternoon")}</option>
            </select>
          </div>
          {event.id === "travel" && (
            <div>
              <label htmlFor="muhurat-dir" className={label}>{t("muhurat.form.direction")}</label>
              <select id="muhurat-dir" className={input} value={direction} onChange={(e) => setDirection(e.target.value as Direction | "")}>
                <option value="">{t("muhurat.form.notSpecified")}</option>
                {DIRECTIONS.map((d) => <option key={d} value={d}>{t(`muhurat.direction.${d}`)}</option>)}
              </select>
              <p className="mt-1.5 text-xs text-[#805B58]">{t("muhurat.form.directionNote")}</p>
            </div>
          )}
        </div>
      </details>
      </div>
      </div>

      <button type="submit" disabled={busy} className="mt-4 w-full rounded-full bg-[#54202e] px-8 py-3.5 text-sm font-bold uppercase tracking-[0.2em] text-[#D9A38F] transition-opacity hover:opacity-90 disabled:opacity-60">
        {busy ? t("common.calculating") : `${t("muhurat.form.submit")}`}
      </button>
    </form>
  );
}
