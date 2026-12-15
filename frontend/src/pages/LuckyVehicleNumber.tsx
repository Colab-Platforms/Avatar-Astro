import { useRef, useState } from "react";
import { useBackOverride } from "@/context/NavigationContext";
import { useTranslation } from "react-i18next";
import { Car } from "lucide-react";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import { requireSignIn } from "@/lib/authedFetch";
import { LUCKY_VEHICLE_FEATURE } from "@/data/featureCatalog";
import { vehicleNumberApi } from "@/features/vehicleNumber/api";
import VehicleForm, { type VehicleFormValues } from "@/features/vehicleNumber/VehicleForm";
import VehicleResults from "@/features/vehicleNumber/VehicleResults";
import type { VehicleProfileResult, VehicleQuery } from "@/features/vehicleNumber/types";

export default function LuckyVehicleNumber() {
  const { t } = useTranslation();
  useFeatureTitle(LUCKY_VEHICLE_FEATURE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState<{ profile: VehicleProfileResult; query: VehicleQuery } | null>(null);
  const run = useRef(0);
  // The form stays mounted (hidden) behind the results, so Back returns to it as it was filled in; "start again" gives a fresh one.
  const [formKey, setFormKey] = useState(0);
  useBackOverride(shown ? () => { setShown(null); window.scrollTo({ top: 0 }); } : null, [!!shown]);

  const submit = async (v: VehicleFormValues) => {
    if (busy) return;
    if (!requireSignIn(() => { void submit(v); })) return; // signed out: ask, keep the form, then run this once
    setError("");
    setBusy(true);
    const id = ++run.current;
    try {
      const profile = await vehicleNumberApi.profile({
        dateOfBirth: v.dateOfBirth,
        timeOfBirth: v.timeOfBirth,
        place: { name: v.place.name, admin1: v.place.admin1, country: v.place.country, latitude: v.place.latitude, longitude: v.place.longitude, timezone: v.place.timezone },
      });
      if (id !== run.current) return;
      setShown({
        profile,
        query: { name: v.name, dateOfBirth: v.dateOfBirth, vehicleType: v.vehicleType, mode: v.mode, scope: v.scope, existing: v.existing, compare: v.compare, preferred: v.preferred, range: v.range },
      });
      window.scrollTo({ top: 0 });
    } catch (e) {
      if (id !== run.current) return;
      setError((e as Error)?.message || t("vehicle.page.calcError"));
    } finally {
      if (id === run.current) setBusy(false);
    }
  };

  return (
    <div className={shown ? "mx-auto w-full max-w-[1280px] px-4 pb-16 pt-6 sm:px-6 lg:px-8" : "mx-auto w-full max-w-[1200px] px-3 pb-20 pt-14 sm:px-5 sm:pt-6 lg:px-6"}>
      {!shown && (
        <header className="mx-auto mb-3 flex max-w-[1150px] flex-col items-center gap-1 text-center sm:mb-4">
          <p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#54202e]">
            <Car size={14} aria-hidden="true" /> <span lang="hi" className="text-sm font-bold normal-case tracking-normal">वाहन अंक ज्योतिष</span>
          </p>
          <h1 className="text-3xl leading-tight text-[#45232a] sm:text-4xl" style={{ fontFamily: "'Astra','Cinzel',serif" }}>{t("features.lucky-vehicle-number.name", { defaultValue: LUCKY_VEHICLE_FEATURE.name })}</h1>
          <p className="max-w-3xl text-sm leading-snug text-[#805B58]">{t("features.lucky-vehicle-number.subtitle", { defaultValue: LUCKY_VEHICLE_FEATURE.subtitle })}</p>
        </header>
      )}
      {shown && <header className="mx-auto mb-10 max-w-3xl pt-6 text-center">
        <div className="relative mx-auto mb-5 aspect-[2/1] w-64 sm:w-80">
          <span aria-hidden="true" className="absolute -inset-6 rounded-[50%] bg-[radial-gradient(ellipse,rgba(185,111,88,0.32),transparent_70%)]" />
          <img
            src="/images/tools/lucky-vehicle-number.svg"
            alt={t("vehicle.page.imageAlt")}
            width={640}
            height={320}
            className="relative h-full w-full rounded-[50%] border-[3px] border-[#B96F58] bg-[#3b1706] object-cover shadow-[0_16px_36px_-14px_rgba(84,32,46,0.65)]"
          />
        </div>
        <p className="mb-3 flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#54202e]">
          <Car size={16} aria-hidden="true" /> <span lang="hi" className="text-sm font-bold normal-case tracking-normal">वाहन अंक ज्योतिष</span>
        </p>
        <h1 className="mb-4 text-4xl text-[#45232a] sm:text-6xl" style={{ fontFamily: "'Astra','Cinzel',serif" }}>{t("features.lucky-vehicle-number.name", { defaultValue: LUCKY_VEHICLE_FEATURE.name })}</h1>
        <p className="mx-auto max-w-2xl text-base leading-relaxed text-[#805B58] sm:text-lg">{t("features.lucky-vehicle-number.subtitle", { defaultValue: LUCKY_VEHICLE_FEATURE.subtitle })}</p>
      </header>}

      {shown && (
        <>
          <VehicleResults profile={shown.profile} query={shown.query} />
          <div className="mt-10 text-center">
            <button type="button" onClick={() => { setShown(null); setFormKey((k) => k + 1); window.scrollTo({ top: 0 }); }} className="rounded-full border border-[#54202e]/40 px-8 py-3 text-sm uppercase tracking-widest text-[#54202e] hover:bg-[#54202e]/10">
              {t("common.startAgain")}
            </button>
          </div>
        </>
      )}
      <div key={formKey} hidden={!!shown}>
        <VehicleForm onSubmit={submit} busy={busy} serverError={error} />
      </div>
    </div>
  );
}
