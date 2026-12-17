import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Car } from "lucide-react";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import { requireSignIn } from "@/lib/authedFetch";
import { LUCKY_VEHICLE_FEATURE } from "@/data/featureCatalog";
import { vehicleNumberApi } from "@/features/vehicleNumber/api";
import VehicleForm, { type VehicleFormValues } from "@/features/vehicleNumber/VehicleForm";
import VehicleResults from "@/features/vehicleNumber/VehicleResults";
import VehicleHeroArt from "@/features/vehicleNumber/VehicleHeroArt";
import { Compatibility, FinalCta, NumberMeanings, VehicleFaq, VehicleHero, WhyMatters } from "@/features/vehicleNumber/VehicleLanding";
import CalculatorDialog from "@/features/vehicleNumber/CalculatorDialog";
import { useBackOverride } from "@/context/NavigationContext";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import "@/features/vehicleNumber/vehicle.css";
import type { VehicleProfileResult, VehicleQuery } from "@/features/vehicleNumber/types";

// The last number this visitor calculated, kept on their own device so the illustration on the landing page can show it again.
const LAST_KEY = "bhagya.vehicle.lastNumber";
/** Shown on the landing-page plate until the visitor has calculated a number of their own. It is a sample, not a result. */
const EXAMPLE_PLATE = "0007";
const readLast = () => { try { return localStorage.getItem(LAST_KEY) ?? ""; } catch { return ""; } };

export default function LuckyVehicleNumber() {
  const { t } = useTranslation();
  useFeatureTitle(LUCKY_VEHICLE_FEATURE);
  const [open, setOpen] = useState(false);
  const [plate, setPlate] = useState(readLast);
  const onHeadline = useCallback((n: string) => {
    setPlate(n);
    if (n) { try { localStorage.setItem(LAST_KEY, n); } catch { /* storage unavailable: the plate simply is not remembered */ } }
  }, []);
  const closeDialog = useCallback(() => setOpen(false), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState<{ profile: VehicleProfileResult; query: VehicleQuery } | null>(null);
  // Back from the results returns to the form first, then to the previous page.
  useBackOverride(shown ? () => { setShown(null); window.scrollTo({ top: 0 }); } : null, [!!shown]);
  const run = useRef(0);
  const resultsRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  useScrollReveal(pageRef, "[data-rv]", [!!shown]);
  const smooth = (): ScrollBehavior => (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

  // When a result arrives, glide to it (instead of jumping to the top of the page).
  useEffect(() => {
    if (shown) resultsRef.current?.scrollIntoView?.({ behavior: smooth(), block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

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
      setOpen(false);
      setShown({
        profile,
        query: { name: v.name, dateOfBirth: v.dateOfBirth, vehicleType: v.vehicleType, mode: v.mode, scope: v.scope, existing: v.existing, compare: v.compare, preferred: v.preferred, range: v.range },
      });
    } catch (e) {
      if (id !== run.current) return;
      setError((e as Error)?.message || t("vehicle.page.calcError"));
    } finally {
      if (id === run.current) setBusy(false);
    }
  };

  const title = t("features.lucky-vehicle-number.name", { defaultValue: LUCKY_VEHICLE_FEATURE.name });
  const subtitle = t("features.lucky-vehicle-number.subtitle", { defaultValue: LUCKY_VEHICLE_FEATURE.subtitle });
  const imageAlt = t("vehicle.page.imageAlt");

  if (shown) {
    return (
      <div ref={pageRef} className="mx-auto w-full max-w-[1360px] px-4 page-top pb-6 sm:px-6 lg:px-10">
        <header className="veh-fade mb-8 grid items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] md:gap-8">
          <div className="min-w-0">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#F5DCD0] px-4 py-1.5 text-[0.78rem] font-semibold uppercase tracking-[0.14em] text-[#54202E]">
              <Car size={15} aria-hidden="true" /> Vehicle Number Jyotish
            </p>
            <h1 className="text-[clamp(1.75rem,1.15rem+2.2vw,2.8rem)] font-semibold leading-[1.15] tracking-[0.01em] text-[#54202E] [text-wrap:balance]" style={{ fontFamily: "Cinzel, Georgia, serif" }}>{title}</h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-[#722E40] sm:text-[1.0625rem]">{subtitle}</p>
          </div>
          <div className="mx-auto w-full max-w-[13rem] md:max-w-none"><VehicleHeroArt label={imageAlt} plate={plate} className="mx-auto" /></div>
        </header>
        <div ref={resultsRef} className="scroll-mt-24">
          <VehicleResults profile={shown.profile} query={shown.query} onHeadline={onHeadline} />
          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => { setShown(null); window.scrollTo({ top: 0, behavior: smooth() }); }}
              className="rounded-full border border-[#54202e]/40 px-8 py-3 text-sm uppercase tracking-widest text-[#54202e] transition-colors hover:bg-[#54202e]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]"
            >
              ✦ {t("common.startAgain")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div ref={pageRef} className="w-full overflow-x-clip">
      <VehicleHero imageAlt={imageAlt} plate={plate || EXAMPLE_PLATE} example={!plate} onOpen={() => setOpen(true)} />
      <WhyMatters />

      <NumberMeanings />
      <FinalCta onOpen={() => setOpen(true)} />
      <Compatibility />
      <VehicleFaq />

      {/* The calculator opens in a dialog from the call-to-action buttons */}
      <CalculatorDialog open={open} onClose={closeDialog} title="Calculate Your Lucky Vehicle Number" intro={t("vehicle.page.intro")}>
        <VehicleForm onSubmit={submit} busy={busy} serverError={error} />
      </CalculatorDialog>
    </div>
  );
}
