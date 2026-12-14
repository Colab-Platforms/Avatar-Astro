import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useGlossary } from "@/i18n/glossary";
import { rashiWithVedic } from "@/lib/rashiNames";
import type { HouseInfo, KundaliResult } from "./types";
import { GRAHA_DEVANAGARI, GRAHA_ORDER, GRAHA_SYMBOL, drishtiOf, signDignity, type Drishti } from "./grahaInfo";

// North Indian style chart (diamond layout) drawn from the CALCULATED chart. The 1st house is always the top centre diamond and
// houses run anticlockwise; the sign number inside each house is the sign that falls in that house. Nothing is invented: it
// only places the grahas the server already calculated.
//
// Three layers of explanation, all from THIS chart's data (D1 or D9):
//  - each house is a button: hover/focus shows what the house means and what it holds; a tap keeps the card open;
//  - each planet label is a button too, with its meaning, placement and what the placement suggests;
//  - the eye chips under the chart switch on one planet's graha drishti: the houses it aspects are highlighted on the chart and
//    explained below it. Aspects come only from the server's `houses[].aspectedBy`, never from where a label happens to be drawn.

// Graha names as written in the chart: the Sanskrit/Hindi name (the English name is given in the cards).
const GRAHA_NAME: Record<string, string> = { Sun: "Surya", Moon: "Chandra", Mars: "Mangal", Mercury: "Budh", Jupiter: "Guru", Venus: "Shukra", Saturn: "Shani", Rahu: "Rahu", Ketu: "Ketu" };
const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];

// Text anchor (centre) of each house in a 400x400 viewBox, houses 1..12.
const CENTRES: [number, number][] = [
  [200, 95], [100, 40], [40, 100], [100, 200], [40, 300], [100, 360],
  [200, 305], [300, 360], [360, 300], [300, 200], [360, 100], [300, 40],
];
const SIGN_NUM_POS: [number, number][] = [
  [200, 150], [100, 70], [70, 100], [150, 200], [70, 300], [100, 330],
  [200, 250], [300, 330], [330, 300], [250, 200], [330, 100], [300, 70],
];
// The region of each house (the same twelve areas the lines of the chart enclose), houses 1..12.
const REGIONS: string[] = [
  "200,2 299,101 200,200 101,101",
  "2,2 200,2 101,101",
  "2,2 101,101 2,200",
  "2,200 101,101 200,200 101,299",
  "2,200 101,299 2,398",
  "2,398 101,299 200,398",
  "200,398 101,299 200,200 299,299",
  "200,398 299,299 398,398",
  "398,398 299,299 398,200",
  "398,200 299,299 200,200 299,101",
  "398,200 299,101 398,2",
  "398,2 299,101 200,2",
];
// Where a drishti line starts and ends: a point well inside each house, so the lines never run over the house labels.
const ANCHOR: [number, number][] = [
  [200, 120], [100, 55], [55, 100], [125, 200], [55, 300], [100, 345],
  [200, 280], [300, 345], [345, 300], [275, 200], [345, 100], [300, 55],
];

type Sel = { kind: "house"; house: number } | { kind: "planet"; planet: string };
const same = (a: Sel | null, b: Sel | null) =>
  !!a && !!b && a.kind === b.kind && (a.kind === "house" ? a.house === (b as { house: number }).house : a.planet === (b as { planet: string }).planet);

interface Props {
  title: string;
  /** Lagna sign (English name) for this chart. */
  lagnaSign: string;
  grahas: { planet: string; sign: string; house: number }[];
  /** The calculated details of each house of THIS chart. Without them the cards say the lord and aspects are unavailable. */
  houses?: HouseInfo[] | null;
  testId?: string;
}

export const BirthChartDiagram = ({ title, lagnaSign, grahas, houses, testId }: Props) => {
  const { t } = useTranslation();
  const { g } = useGlossary();
  const uid = useId();
  const [hover, setHover] = useState<Sel | null>(null);
  const [pinned, setPinned] = useState<Sel | null>(null);
  const [eye, setEye] = useState<string | null>(null);
  const figureRef = useRef<HTMLElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const grahaName = (planet: string) => t(`birthChart.graha.${planet}`, { defaultValue: GRAHA_NAME[planet] ?? planet });
  const grahaFull = (planet: string) => (grahaName(planet) === g("planet", planet) ? grahaName(planet) : `${grahaName(planet)} (${g("planet", planet)})`);
  const lagnaIdx = SIGNS.indexOf(lagnaSign);
  const byHouse = new Map<number, string[]>();
  for (const gr of grahas) byHouse.set(gr.house, [...(byHouse.get(gr.house) ?? []), gr.planet]);
  const label = grahas.map((gr) => t("birthChart.diagram.grahaInHouse", { name: grahaName(gr.planet), planet: g("planet", gr.planet), house: gr.house })).join(", ");

  const active = pinned ?? hover;
  const activeHouse = active?.kind === "house" ? active.house : null;
  const activePlanet = active?.kind === "planet" ? active.planet : null;
  const present = GRAHA_ORDER.filter((p) => grahas.some((gr) => gr.planet === p));
  const eyeAt = eye ? grahas.find((gr) => gr.planet === eye) : undefined;
  const drishti: Drishti | null = eyeAt ? drishtiOf(eyeAt.planet, eyeAt.house, houses) : null;
  const targetHouses = new Set(drishti?.targets.map((x) => x.house) ?? []);

  // A tap or click elsewhere, or Escape, puts a kept-open card away.
  useEffect(() => {
    if (pinned === null) return;
    const away = (e: Event) => {
      const el = e.target as Element;
      if (!figureRef.current?.contains(el) && !el.closest?.("[data-chart-card]")) setPinned(null);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setPinned(null); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [pinned]);

  const info = (house: number): HouseInfo | undefined => houses?.find((h) => h.house === house);
  const toggle = (s: Sel) => setPinned((p) => (same(p, s) ? null : s));
  const keyToggle = (s: Sel) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(s); }
  };
  const showAspects = (planet: string) => { setEye(planet); setPinned(null); setHover(null); };

  return (
    <figure ref={figureRef} className="m-0 min-w-0" data-testid={testId}>
      <div ref={boxRef} className="relative w-full max-w-[420px]" onMouseLeave={() => setHover(null)}>
        <svg viewBox="0 0 400 400" role="group" aria-label={t("birthChart.diagram.aria", { title, lagna: rashiWithVedic(lagnaSign), label })} className="block h-auto w-full">
          <defs>
            <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <polygon points="0,0 10,5 0,10" fill="#722e40" />
            </marker>
          </defs>
          <rect x="2" y="2" width="396" height="396" fill="#FFF8F3" stroke="#54202e" strokeWidth="2" />
          {/* Drishti highlight sits under everything else, so the chart's lines and labels stay readable. */}
          {drishti && REGIONS.map((points, i) => {
            const house = i + 1;
            const isSource = house === drishti.fromHouse;
            const isTarget = targetHouses.has(house);
            if (!isSource && !isTarget) return null;
            return (
              <polygon
                key={`d${house}`}
                points={points}
                data-drishti={isSource ? "source" : "target"}
                data-drishti-house={house}
                fill={isSource ? "#B96F58" : "#722e40"}
                fillOpacity={isSource ? 0.28 : 0.13}
                stroke={isTarget ? "#722e40" : "none"}
                strokeWidth={isTarget ? 2.5 : 0}
                strokeDasharray={isTarget ? "6 4" : undefined}
                pointerEvents="none"
              />
            );
          })}
          {/* The clickable house areas sit under the lines and labels so the chart looks exactly as before. */}
          {REGIONS.map((points, i) => {
            const house = i + 1;
            const sel: Sel = { kind: "house", house };
            const on = activeHouse === house;
            const isPinned = same(pinned, sel);
            const sign = SIGNS[(lagnaIdx + i) % 12];
            return (
              <polygon
                key={house}
                points={points}
                role="button"
                tabIndex={0}
                aria-pressed={isPinned}
                aria-expanded={on}
                aria-controls={on ? `${uid}-card` : undefined}
                aria-label={t("birthChart.houseTip.title", { n: house, name: t(`birthChart.houses.${house}.name`) }) + (lagnaIdx >= 0 ? `, ${g("rashi", sign)}` : "")}
                data-house={house}
                fill={on ? "#B96F58" : "transparent"}
                fillOpacity={on ? (isPinned ? 0.3 : 0.18) : 0}
                stroke={isPinned ? "#B96F58" : "none"}
                strokeWidth={isPinned ? 4 : 0}
                strokeLinejoin="round"
                className="cursor-pointer outline-none transition-[fill-opacity] duration-150 focus-visible:[stroke:#722e40] focus-visible:[stroke-width:4px]"
                onMouseEnter={() => setHover(sel)}
                onFocus={() => setHover(sel)}
                onBlur={() => setHover((h) => (same(h, sel) ? null : h))}
                onClick={() => toggle(sel)}
                onKeyDown={keyToggle(sel)}
              />
            );
          })}
          <path d="M2 2 L398 398 M398 2 L2 398 M200 2 L398 200 L200 398 L2 200 Z" fill="none" stroke="#54202e" strokeWidth="1.5" pointerEvents="none" />
          {drishti && drishti.targets.map((x) => {
            const [x1, y1] = ANCHOR[drishti.fromHouse - 1];
            const [x2, y2] = ANCHOR[x.house - 1];
            return <line key={`l${x.house}`} data-drishti-line={x.house} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#722e40" strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="4 3" markerEnd={`url(#${uid}-arrow)`} pointerEvents="none" />;
          })}
          {CENTRES.map(([x, y], i) => {
            const house = i + 1;
            const signNum = ((lagnaIdx + i) % 12) + 1;
            const ps = byHouse.get(house) ?? [];
            const [sx, sy] = SIGN_NUM_POS[i];
            const small = ps.length > 3;
            const size = small ? 11 : 13;
            const step = small ? 13 : 16;
            return (
              <g key={house}>
                <text x={sx} y={sy} textAnchor="middle" fontSize="13" fill="#805B58" pointerEvents="none">{signNum}</text>
                {ps.map((p, j) => {
                  const name = grahaName(p);
                  const ty = y + (j - (ps.length - 1) / 2) * step;
                  const w = Math.max(24, name.length * size * 0.62 + 8);
                  const sel: Sel = { kind: "planet", planet: p };
                  const on = activePlanet === p;
                  const isPinned = same(pinned, sel);
                  const dignity = signDignity(p, grahas.find((gr) => gr.planet === p)?.sign ?? "");
                  const labelFill = dignity === "exalted" ? "#2f7d4f" : dignity === "debilitated" ? "#a3472b" : "#45232a";
                  return (
                    <g
                      key={p}
                      role="button"
                      tabIndex={0}
                      data-planet={p}
                      aria-pressed={isPinned}
                      aria-expanded={on}
                      aria-controls={on ? `${uid}-card` : undefined}
                      aria-label={t("birthChart.planetTip.title", { name, english: g("planet", p) }) + `, ${t("birthChart.planetTip.placementLine", { house, houseName: t(`birthChart.houses.${house}.name`), sign: g("rashi", grahas.find((gr) => gr.planet === p)?.sign ?? "") })}`}
                      className="cursor-pointer outline-none [&:focus-visible>rect]:[stroke:#722e40] [&:focus-visible>rect]:[stroke-width:2px]"
                      onMouseEnter={() => setHover(sel)}
                      onFocus={() => setHover(sel)}
                      onBlur={() => setHover((h) => (same(h, sel) ? null : h))}
                      onClick={(e) => { e.stopPropagation(); toggle(sel); }}
                      onKeyDown={keyToggle(sel)}
                    >
                      <rect
                        x={x - w / 2}
                        y={ty - size + 1}
                        width={w}
                        height={size + 4}
                        rx={4}
                        fill={on || eye === p ? "#B96F58" : "#FFF8F3"}
                        fillOpacity={on || eye === p ? 0.35 : 0.001}
                        stroke={isPinned ? "#722e40" : "none"}
                        strokeWidth={isPinned ? 1.5 : 0}
                      />
                      <text x={x} y={ty} textAnchor="middle" fontSize={size} fontWeight="700" fill={labelFill} pointerEvents="none">{name}</text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>

        {activeHouse !== null && (
          <FloatingCard id={`${uid}-card`} anchor={boxRef} pinned={same(pinned, active)} keyOf={`h${activeHouse}`} testId="house-card" dataHouse={activeHouse} ariaLabel={t("birthChart.houseTip.title", { n: activeHouse, name: t(`birthChart.houses.${activeHouse}.name`) })}>
            <HouseCardBody
              house={activeHouse}
              info={info(activeHouse)}
              sign={lagnaIdx >= 0 ? SIGNS[(lagnaIdx + activeHouse - 1) % 12] : null}
              occupants={grahas.filter((gr) => gr.house === activeHouse).map((gr) => gr.planet)}
              pinned={same(pinned, active)}
              onClose={() => setPinned(null)}
              grahaFull={grahaFull}
              rashi={(s) => g("rashi", s)}
            />
          </FloatingCard>
        )}
        {activePlanet !== null && (() => {
          const at = grahas.find((gr) => gr.planet === activePlanet)!;
          return (
            <FloatingCard id={`${uid}-card`} anchor={boxRef} pinned={same(pinned, active)} keyOf={`p${activePlanet}`} testId="planet-card" dataPlanet={activePlanet} ariaLabel={t("birthChart.planetTip.title", { name: grahaName(activePlanet), english: g("planet", activePlanet) })}>
              <PlanetCardBody
                planet={activePlanet}
                name={grahaName(activePlanet)}
                english={g("planet", activePlanet)}
                house={at.house}
                sign={at.sign}
                rashi={(s) => g("rashi", s)}
                pinned={same(pinned, active)}
                canShowAspects={!!houses}
                onClose={() => setPinned(null)}
                onShowAspects={() => showAspects(activePlanet)}
              />
            </FloatingCard>
          );
        })()}
      </div>
      <figcaption className="mt-1 text-center font-home-serif text-sm font-semibold text-[#54202e]">{title}</figcaption>
      <p className="mt-1 text-center text-xs text-[#805B58]">{t("birthChart.houseTip.hint")}</p>
      <div className="bc-key" aria-hidden>
        <span><i style={{ background: "#2f7d4f" }} />{t("birthChart.diagram.keyExalted", { defaultValue: "Exalted" })}</span>
        <span><i style={{ background: "#a3472b" }} />{t("birthChart.diagram.keyDebilitated", { defaultValue: "Debilitated" })}</span>
        <span><i style={{ background: "#45232a" }} />{t("birthChart.diagram.keyNormal", { defaultValue: "Normal" })}</span>
      </div>

      {houses && present.length > 0 && (
        <div className="mt-2" data-testid="drishti-controls">
          <p className="m-0 text-center text-xs font-semibold text-[#54202e]">{t("birthChart.drishti.heading")}</p>
          <div className="mt-1.5 flex flex-wrap justify-center gap-1.5">
            {present.map((p) => {
              const on = eye === p;
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={on}
                  aria-label={t("birthChart.drishti.chipLabel", { name: grahaFull(p) })}
                  data-eye={p}
                  onClick={() => setEye(on ? null : p)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58] ${on ? "border-[#722e40] bg-[#722e40] text-[#FFF8F3]" : "border-[#B96F58]/60 bg-[#FFF8F3] text-[#54202e] hover:bg-[#FCEAE1]"}`}
                >
                  {on ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
                  {grahaName(p)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {eye && eyeAt && (
        <DrishtiPanel
          drishti={drishti}
          planet={eye}
          fromHouse={eyeAt.house}
          grahaFull={grahaFull}
          onClear={() => setEye(null)}
        />
      )}

      {houses && <p className="mt-2 text-center text-[11px] leading-snug text-[#805B58]" data-testid="aspect-convention">{t("birthChart.houseTip.convention")}</p>}
    </figure>
  );
};

// ---------------------------------------------------------------------------------------------------------------------------
// Cards

// The card floats over the page (fixed, in the body), so it is never clipped by the chart's container or the page. On a phone it is a
// bottom sheet. On wider screens it opens directly BELOW the chart it belongs to, over that chart's caption and hint only: beside the
// chart there is usually the other chart (D1 and D9 sit side by side), which must stay readable. If there is no room below, it slides
// up over the lower part of its own chart instead. A card that is only hovered ignores the pointer, so it cannot flicker.
const CARD_MIN_W = 320;
const CARD_MAX_H = 620;
const CARD_MIN_BELOW = 220;
function cardPlacement(box: HTMLElement | null): CSSProperties {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw < 640 || !box) return { position: "fixed", left: 8, right: 8, bottom: 8, maxHeight: "62vh" };
  const r = box.getBoundingClientRect();
  const width = Math.min(Math.max(r.width, CARD_MIN_W), vw - 16);
  const left = Math.max(8, Math.min(r.left, vw - width - 8));
  const below = vh - (r.bottom + 8) - 8;
  if (below >= CARD_MIN_BELOW) return { position: "fixed", left, top: r.bottom + 8, width, maxHeight: Math.min(CARD_MAX_H, below) };
  const maxHeight = Math.min(CARD_MAX_H, vh - 16);
  return { position: "fixed", left, top: Math.max(8, vh - maxHeight - 8), width, maxHeight };
}

interface FloatingProps {
  id: string;
  anchor: React.RefObject<HTMLElement>;
  pinned: boolean;
  keyOf: string;
  testId: string;
  ariaLabel: string;
  dataHouse?: number;
  dataPlanet?: string;
  children: ReactNode;
}

const FloatingCard = ({ id, anchor, pinned, keyOf, testId, ariaLabel, dataHouse, dataPlanet, children }: FloatingProps) => {
  const [place, setPlace] = useState<CSSProperties>({ position: "fixed", visibility: "hidden" });
  useLayoutEffect(() => {
    const update = () => setPlace(cardPlacement(anchor.current));
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => { window.removeEventListener("resize", update); window.removeEventListener("scroll", update, true); };
  }, [anchor, keyOf]);

  return createPortal(
    <div
      id={id}
      data-chart-card
      role="dialog"
      aria-label={ariaLabel}
      data-testid={testId}
      data-house={dataHouse}
      data-planet={dataPlanet}
      className={`z-50 overflow-y-auto rounded-xl border border-[#B96F58] bg-[#FFF8F3] p-3 text-left text-[13px] leading-snug text-[#45232A] shadow-lg ${pinned ? "" : "pointer-events-none"}`}
      style={place}
    >
      {children}
    </div>,
    document.body,
  );
};

const CardHeader = ({ title, pinned, onClose, closeLabel, sub }: { title: ReactNode; pinned: boolean; onClose: () => void; closeLabel: string; sub?: ReactNode }) => (
  <div className="mb-1.5 flex items-start justify-between gap-2">
    <div>
      <h4 className="m-0 text-sm font-bold uppercase tracking-wide text-[#54202E]">{title}</h4>
      {sub && <div className="text-[12px] text-[#805B58]">{sub}</div>}
    </div>
    {pinned && (
      <button type="button" onClick={onClose} aria-label={closeLabel} className="-mr-1 -mt-1 rounded p-1 text-[#805B58] hover:bg-[#FCEAE1]"><X className="h-4 w-4" /></button>
    )}
  </div>
);

interface HouseBodyProps {
  house: number;
  info: HouseInfo | undefined;
  sign: string | null;
  occupants: string[];
  pinned: boolean;
  onClose: () => void;
  grahaFull: (p: string) => string;
  rashi: (s: string) => string;
}

const HouseCardBody = ({ house, info, sign, occupants, pinned, onClose, grahaFull, rashi }: HouseBodyProps) => {
  const { t } = useTranslation();
  const shownSign = info?.sign ?? sign;
  const planets = info?.planets ?? occupants;
  const aspects = info?.aspectedBy ?? null;
  const occupantList = planets.length ? (
    <ul className="m-0 list-disc pl-4">
      {planets.map((p) => <li key={p}><span className="font-semibold">{grahaFull(p)}</span>: {t(`birthChart.planetInfo.${p}.themes`)}</li>)}
    </ul>
  ) : t("birthChart.houseTip.none");

  return (
    <>
      <CardHeader title={t("birthChart.houseTip.title", { n: house, name: t(`birthChart.houses.${house}.name`) })} pinned={pinned} onClose={onClose} closeLabel={t("birthChart.houseTip.close")} />
      <Row label={t("birthChart.houseTip.lifeAreas")}>{t(`birthChart.houses.${house}.areas`)}</Row>
      {shownSign && <Row label={t("birthChart.houseTip.sign")}>{rashiWithVedic(shownSign)}</Row>}

      {info ? (
        <>
          <Row label={t("birthChart.houseTip.lord")}>{t("birthChart.houseTip.lordIn", { lord: grahaFull(info.lord), house: info.lordPlacement.house, sign: rashi(info.lordPlacement.sign) })}</Row>
          <Row label={t("birthChart.houseTip.occupants")}>{occupantList}</Row>
          <Row label={t("birthChart.houseTip.aspects")}>
            {aspects && aspects.length ? (
              <ul className="m-0 list-disc pl-4">
                {aspects.map((a) => <li key={a.planet}>{t("birthChart.houseTip.aspectLine", { planet: grahaFull(a.planet), from: a.fromHouse, n: a.aspect })}</li>)}
              </ul>
            ) : t("birthChart.houseTip.noAspects")}
          </Row>
          <Row label={t("birthChart.houseTip.meaning")}>{t(`birthChart.houses.${house}.meaning`)}</Row>
          <Row label={t("birthChart.houseTip.thisChart")}>
            {t("birthChart.houseTip.summary", {
              n: house,
              sign: rashi(info.sign),
              lord: grahaFull(info.lord),
              lordHouse: info.lordPlacement.house,
              occupants: planets.length ? t("birthChart.houseTip.summaryOccupied", { planets: planets.map(grahaFull).join(", ") }) : t("birthChart.houseTip.summaryEmpty"),
              aspects: aspects && aspects.length ? t("birthChart.houseTip.summaryAspected", { planets: aspects.map((a) => grahaFull(a.planet)).join(", ") }) : t("birthChart.houseTip.summaryNoAspects"),
            })}
          </Row>
        </>
      ) : (
        <>
          <Row label={t("birthChart.houseTip.occupants")}>{occupantList}</Row>
          <Row label={t("birthChart.houseTip.meaning")}>{t(`birthChart.houses.${house}.meaning`)}</Row>
          <p className="m-0 mt-1 text-[12px] text-[#805B58]">{t("birthChart.houseTip.unavailable")}</p>
        </>
      )}
    </>
  );
};

interface PlanetBodyProps {
  planet: string;
  name: string;
  english: string;
  house: number;
  sign: string;
  rashi: (s: string) => string;
  pinned: boolean;
  canShowAspects: boolean;
  onClose: () => void;
  onShowAspects: () => void;
}

const PlanetCardBody = ({ planet, name, english, house, sign, rashi, pinned, canShowAspects, onClose, onShowAspects }: PlanetBodyProps) => {
  const { t } = useTranslation();
  const dignity = signDignity(planet, sign);
  const houseName = t(`birthChart.houses.${house}.name`);
  return (
    <>
      <CardHeader
        title={<><span aria-hidden className="mr-1 font-normal">{GRAHA_SYMBOL[planet]}</span>{t("birthChart.planetTip.title", { name, english })}</>}
        sub={<span lang="hi">{GRAHA_DEVANAGARI[planet]}</span>}
        pinned={pinned}
        onClose={onClose}
        closeLabel={t("birthChart.planetTip.close")}
      />
      <Row label={t("birthChart.planetTip.meaning")}>{t(`birthChart.planetInfo.${planet}.themes`)}</Row>
      <Row label={t("birthChart.planetTip.everyday")}>{t(`birthChart.planetInfo.${planet}.everyday`)}</Row>
      <Row label={t("birthChart.planetTip.placement")}>{t("birthChart.planetTip.placementLine", { house, houseName, sign: rashiWithVedic(sign) })}</Row>
      <Row label={t("birthChart.planetTip.significance")}>
        {t("birthChart.planetTip.significanceText", { name, themes: t(`birthChart.planetInfo.${planet}.themes`), house, areas: t(`birthChart.houses.${house}.areas`) })}
        {dignity && <span className="mt-1 block">{t(`birthChart.planetTip.dignity_${dignity}`, { name, sign: rashi(sign) })}</span>}
      </Row>
      <p className="m-0 mb-1.5 text-[11px] italic text-[#805B58]">{t("birthChart.planetTip.note")}</p>
      {pinned && canShowAspects && (
        <button
          type="button"
          onClick={onShowAspects}
          data-testid="planet-show-aspects"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#722e40] px-3 py-1 text-[12px] font-semibold text-[#722e40] hover:bg-[#722e40] hover:text-[#FFF8F3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden />
          {t("birthChart.planetTip.showAspects", { name })}
        </button>
      )}
    </>
  );
};

// ---------------------------------------------------------------------------------------------------------------------------
// Drishti explanation (inline under the chart, so it never covers the chart)

interface DrishtiProps {
  drishti: Drishti | null;
  planet: string;
  fromHouse: number;
  grahaFull: (p: string) => string;
  onClear: () => void;
}

const DrishtiPanel = ({ drishti, planet, fromHouse, grahaFull, onClear }: DrishtiProps) => {
  const { t } = useTranslation();
  const name = grahaFull(planet);
  const themes = t(`birthChart.planetInfo.${planet}.themes`);
  return (
    <section data-testid="drishti-panel" data-planet={planet} aria-live="polite" className="mt-2 rounded-xl border border-[#B96F58]/70 bg-[#FFF8F3] p-3 text-left text-[13px] leading-snug text-[#45232A]">
      <div className="mb-1 flex items-start justify-between gap-2">
        <h4 className="m-0 flex items-center gap-1.5 text-sm font-bold text-[#54202E]">
          <Eye className="h-4 w-4" aria-hidden />
          {drishti && drishti.targets.length ? t("birthChart.drishti.from", { name, house: fromHouse }) : name}
        </h4>
        <button type="button" onClick={onClear} className="shrink-0 rounded px-1.5 py-0.5 text-[11px] font-semibold text-[#805B58] hover:bg-[#FCEAE1]">{t("birthChart.drishti.clear")}</button>
      </div>

      {!drishti ? (
        <p className="m-0">{t("birthChart.drishti.unavailable")}</p>
      ) : drishti.targets.length === 0 ? (
        <p className="m-0" data-testid="drishti-none">{t("birthChart.drishti.none", { name, house: fromHouse })}</p>
      ) : (
        <>
          <div className="mb-2 flex flex-wrap gap-3 text-[11px] text-[#805B58]">
            <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm bg-[#B96F58]/50" />{t("birthChart.drishti.legendSource")}</span>
            <span className="inline-flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm border border-dashed border-[#722e40] bg-[#722e40]/15" />{t("birthChart.drishti.legendTarget")}</span>
          </div>
          <ul className="m-0 list-none space-y-2 p-0">
            {drishti.targets.map((x) => (
              <li key={x.house} data-drishti-target={x.house} className="rounded-lg border border-[#E8D6BB] bg-white/60 p-2">
                <div className="font-semibold text-[#54202E]">{t("birthChart.drishti.targetTitle", { house: x.house, houseName: t(`birthChart.houses.${x.house}.name`) })}</div>
                <div className="text-[11px] uppercase tracking-wide text-[#722e40]">
                  {x.aspect === 7 ? t("birthChart.drishti.kind_7") : t("birthChart.drishti.kind_special", { n: x.aspect, name })}
                </div>
                <p className="m-0 mt-1">{t("birthChart.drishti.houseAspect", { name, themes, areas: t(`birthChart.houses.${x.house}.areas`) })}</p>
                {x.planets.length ? (
                  <p className="m-0 mt-1" data-testid="drishti-planet-aspect">{t("birthChart.drishti.planetAspect", { planets: x.planets.map(grahaFull).join(", ") })}</p>
                ) : (
                  <p className="m-0 mt-1 text-[#805B58]">{t("birthChart.drishti.emptyHouse")}</p>
                )}
                {x.mutual.length > 0 && <p className="m-0 mt-1 text-[#805B58]">{t("birthChart.drishti.mutual", { planets: x.mutual.map(grahaFull).join(", "), name })}</p>}
              </li>
            ))}
          </ul>
          <p className="m-0 mt-2 text-[11px] text-[#805B58]">{t("birthChart.drishti.difference")}</p>
        </>
      )}
    </section>
  );
};

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="mb-1.5">
    <div className="text-[11px] font-semibold uppercase tracking-wide text-[#722e40]">{label}</div>
    <div>{children}</div>
  </div>
);

export const D1Chart = ({ k }: { k: KundaliResult }) => {
  const { t } = useTranslation();
  return k.lagna && k.planets ? (
    <BirthChartDiagram testId="chart-d1" title={t("birthChart.diagram.d1")} lagnaSign={k.lagna.rashi.sign} houses={k.houses?.d1} grahas={k.planets.map((p) => ({ planet: p.planet, sign: p.rashi.sign, house: p.house }))} />
  ) : null;
};

export const D9Chart = ({ k }: { k: KundaliResult }) => {
  const { t } = useTranslation();
  return k.navamsa ? (
    <BirthChartDiagram testId="chart-d9" title={t("birthChart.diagram.d9")} lagnaSign={k.navamsa.lagna.sign} houses={k.houses?.d9} grahas={k.navamsa.planets.map((p) => ({ planet: p.planet, sign: p.rashi.sign, house: p.house }))} />
  ) : null;
};

export default BirthChartDiagram;
