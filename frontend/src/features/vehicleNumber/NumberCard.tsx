import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy, GitCompareArrows, Heart, Share2 } from "lucide-react";
import NumberPlate from "./NumberPlate";
import { explain, type Compatibility, type Evaluation, type Label } from "./vehicleNumerology";
import { copyText, shareNumber, shareText, type ShareInput } from "./sharing";

export const LABEL_STYLE: Record<Label, string> = {
  "Strong match": "bg-[#B96F58] text-[#45232a]",
  "Good match": "bg-[#54202e] text-[#FCEAE1]",
  "Neutral match": "bg-[#54202e]/10 text-[#54202e] ring-1 ring-[#54202e]/25",
  "Less aligned": "bg-[#8E4F43]/10 text-[#805B58] ring-1 ring-[#8E4F43]/30",
};

export const shareInputFor = (number: string, ev: Evaluation, c: Compatibility): ShareInput => ({
  number, total: ev.total, reduced: ev.reduced, planet: ev.planet, label: c.label, keywords: ev.theme.keywords,
});

/** The meaning without its "shadow side" sentence, so a card stays short. */
export const shortMeaning = (text: string) => text.split(/ The shadow side/)[0].trim();

export const reducedText = (ev: Evaluation) => (ev.master ? `${ev.reduced} (reads as ${ev.root})` : String(ev.reduced));

const action = "flex items-center justify-center gap-1.5 rounded-xl border border-[#54202e]/25 bg-white/60 px-2 py-2 text-xs font-semibold text-[#54202e] transition-colors hover:bg-[#54202e] hover:text-[#FCEAE1] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] aria-pressed:border-[#54202e] aria-pressed:bg-[#54202e] aria-pressed:text-[#D9A38F]";

const Stat = ({ label, value, sub }: { label: string; value: string; sub?: string }) => (
  <div className="rounded-xl border border-[#54202e]/12 bg-white/70 px-3 py-2 text-center">
    <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8E4F43]">{label}</p>
    <p className="mt-0.5 text-xl font-bold text-[#45232a]" style={{ fontFamily: "'Astra','Cinzel',Georgia,serif" }}>{value}</p>
    {sub && <p className="text-[11px] font-semibold text-[#805B58]">{sub}</p>}
  </div>
);

export interface NumberCardProps {
  /** The registration number shown on the plate (leading zeros kept). */
  number: string;
  evaluation: Evaluation;
  compat: Compatibility;
  /** Where the number came from when it is not simply an everyday number, e.g. "From your date of birth". */
  tag?: string;
  /** A recommended ordinary number: shows the Everyday Number and Practical number labels. */
  everyday?: boolean;
  /** One of the first three recommendations: drawn with a gold ring. */
  prominent?: boolean;
  saved: boolean;
  onToggleSave: (n: string) => void;
  inCompare: boolean;
  compareFull: boolean;
  onToggleCompare: (n: string) => void;
}

export default function NumberCard({ number, evaluation: ev, compat, tag, everyday, prominent, saved, onToggleSave, inCompare, compareFull, onToggleCompare }: NumberCardProps) {
  const { t } = useTranslation();
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const say = (m: string) => { setNote(m); clearTimeout(timer.current); timer.current = setTimeout(() => setNote(""), 2200); };
  const input = shareInputFor(number, ev, compat);
  const copy = async () => say((await copyText(shareText(input))) ? t("common.copied") : t("common.copyFailed"));
  const share = async () => {
    const r = await shareNumber(input);
    say(r === "shared" ? t("common.shared") : r === "copied" ? t("common.shareCopied") : r === "cancelled" ? "" : t("common.shareFailed"));
  };

  return (
    <li data-testid="number-card" className={`flex h-full flex-col overflow-hidden rounded-3xl border bg-[#FFF8F3] shadow-[0_14px_34px_-22px_rgba(84,32,46,0.55)] ${prominent ? "border-[#B96F58] ring-2 ring-[#D9A38F]/70" : "border-[#54202e]/15"}`}>
      <div className="bg-gradient-to-br from-[#FFF6DD] to-[#F8E7C4] px-4 pb-3 pt-3">
        <div className="mb-2.5 flex min-h-[1.75rem] flex-wrap items-center justify-between gap-2">
          <span className="flex flex-wrap items-center gap-1.5">
            {everyday && <span data-testid="everyday-label" className="rounded-full border border-[#8E4F43]/40 bg-white/60 px-2.5 py-0.5 text-[11px] font-bold text-[#54202e]">{t("vehicle.card.everyday")}</span>}
            {tag && <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8E4F43]">{t(`vehicle.source.${tag}`, { defaultValue: tag })}</span>}
          </span>
          <span data-testid="compat-label" className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${LABEL_STYLE[compat.label]}`}>{t(`vehicle.label.${compat.label}`, { defaultValue: compat.label })}</span>
        </div>
        <NumberPlate number={number} size="md" />
        {everyday && <p className="mt-1.5 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8E4F43]">{t("vehicle.card.practical")}</p>}
      </div>

      <div className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-3">
        <div className="grid grid-cols-2 gap-3">
          <Stat label={t("vehicle.card.numberTotal")} value={String(ev.total)} />
          <Stat label={t("vehicle.card.numerologyNumber")} value={String(ev.reduced)} sub={ev.master ? t("vehicle.card.readsAs", { defaultValue: "reads as {{n}}", n: ev.root }) : undefined} />
        </div>

        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8E4F43]">{t("vehicle.card.interpretation")}</p>
          <p className="mt-0.5 text-sm font-semibold text-[#54202e]">{ev.symbol} {ev.planet} · {ev.theme.keywords}</p>
          <p className="mt-1 text-sm leading-snug text-[#45232a]">{shortMeaning(ev.theme.text)}</p>
          <p data-testid="planet-convention" className="mt-1 text-[11.5px] leading-snug text-[#805B58]">
            {t("vehicle.card.conventionBase", { defaultValue: "Planet from the common Indian numerology table (1 Sun … 9 Mars)." })}
            {compat.lines.some((l) => l.byConvention) && " " + t("vehicle.card.conventionNodes", { defaultValue: "Rahu and Ketu are read like Saturn and Mars when comparing friendship." })}
          </p>
        </div>

        <div>
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#8E4F43]">{t("vehicle.card.why")}</p>
          <ul className="mt-1 space-y-1 text-[13.5px] leading-snug text-[#45232a]">
            {explain(ev, compat).map((l) => <li key={l}>{l.replace(" (Rahu and Ketu are read by convention.)", "")}</li>)}
          </ul>
          <p data-testid="score-line" className="mt-1.5 text-[12.5px] font-semibold text-[#54202e]">
            {t("vehicle.card.score", { defaultValue: "Score" })} {compat.points > 0 ? "+" + compat.points : compat.points} {t("vehicle.card.scoreOf", { defaultValue: "(each line: same +2, friend +1, neutral 0, not a friend −1)" })} → {t("vehicle.label." + compat.label, { defaultValue: compat.label })}
          </p>
        </div>

        <div className="mt-auto grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
          <button type="button" onClick={() => onToggleSave(number)} aria-pressed={saved} aria-label={saved ? t("vehicle.card.removeSaved", { number }) : t("vehicle.card.saveNumber", { number })} className={action}>
            <Heart size={14} aria-hidden="true" fill={saved ? "currentColor" : "none"} /> {saved ? t("common.saved") : t("common.save")}
          </button>
          <button type="button" onClick={copy} aria-label={t("vehicle.card.copyNumber", { number })} className={action}>
            <Copy size={14} aria-hidden="true" /> {t("common.copy")}
          </button>
          <button type="button" onClick={share} aria-label={t("vehicle.card.shareNumber", { number })} className={action}>
            <Share2 size={14} aria-hidden="true" /> {t("common.share")}
          </button>
          <button type="button" onClick={() => onToggleCompare(number)} aria-pressed={inCompare} disabled={!inCompare && compareFull} aria-label={inCompare ? t("vehicle.card.removeCompare", { number }) : t("vehicle.card.compareNumber", { number })} className={`${action} disabled:cursor-not-allowed disabled:opacity-50`}>
            <GitCompareArrows size={14} aria-hidden="true" /> {inCompare ? t("vehicle.card.added") : t("vehicle.card.compare")}
          </button>
        </div>
        <p role="status" aria-live="polite" className="h-4 text-center text-xs font-semibold text-[#54202e]">{note && <><Check size={12} className="mr-1 inline" aria-hidden="true" />{note}</>}</p>
      </div>
    </li>
  );
}
