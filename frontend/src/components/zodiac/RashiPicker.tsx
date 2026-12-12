import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { rashiPath, useZodiacText, zodiacSigns, type ZodiacSign } from "@/data/zodiacData";
import { zodiacImages } from "@/data/zodiacImages";

/**
 * All twelve Rashis in a compact grid: 2 columns on phones, 3 on tablets, 6 on wide screens. Each shows the Rashi's own line-art
 * illustration, the English name first and the Vedic name below; the selected one has a darker border and a deeper beige surface.
 * With `onSelect` each item is a button (the Daily Horoscope page); without it each is a link to that Rashi's profile.
 */
export default function RashiPicker({ selected, onSelect, testId = "rashi-picker" }: { selected: string; onSelect?: (s: ZodiacSign) => void; testId?: string }) {
  const { t } = useTranslation();
  const z = useZodiacText();
  const item = (s: ZodiacSign) => {
    const on = s.name === selected;
    const cls = `flex min-h-[56px] w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B96F58] motion-reduce:transition-none ${on ? "border-[#54202e] bg-[#F5DCD0] shadow-[inset_0_0_0_1px_#54202e]" : "border-[#54202e]/20 bg-[#FFF8F3] hover:border-[#54202e]/50 hover:bg-[#FCEAE1]"}`;
    const body = (
      <>
        <img src={zodiacImages[s.name]} alt="" aria-hidden="true" className="h-9 w-9 shrink-0 object-contain" />
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate font-semibold text-[#45232a]">{z.sign(s.name)}</span>
          <span className="block truncate text-[13px] text-[#805B58]">{z.vedic(s.name).split(" · ")[0].replace(/ Rashi$/, "")}</span>
        </span>
      </>
    );
    return onSelect ? (
      <li key={s.name}><button type="button" onClick={() => onSelect(s)} aria-pressed={on} aria-label={z.withVedic(s.name)} data-testid={`rashi-pick-${s.rashi}`} data-selected={on} className={cls}>{body}</button></li>
    ) : (
      <li key={s.name}><Link to={rashiPath(s)} aria-current={on ? "page" : undefined} aria-label={z.withVedic(s.name)} data-testid={`rashi-pick-${s.rashi}`} data-selected={on} className={cls}>{body}</Link></li>
    );
  };
  return (
    <ul role="list" aria-label={t("zodiac.landing.choose")} data-testid={testId} className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
      {zodiacSigns.map(item)}
    </ul>
  );
}
