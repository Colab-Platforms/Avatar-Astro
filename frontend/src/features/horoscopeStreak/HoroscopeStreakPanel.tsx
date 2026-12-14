import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Circle, Flame, Sparkles } from "lucide-react";
import { localDateKey } from "@/lib/karmaScore";
import { summarize, useStreakDays } from "@/lib/horoscopeStreak";
import { intlTag } from "@/features/muhurat/format";

/** Short weekday name for a local calendar date key. Week order comes from the data (Sunday first), never from the locale. */
const weekday = (key: string) => new Intl.DateTimeFormat(intlTag(), { weekday: "short", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));
const dayLong = (key: string) => new Intl.DateTimeFormat(intlTag(), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));

/**
 * Daily Horoscope streak, kept in this browser (no server, no points). A day completes by itself once today's reading has been
 * on screen (see reportReadingSeen in lib/horoscopeStreak.ts): this panel only shows the saved days, live. The same saved days drive every streak display on the page, so all update together.
 */
export default function HoroscopeStreakPanel({ className = "" }: { className?: string }) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const days = useStreakDays();
  const [today, setToday] = useState(() => localDateKey());
  const [celebrate, setCelebrate] = useState(false);

  // Roll over at local midnight.
  useEffect(() => {
    const id = setInterval(() => setToday((p) => { const k = localDateKey(); return k === p ? p : k; }), 30_000);
    return () => clearInterval(id);
  }, []);

  const s = useMemo(() => summarize(days), [days, today]); // eslint-disable-line react-hooks/exhaustive-deps

  // A short celebration when a day is completed while this panel is on screen (not for a day that was already saved on load).
  const wasDone = useRef(s.completedToday);
  useEffect(() => {
    if (s.completedToday && !wasDone.current) { setCelebrate(true); const id = window.setTimeout(() => setCelebrate(false), 1600); wasDone.current = true; return () => clearTimeout(id); }
    wasDone.current = s.completedToday;
  }, [s.completedToday]);

  const msg = s.currentStreak === 0 ? "encourage0" : s.currentStreak < 7 ? "encourage1" : "encourage2";
  const nm = s.nextMilestone;
  const stat = (label: string, value: number, key: string, icon?: boolean) => (
    <div className="rounded-lg bg-white/[0.07] px-2 py-2.5 text-center" data-testid={key}>
      <p className="flex items-center justify-center gap-1 text-2xl font-extrabold leading-none text-[#F6C86A] sm:text-[28px]">{icon && <Flame className="h-5 w-5 text-[#F6A93A]" aria-hidden />}<span data-testid={`${key}-value`}>{value}</span></p>
      <p className="mt-1.5 text-[11px] font-semibold leading-tight text-[#FCEAE1]/80">{label}</p>
    </div>
  );

  return (
    <section className={`relative overflow-hidden rounded-xl bg-[#3B1706] p-4 text-[#FCEAE1] shadow-[0_2px_8px_rgba(59,23,6,0.25)] sm:p-5 ${className}`} aria-label={t("streak.dailyStreak")} data-testid="streak-panel">
      {celebrate && !reduce && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return <motion.span key={i} className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-[#F6C86A]" initial={{ x: 0, y: 0, opacity: 1, scale: 1 }} animate={{ x: Math.cos(a) * 140, y: Math.sin(a) * 90, opacity: 0, scale: 0.4 }} transition={{ duration: 0.9, ease: "easeOut" }} />;
          })}
        </div>
      )}
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-bold sm:text-2xl"><Flame className="h-6 w-6 text-[#F6A93A]" aria-hidden /> {t("streak.dailyStreak")}</h2>
            <p className="mt-0.5 text-sm text-[#FCEAE1]/85" data-testid="streak-message">{t(`streak.${msg}`)}</p>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {stat(t("streak.currentStreak"), s.currentStreak, "streak-current", true)}
          {stat(t("streak.bestStreak"), s.bestStreak, "streak-best")}
          {stat(t("streak.totalDays"), s.totalDays, "streak-total")}
        </div>

        <h3 className="mt-3.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#D9A38F]">{t("streak.weeklyProgress")}</h3>
        <ol className="mt-2 grid grid-cols-7 gap-1" data-testid="week-tracker">
          {s.week.map((d) => {
            const state = d.completed ? "done" : d.isToday ? "today" : d.isFuture ? "upcoming" : "missed";
            return (
              <li key={d.date} className="flex flex-col items-center gap-1" data-state={state} data-weekday={d.weekday}>
                <span className="text-[11px] font-medium text-[#FCEAE1]/85">{weekday(d.date)}</span>
                <span
                  role="img"
                  aria-label={`${dayLong(d.date)}: ${t(`streak.${d.completed ? "stateDone" : d.isToday ? "stateToday" : d.isFuture ? "stateUpcoming" : "stateMissed"}`)}`}
                  className={`grid h-8 w-8 place-items-center rounded-full sm:h-9 sm:w-9 ${d.completed ? "bg-[#D9A38F] text-[#3B1706]" : d.isToday ? "border-2 border-[#F6C86A] bg-[#F6C86A]/15 text-[#F6C86A]" : d.isFuture ? "border border-dashed border-white/20" : "border border-white/25 text-white/30"}`}
                >
                  {d.completed ? <Check className="h-4 w-4" aria-hidden /> : d.isToday ? <Circle className="h-2.5 w-2.5 fill-current" aria-hidden /> : null}
                </span>
              </li>
            );
          })}
        </ol>

        <div className="mt-3.5 flex items-center gap-3 rounded-xl bg-white/[0.08] px-3 py-2.5" data-testid="next-milestone">
          <div className="min-w-0 flex-1">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D9A38F]">{t("streak.nextMilestone")}</h3>
            {nm ? (
              <>
                <p className="text-sm font-bold">{t("streak.progress", { progress: nm.progress, days: nm.days })}</p>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-valuemin={0} aria-valuemax={nm.days} aria-valuenow={nm.progress} aria-label={t("streak.nextMilestone")}>
                  <div className="h-full rounded-full bg-gradient-to-r from-[#D9A38F] to-[#F6C86A] transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.min(100, (nm.progress / nm.days) * 100)}%` }} />
                </div>
              </>
            ) : <p className="text-sm">{t("streak.allDone")}</p>}
          </div>
          {nm && <p className="shrink-0 text-right text-xs text-[#FCEAE1]/85">{t("streak.daysRemaining", { n: nm.remaining })}</p>}
        </div>

        <div className="mt-3" aria-live="polite" data-testid="streak-status">
          {s.completedToday ? (
            <p className="flex items-start gap-2 rounded-xl border border-[#D9A38F]/50 bg-[#D9A38F]/10 px-3 py-2 text-sm" data-testid="completed-state">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#F6C86A]" aria-hidden />
              <span><strong className="block text-[#F6C86A]">{t("streak.completedTitle")}</strong><span className="text-[#FCEAE1]/85">{t("streak.comeBack")}</span></span>
            </p>
          ) : (
            <p className="text-xs text-[#FCEAE1]/75" data-testid="auto-note">{t("streak.autoNote")}</p>
          )}
        </div>
        <p className="mt-2 text-[11px] text-[#FCEAE1]/60" data-testid="device-note">{t("streak.deviceNote")}</p>
      </div>
    </section>
  );
}
