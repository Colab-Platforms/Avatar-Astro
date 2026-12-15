import { useBackOverride } from "@/context/NavigationContext";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Baby } from "lucide-react";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import { requireSignIn } from "@/lib/authedFetch";
import { BABY_NAME_FEATURE } from "@/features/babyName/feature";
import { babyNameApi } from "@/features/babyName/api";
import BabyNameForm, { type BabyNameFormValues } from "@/features/babyName/BabyNameForm";
import BabyNameResults from "@/features/babyName/BabyNameResults";
import BabyNameLoader, { BabyMoonArt, preloadBabyNameLoader } from "@/features/babyName/BabyNameLoader";
import type { BabyNameResult, NamePreference } from "@/features/babyName/types";

export default function BabyNameJyotish() {
  const { t } = useTranslation();
  useFeatureTitle(BABY_NAME_FEATURE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shown, setShown] = useState<{ result: BabyNameResult; preference: NamePreference; preferredName: string } | null>(null);
  const run = useRef(0);
  // The form stays mounted (hidden) behind the results, so Back returns to it as it was filled in; "start again" gives a fresh one.
  const [formKey, setFormKey] = useState(0);
  useBackOverride(shown ? () => { setShown(null); window.scrollTo({ top: 0 }); } : null, [!!shown]);
  useEffect(preloadBabyNameLoader, []);

  const submit = async (v: BabyNameFormValues) => {
    if (busy) return;
    if (!requireSignIn(() => { void submit(v); })) return; // signed out: ask, keep the form, then run this once
    setError("");
    setBusy(true);
    const id = ++run.current;
    try {
      const result = await babyNameApi.calculate({
        dateOfBirth: v.dateOfBirth,
        timeOfBirth: v.timeOfBirth,
        timeApproximate: v.timeApproximate,
        place: { name: v.place.name, admin1: v.place.admin1, country: v.place.country, latitude: v.place.latitude, longitude: v.place.longitude, timezone: v.place.timezone },
      });
      if (id !== run.current) return;
      setShown({ result, preference: v.preference, preferredName: v.preferredName });
      window.scrollTo({ top: 0 });
    } catch (e) {
      if (id !== run.current) return;
      setError((e as Error)?.message || t("babyName.page.calcError"));
    } finally {
      if (id === run.current) setBusy(false);
    }
  };

  return (
    <>
    <BabyNameLoader active={busy} />
    <div className="mx-auto w-full max-w-[1600px] px-4 pb-16 pt-14 sm:px-6 sm:pt-6 lg:px-10 xl:px-14">
      {/* Before a calculation: image and introduction on the left, the form on the right (stacked below lg).
          After it: the same introduction centred above the full-width results. */}
      <div className={shown ? "" : "grid items-center gap-8 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-12 lg:pt-10 xl:gap-16"}>
      <header className={`hl-rise pt-6 text-center ${shown ? "mx-auto mb-10 max-w-3xl" : "mx-auto mb-2 max-w-3xl lg:mx-0 lg:mb-0 lg:max-w-none lg:pt-0 lg:text-left"}`}>
        <div
          role="img"
          aria-label={t("babyName.page.emblemAlt", { defaultValue: "Baby Name Jyotish: a sleeping baby on a golden crescent moon among the clouds and stars" })}
          className={`relative mb-3 aspect-[437/388] w-64 sm:w-72 ${shown ? "mx-auto" : "mx-auto lg:mx-0 lg:w-[min(100%,340px)]"}`}
        >
          <BabyMoonArt />
        </div>
        <p className={`mb-3 flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-[#54202e] ${shown ? "" : "lg:justify-start"}`}>
          <Baby size={16} aria-hidden="true" /> <span lang="hi" className="text-sm font-bold normal-case tracking-normal">शुभ नाम</span>
        </p>
        <h1 className="t-h1 mb-3 text-[#45232a]">{t("features.baby-name-jyotish.name", { defaultValue: BABY_NAME_FEATURE.name })}</h1>
        <p className={`t-lead mx-auto max-w-2xl text-[#805B58] ${shown ? "" : "lg:mx-0"}`}>{t("features.baby-name-jyotish.subtitle", { defaultValue: BABY_NAME_FEATURE.subtitle })}</p>
        {!shown && (
          <p className="t-body mx-auto mt-3 max-w-2xl text-[#805B58] lg:mx-0">
            {t("babyName.page.intro")}
          </p>
        )}
      </header>

      {shown && (
        <>
          <BabyNameResults result={shown.result} preference={shown.preference} preferredName={shown.preferredName} />
          <div className="mt-10 text-center">
            <button type="button" onClick={() => { setShown(null); setFormKey((k) => k + 1); window.scrollTo({ top: 0 }); }} className="rounded-full border border-[#54202e]/40 px-8 py-3 text-sm uppercase tracking-widest text-[#54202e] hover:bg-[#54202e]/10">
              ✦ {t("babyName.page.another")}
            </button>
          </div>
        </>
      )}
      <div key={formKey} className="hl-rise" hidden={!!shown} style={{ animationDelay: "0.12s" }}>
        <BabyNameForm onSubmit={submit} busy={busy} serverError={error} />
      </div>
      </div>
    </div>
    </>
  );
}
