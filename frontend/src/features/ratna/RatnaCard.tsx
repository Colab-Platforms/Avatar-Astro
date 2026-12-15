import { useId, useState } from "react";
import RatnaImage from "./RatnaImage";
import { hindiLine, stoneLabel } from "./ratnaCatalog";
import { ordinal } from "./format";
import { useRatnaText } from "./ratnaText";
import type { StoneAssessment } from "./types";

/** English name with the Hindi name and transliteration beneath it. */
export const StoneName = ({
  stone,
  as: Tag = "h3",
  className = "",
  hindiClassName = "",
  testId,
  shownName,
}: {
  stone: Pick<StoneAssessment["stone"], "key" | "name" | "hindi" | "sanskrit">;
  as?: "h2" | "h3" | "h4" | "p";
  className?: string;
  hindiClassName?: string;
  testId?: string;
  /** The name in the reader's language; the English name when absent. */
  shownName?: string;
}) => (
  <>
    <Tag className={className} data-testid={testId}>
      {shownName ?? stone.name}
    </Tag>
    <p className={hindiClassName} lang="hi" data-testid={testId ? `${testId}-hindi` : undefined}>
      {hindiLine(stone)}
    </p>
  </>
);

const houseKind = (h: number, name: (k: string) => string) => {
  const k: string[] = [];
  if ([1, 4, 7, 10].includes(h)) k.push("kendra");
  if ([1, 5, 9].includes(h)) k.push("trikona");
  if ([6, 8, 12].includes(h)) k.push("dusthana");
  return k.length ? ` (${name(k.join("/"))})` : "";
};

const Cell = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <li className="min-w-0 rounded-lg border border-[#54202e]/20 bg-[#FFF8F3] px-3 py-2">
    <p className="text-[0.7rem] font-semibold uppercase tracking-[0.14em] text-[#805B58]">{label}</p>
    <p className="mt-0.5 break-words text-[0.95rem] leading-snug text-[#45232a]">{children}</p>
  </li>
);

/** The calculated facts about a Ratna's planet. Anything the engine did not compute reads "Not calculated". */
export const FactGrid = ({ a }: { a: StoneAssessment }) => {
  const { t, g, r, n } = useRatnaText();
  const p = a.profile;
  const motion = [p.retrograde && p.planet !== "Rahu" && p.planet !== "Ketu" ? t("ratnaResult.retrograde") : null, p.combust ? t("ratnaResult.combust") : null]
    .filter(Boolean)
    .join(", ");
  return (
    <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2" aria-label={t("ratnaResult.facts.label", { stone: n.stone(a.stone.name) })}>
      <Cell label={t("ratnaResult.planet")}>{n.planet(a.planet)}</Cell>
      <Cell label={t("ratnaResult.facts.sign")}>{g("rashi", p.sign)}</Cell>
      <Cell label={t("ratnaResult.facts.house")}>
        {t("ratnaText.house", { house: n.ord(ordinal(p.house)) })}{houseKind(p.house, n.kinds)}
      </Cell>
      <Cell label={t("ratnaResult.facts.lordship")}>
        {p.housesOwned.length
          ? t("ratnaText.house", { house: p.housesOwned.map((h) => n.ord(ordinal(h))).join(` ${t("ratnaText.and")} `) })
          : t("ratnaResult.facts.noSign")}
      </Cell>
      <Cell label={t("ratnaResult.chart.nakshatra")}>
        {g("nakshatra", p.nakshatra)}, {t("ratnaText.pada", { n: p.pada })}
      </Cell>
      <Cell label={t("ratnaResult.facts.dignity")}>{p.dignity === "not assessed" ? t("ratnaResult.facts.dignityNodes") : n.dignity(p.dignity)}</Cell>
      {motion && <Cell label={t("ratnaResult.facts.motion")}>{motion}</Cell>}
      <Cell label={t("ratnaResult.facts.dasha")}>{a.dashaNote ? r(a.dashaNote) : t("ratnaResult.facts.notRunning")}</Cell>
    </ul>
  );
};

/**
 * Compact consultation-style card for an alternative or cautioned Ratna.
 * "View Details" opens the chart-specific reasoning in place.
 */
const RatnaCard = ({ a, index = 0 }: { a: StoneAssessment; index?: number }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  const { t, r, n } = useRatnaText();
  const caution = a.category === "caution";
  const planetRole = a.functional.houses.length
    ? t("ratnaResult.card.lordOf", { planet: n.planet(a.planet), houses: a.functional.houses.map((h) => n.ord(ordinal(h))).join(` ${t("ratnaText.and")} `) })
    : t("ratnaResult.card.ownsNoSign", { planet: n.planet(a.planet) });
  return (
    <li
      data-testid={`ratna-card-${a.stone.key}`}
      data-category={a.category}
      className="ratna-lift ratna-reveal flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#54202e]/25 bg-[#FFF8F3]"
      style={{ ["--i" as string]: Math.min(index, 5) } as React.CSSProperties}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#FCEAE1]">
        <RatnaImage stone={a.stone} className="!aspect-auto h-full w-full" />
        <span
          className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold tracking-wide ${
            caution ? "bg-[#FFF8F3] text-[#54202e] ring-1 ring-[#B96F58]" : "bg-[#54202e] text-[#FCEAE1]"
          }`}
        >
          {t(caution ? "ratnaResult.card.caution" : "ratnaResult.card.alternative")}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <StoneName
          stone={a.stone}
          shownName={n.stone(a.stone.name)}
          className="font-home-serif text-xl font-semibold leading-tight text-[#54202e]"
          hindiClassName="text-base text-[#805B58]"
        />
        <p className="text-sm text-[#45232a]">{planetRole}</p>
        <p className="text-sm leading-relaxed text-[#805B58]">{r(a.reasons[0])}</p>
        <button
          type="button"
          className="ratna-btn-ghost mt-auto inline-flex items-center justify-center text-sm font-semibold"
          aria-expanded={open}
          aria-controls={`${id}-details`}
          onClick={() => setOpen((o) => !o)}
        >
          {t(open ? "ratnaResult.card.hide" : "ratnaResult.card.view")}
        </button>
        {open && (
          <div id={`${id}-details`} className="space-y-3 border-t border-[#54202e]/15 pt-3 text-sm text-[#805B58]">
            <FactGrid a={a} />
            <div>
              <h4 className="font-semibold text-[#54202e]">{t(caution ? "ratnaResult.card.whyCaution" : "ratnaResult.card.why")}</h4>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {a.reasons.map((x) => (
                  <li key={x}>{r(x)}</li>
                ))}
              </ul>
            </div>
            {a.cautions.length > 0 && (
              <div>
                <h4 className="font-semibold text-[#54202e]">{t("ratnaResult.card.concerns")}</h4>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {a.cautions.map((c) => (
                    <li key={c}>{r(c)}</li>
                  ))}
                </ul>
              </div>
            )}
            <p>{r(a.stone.significance[0])}</p>
            <p className="text-xs text-[#805B58]">
              {t("ratnaResult.card.disclaimer", { stone: stoneLabel({ ...a.stone, name: n.stone(a.stone.name) }) })}
            </p>
          </div>
        )}
      </div>
    </li>
  );
};

export default RatnaCard;
