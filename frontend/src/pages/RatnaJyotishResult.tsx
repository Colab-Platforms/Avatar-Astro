import { useEffect, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import RatnaEmblem from "@/features/ratna/RatnaEmblem";
import { ResultView } from "@/features/ratna/ResultView";
import { clearResult, loadResult, looksLikeResult } from "@/features/ratna/storage";
import { hasPreviousAppEntry } from "@/components/backNavigation";
import type { RatnaResult } from "@/features/ratna/types";
import "@/features/ratna/ratna.css";

const RatnaJyotishResult = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  // Router state first (fresh navigation), then session storage (refresh).
  const result = useMemo<RatnaResult | null>(() => {
    const fromState = (location.state as { result?: unknown } | null)?.result;
    return looksLikeResult(fromState) ? fromState : loadResult();
  }, [location.state]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  useEffect(() => {
    document.title = `${t("ratnaResult.title")} | Bhagya`;
  }, [t]);

  // Reached by submitting the form: the form is the entry just behind, so step back to it. Otherwise swap this entry
  // for the form. Either way history never holds the form twice, so Back cannot appear to do nothing.
  const toForm = () => {
    const fromForm = (location.state as { fromForm?: boolean } | null)?.fromForm;
    if (fromForm && hasPreviousAppEntry(location.key)) navigate(-1);
    else navigate("/ratna-jyotish", { replace: true });
  };

  const again = () => {
    clearResult();
    toForm();
  };

  if (!result) {
    return (
      <section className="mx-auto max-w-xl px-4 pb-20 pt-10 text-center" data-testid="ratna-empty">
        <RatnaEmblem size={72} className="mx-auto" />
        <h1 className="mt-4 font-home-serif text-3xl font-semibold text-[#54202e]">{t("ratnaResult.empty.title")}</h1>
        <p className="mt-3 text-lg text-[#805B58]">
          {t("ratnaResult.empty.body")}
        </p>
        <Link to="/ratna-jyotish" className="ratna-btn mt-6 inline-flex items-center justify-center">
          {t("ratnaResult.empty.cta")}
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto w-[min(94vw,1800px)] max-w-[1440px] pb-16 pt-4 sm:pt-6">
      <ResultView result={result} />

      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Link
          to="/ratna-jyotish"
          replace
          onClick={(e) => { e.preventDefault(); toForm(); }}
          className="ratna-btn-ghost inline-flex items-center justify-center"
        >
          {t("ratnaResult.back")}
        </Link>
        <button type="button" className="ratna-btn" onClick={again}>
          {t("ratnaResult.again")}
        </button>
      </div>
    </section>
  );
};

export default RatnaJyotishResult;
