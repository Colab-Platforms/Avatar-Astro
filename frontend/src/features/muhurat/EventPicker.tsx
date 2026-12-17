import { useState } from "react";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import { EVENT_CARDS, GROUPS, type EventCard, type EventGroup } from "./events";

/** Event selection: four groups as tabs, each showing its events as cards, so fifteen choices are never on screen at once. */
export default function EventPicker({ onPick, initialGroup = "personal" }: { onPick: (e: EventCard) => void; initialGroup?: EventGroup }) {
  const { t } = useTranslation();
  const [group, setGroup] = useState<EventGroup>(initialGroup);
  const reduce = useReducedMotion();
  const cards = EVENT_CARDS.filter((e) => e.group === group);

  return (
    <section aria-labelledby="muhurat-pick-h" className="mx-auto max-w-6xl">
      <h2 id="muhurat-pick-h" className="mb-3 text-center text-xl font-bold uppercase tracking-wide text-[#45232a]">{t("muhurat.picker.title")}</h2>
      <div role="tablist" aria-label={t("muhurat.picker.kinds")} className="mb-4 flex flex-wrap justify-center gap-2">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            role="tab"
            id={`muhurat-tab-${g.id}`}
            aria-selected={group === g.id}
            aria-controls="muhurat-panel"
            type="button"
            onClick={() => setGroup(g.id)}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${group === g.id ? "border-[#54202e] bg-[#54202e] text-[#D9A38F]" : "border-[#54202e]/30 text-[#54202e] hover:bg-[#54202e]/10"}`}
          >
            {t(`muhurat.groups.${g.id}`, { defaultValue: g.label })}
          </button>
        ))}
      </div>
      <div id="muhurat-panel" role="tabpanel" aria-labelledby={`muhurat-tab-${group}`} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((e, i) => (
          <motion.button
            key={e.id}
            type="button"
            data-testid="event-card"
            onClick={() => onPick(e)}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, delay: reduce ? 0 : i * 0.05 }}
            whileHover={reduce ? undefined : { y: -3 }}
            className="group grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-0.5 rounded-2xl border border-[#B96F58]/40 bg-[#FFFDF6] px-4 py-3 text-left shadow-sm transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#54202e]"
          >
            <span className="row-span-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#54202e] text-[#D9A38F]"><e.Icon size={22} aria-hidden="true" /></span>
            <span className="text-base font-bold leading-snug text-[#45232a]">{t(`muhurat.events.${e.id}.label`, { defaultValue: e.label })}</span>
            <span className="text-[13px] leading-snug text-[#805B58]">{t(`muhurat.events.${e.id}.summary`, { defaultValue: e.summary })}</span>
          </motion.button>
        ))}
      </div>
    </section>
  );
}
