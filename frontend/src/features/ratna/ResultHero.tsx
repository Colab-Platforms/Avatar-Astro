import { useTranslation } from "react-i18next";
import RatnaEmblem from "./RatnaEmblem";

const STARS: [number, number][] = [
  [6, 30], [14, 70], [24, 18], [76, 22], [88, 64], [94, 28], [60, 8], [40, 82],
];

const ResultHero = () => {
  const { t } = useTranslation();
  return (
  <header className="ratna-hero relative isolate overflow-hidden px-2 pb-1 pt-14 text-center sm:pt-3">
    <div className="ratna-hero-glow" aria-hidden="true" />
    {STARS.map(([x, y], i) => (
      <span
        key={i}
        aria-hidden="true"
        className={`ratna-star absolute h-[3px] w-[3px] rounded-full bg-[#B96F58] ${i > 4 ? "hidden sm:block" : ""}`}
        style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.5}s` }}
      />
    ))}
    <div className="ratna-reveal" style={{ ["--i" as string]: 0 }}>
      <RatnaEmblem size={48} className="mx-auto h-[40px] w-[40px] sm:h-[48px] sm:w-[48px]" />
      <p className="mt-1 text-xs font-semibold tracking-[0.28em] text-[#54202e]">{t("ratnaResult.eyebrow")}</p>
      <h1 className="mt-1 font-home-serif text-[1.4rem] font-semibold leading-tight text-[#54202e] min-[420px]:text-2xl sm:text-3xl lg:text-4xl">{t("ratnaResult.title")}</h1>
    </div>
  </header>
  );
};

export default ResultHero;
