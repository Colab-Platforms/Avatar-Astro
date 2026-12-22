import { useTranslation } from "react-i18next";
import { tarotCardName, tarotCardTopLabel, type TarotCard } from "@/data/tarotData";
import TarotArt from "./TarotArt";

const CINZEL = { fontFamily: "'Cinzel', Georgia, serif" } as const;
const LABEL_SHADOW = "0 1px 2px rgba(20,5,10,0.9)";

/**
 * A card face: the artwork with its Roman numeral and title set in the art's own top and bottom bands, in champagne gold and
 * ivory Cinzel. The card's box must be positioned (relative or absolute); sizes follow the box via container query units.
 */
export default function TarotCardFace({ card }: { card: TarotCard }) {
  const { t } = useTranslation();
  return (
    <span className="absolute inset-0 block overflow-hidden" style={{ containerType: "inline-size" }}>
      <TarotArt card={card} />
      <span
        className="absolute inset-x-0 top-[5.2%] block text-center font-semibold leading-none tracking-[0.18em] text-[#F0D9A0]"
        style={{ ...CINZEL, fontSize: "clamp(7px, 8.6cqw, 15px)", textShadow: LABEL_SHADOW }}
      >
        {tarotCardTopLabel(t, card)}
      </span>
      <span
        className="absolute inset-x-[7%] bottom-[3.6%] flex h-[9.4%] items-center justify-center text-center font-semibold uppercase leading-[1.1] tracking-[0.08em] text-[#F6EBD2] [text-wrap:balance]"
        style={{ ...CINZEL, fontSize: "clamp(6px, 7.4cqw, 13px)", textShadow: LABEL_SHADOW }}
      >
        {tarotCardName(t, card)}
      </span>
    </span>
  );
}
