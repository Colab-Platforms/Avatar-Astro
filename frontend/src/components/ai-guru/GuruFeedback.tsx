import { useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { useTranslation } from "react-i18next";
import { rateGuruReply, type GuruRating } from "@/lib/guruChat";

const REASONS = [["off-topic", "offTopic"], ["not-useful", "notUseful"], ["wrong", "wrong"]] as const;
const chip = "rounded-full border border-primary/25 px-3 py-1 text-xs text-[#45232a] hover:bg-primary/5";

/** Thumbs up or down under a reply. A thumbs down asks why; the message text is sent only if the box is ticked. */
export default function GuruFeedback({ keys, question, reply }: { keys: string[]; question: string; reply: string }) {
  const { t } = useTranslation();
  const [step, setStep] = useState<"ask" | "why">("ask");
  const [rated, setRated] = useState<GuruRating["rating"]>();
  const [reason, setReason] = useState<GuruRating["reason"]>();
  const [share, setShare] = useState(false);
  const [error, setError] = useState("");

  const send = async (rating: GuruRating) => {
    setError("");
    try {
      await rateGuruReply(rating);
      setRated(rating.rating);
      setStep("ask");
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.genericError"));
    }
  };

  const thumb = (value: GuruRating["rating"], label: string, Icon: typeof ThumbsUp, onClick: () => void) => (
    <button
      type="button"
      aria-label={label}
      aria-pressed={rated === value}
      disabled={rated !== undefined}
      className={`rounded-full p-1.5 ${rated === value ? "bg-primary/10 text-primary" : "text-[#805B58] enabled:hover:bg-primary/5"}`}
      onClick={onClick}
    >
      <Icon className={`h-3.5 w-3.5 ${rated === value ? "fill-current" : ""}`} aria-hidden="true" />
    </button>
  );

  return (
    <div className="flex flex-col gap-2">
      {step === "ask" ? (
        <div className="flex gap-1">
          {thumb(1, t("guru.feedback.up"), ThumbsUp, () => send({ rating: 1, keys }))}
          {thumb(-1, t("guru.feedback.down"), ThumbsDown, () => setStep("why"))}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {REASONS.map(([value, label]) => (
              <button key={value} type="button" aria-pressed={reason === value} className={`${chip} ${reason === value ? "bg-primary/10" : ""}`} onClick={() => setReason(value)}>
                {t(`guru.feedback.${label}`)}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs text-[#45232a]">
            <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} />
            {t("guru.feedback.share")}
          </label>
          <button type="button" className={`${chip} self-start`} onClick={() => send({ rating: -1, reason, keys, ...(share ? { question, reply } : {}) })}>
            {t("guru.feedback.send")}
          </button>
        </>
      )}
      {error && <p role="alert" className="text-xs text-[#8A2B0A]">{error}</p>}
    </div>
  );
}
