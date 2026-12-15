import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { FEATURES, type FeatureKey } from "@/data/featureCatalog";
import { requireSignIn } from "@/lib/authedFetch";
import { MAX_GURU_INPUT_CHARS } from "@/lib/guruChat";
import { saveHandoff } from "@/lib/guruHandoff";

const MIN_CHARS = 5;

interface Props {
  /** The feature whose result is on screen. */
  feature: FeatureKey;
  /** Short plain-text summary of the user's own result, shared with Divya Margdarshak along with the question. */
  context: string;
  className?: string;
  /** Fill the parent container instead of the default 768px column. Off by default. */
  wide?: boolean;
}

/**
 * "Need More Guidance?" box shown under a result. Sending opens Divya Margdarshak with the question and a
 * summary of this result already filled in. Signed-out visitors go through the central sign-in gate and the
 * question is sent once they have signed in.
 */
const AskDivyaSection = ({ feature, context, className = "", wide = false }: Props) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [question, setQuestion] = useState("");
  const [error, setError] = useState("");

  const go = (q: string) => {
    saveHandoff({ question: q, feature, featureName: FEATURES[feature].name, context });
    navigate(FEATURES.guru.path);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (q.length < MIN_CHARS) {
      setError(t("askDivya.tooShort"));
      return;
    }
    setError("");
    if (!requireSignIn(() => go(q))) return; // signed out: sign in first, the question stays in the box
    go(q);
  };

  return (
    <section
      aria-labelledby={`ask-divya-${feature}`}
      data-testid="ask-divya"
      className={`mx-auto mt-8 w-full ${wide ? "max-w-none" : "max-w-3xl"} rounded-2xl border border-[#54202e]/20 bg-[#FFF8F3] p-5 text-left shadow-[0_6px_24px_rgba(84,32,46,0.06)] ${className}`}
    >
      <h2 id={`ask-divya-${feature}`} className="font-home-serif text-xl font-semibold text-[#54202e] sm:text-2xl">
        {t("askDivya.title")}
      </h2>
      <p className="mt-1 text-base text-[#805B58]">
        {t("askDivya.body")}
      </p>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row" noValidate>
        <label htmlFor={`ask-divya-q-${feature}`} className="sr-only">
          {t("askDivya.label")}
        </label>
        <input
          id={`ask-divya-q-${feature}`}
          type="text"
          value={question}
          maxLength={MAX_GURU_INPUT_CHARS}
          onChange={(e) => {
            setQuestion(e.target.value);
            setError("");
          }}
          placeholder={t("askDivya.placeholder")}
          aria-invalid={!!error}
          aria-describedby={error ? `ask-divya-err-${feature}` : undefined}
          className="min-w-0 flex-1 rounded-lg border border-[#54202e]/30 bg-white px-4 py-3 text-base text-[#45232a] placeholder:text-[#805B58]/80 focus:border-[#B96F58] focus:outline-none focus:ring-2 focus:ring-[#B96F58]/40"
        />
        <button
          type="submit"
          className="rounded-lg bg-[#54202e] px-6 py-3 text-base font-semibold text-[#FCEAE1] transition-colors hover:bg-[#722E40] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B96F58]"
        >
          {t("askDivya.button")}
        </button>
      </form>
      {error && (
        <p id={`ask-divya-err-${feature}`} role="alert" className="mt-1.5 text-sm font-medium text-[#9B2C1D]">
          {error}
        </p>
      )}
    </section>
  );
};

export default AskDivyaSection;
