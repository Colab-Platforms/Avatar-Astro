import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ChartData } from "@/features/kundali/results/types";
import { dashaApi } from "./api";
import type { CurrentPeriod, DashaBirthRequest, DashaPeriod, DashaReport } from "./types";

/** Request body for the Dasha API, taken from the calculated Kundali (the server recomputes and validates everything). */
export const toBirthRequest = (data: ChartData): DashaBirthRequest | null => {
  const k = data.kundali;
  if (!k || !k.timeKnown || !k.birth.timeOfBirth) return null;
  const p = data.place;
  return {
    dateOfBirth: k.birth.dateOfBirth,
    timeOfBirth: k.birth.timeOfBirth,
    timeUnknown: false,
    place: { name: p.name, admin1: p.admin1 ?? null, country: p.country ?? null, latitude: k.birth.latitude, longitude: k.birth.longitude, timezone: k.birth.timeZone },
  };
};

const fmtDate = (local: string) => new Date(`${local}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const fmtRemaining = (days: number): string => {
  if (days <= 0) return "ending now";
  const y = Math.floor(days / 365.25);
  const m = Math.floor((days - y * 365.25) / 30.4375);
  const d = Math.floor(days - y * 365.25 - m * 30.4375);
  const parts = [y ? `${y} yr` : "", m ? `${m} mo` : "", !y ? `${d} d` : ""].filter(Boolean);
  return parts.join(" ") || "under 1 day";
};

const PLANET_COLOR: Record<string, string> = {
  Sun: "#C9742B", Moon: "#7C8BA1", Mars: "#B0382F", Mercury: "#4E8A5B", Jupiter: "#C09A2E", Venus: "#B8607F", Saturn: "#4A4F63", Rahu: "#5B4A6E", Ketu: "#8A6A4F",
};
const Dot = ({ lord }: { lord: string }) => <span aria-hidden="true" className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: PLANET_COLOR[lord] ?? "#54202e" }} />;

const card = "rounded-2xl border border-[#54202e]/20 bg-[#FFF8F3] p-4 sm:p-6";

/* ---------------- timeline ---------------- */

function PeriodRow({ p, depth, current, now }: { p: DashaPeriod; depth: 0 | 1 | 2; current: Set<string>; now: number }) {
  const isNow = current.has(`${p.level}:${p.start}`);
  const [open, setOpen] = useState(isNow && depth < 2);
  const kids = p.children ?? [];
  const past = Date.parse(p.end) <= now;
  const label = p.level === "mahadasha" ? "Mahadasha" : p.level === "antardasha" ? "Antardasha" : "Pratyantardasha";
  const body = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        <Dot lord={p.lord} />
        <span className="font-semibold text-[#45232a]">{p.lord}</span>
        {depth === 0 && <span className="hidden text-xs text-[#805B58] sm:inline">{label}</span>}
        {isNow && <span className="rounded-full bg-[#54202e] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#FCEAE1]">Current</span>}
        {p.startsBeforeBirth && <span className="rounded-full border border-[#54202e]/30 px-2 py-0.5 text-[11px] text-[#805B58]">Balance at birth</span>}
      </span>
      <span className="shrink-0 text-sm text-[#805B58] sm:text-right">{fmtDate(p.startLocal)} to {fmtDate(p.endLocal)}</span>
    </>
  );
  const rowCls = `flex w-full flex-col items-start gap-0.5 rounded-lg px-3 py-2.5 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-3 ${isNow ? "bg-[#F5DCD0] ring-1 ring-[#54202e]" : past ? "bg-[#FFFDF9] opacity-80" : "bg-[#FFFDF9]"}`;
  return (
    <li className={depth ? "mt-1.5" : "mt-2"}>
      {kids.length ? (
        <button type="button" aria-expanded={open} aria-label={`${p.lord} ${label}, ${fmtDate(p.startLocal)} to ${fmtDate(p.endLocal)}${isNow ? ", current" : ""}`} onClick={() => setOpen((v) => !v)} className={`${rowCls} focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#B96F58]`} data-testid={`dasha-${p.level}-${p.lord}`} data-current={isNow}>{body}</button>
      ) : (
        <div className={rowCls} data-current={isNow}>{body}</div>
      )}
      {open && kids.length > 0 && (
        <ul className="ml-1 border-l-2 border-[#54202e]/15 pl-2 sm:ml-5 sm:pl-4">
          {kids.map((c) => <PeriodRow key={c.start} p={c} depth={(depth + 1) as 1 | 2} current={current} now={now} />)}
        </ul>
      )}
    </li>
  );
}

/* ---------------- report ---------------- */

/** The short answer in one compact card: birth details, the three running periods (one row each) and what comes next. */
function Summary({ r }: { r: DashaReport }) {
  const { nakshatra: n, balanceAtBirth: b } = r.timeline;
  const rows: [string, CurrentPeriod | null][] = [["Mahadasha", r.current.mahadasha], ["Antardasha", r.current.antardasha], ["Pratyantardasha", r.current.pratyantardasha]];
  const next = r.current.upcoming.slice(0, 3);
  return (
    <div className="rounded-xl border border-[#54202e]/25 bg-[#FFFDF9] p-3 sm:p-4" data-testid="dasha-summary">
      <p className="text-sm text-[#45232a]">
        <span data-testid="dasha-nakshatra" className="font-semibold">{n.name}, pada {n.pada}</span> <span className="text-[#805B58]">(lord {n.lord})</span>
        <span className="mx-2 text-[#54202e]/40" aria-hidden="true">|</span>
        Started in <span className="font-semibold">{b.lord}</span> <span data-testid="dasha-balance" className="text-[#805B58]">with {b.ymd.years} yr {b.ymd.months} mo {b.ymd.days} d left at birth</span>
      </p>
      <ul className="mt-2 divide-y divide-[#54202e]/10">
        {rows.map(([label, p]) => p && (
          <li key={label} data-testid={`current-${p.level}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 py-1.5">
            <span className="flex items-center gap-2"><Dot lord={p.lord} /><span className="font-semibold text-[#45232a]">{p.lord}</span><span className="text-xs uppercase tracking-wide text-[#805B58]">{label}</span></span>
            <span className="text-sm text-[#805B58]">{fmtDate(p.startLocal)} to {fmtDate(p.endLocal)} <b className="text-[#54202e]">({fmtRemaining(p.remainingDays)} left)</b></span>
          </li>
        ))}
      </ul>
      {next.length > 0 && (
        <p className="mt-2 border-t border-[#54202e]/10 pt-2 text-sm text-[#805B58]" data-testid="dasha-upcoming">
          <span className="font-semibold text-[#45232a]">Next: </span>
          {next.map((u, i) => <span key={u.start}>{i > 0 && ", "}{u.level === "mahadasha" ? `${u.lord} Mahadasha` : `${u.parent}-${u.lord}`} on {fmtDate(u.startLocal)}</span>)}
        </p>
      )}
    </div>
  );
}

/** The full report: the whole timeline (expandable to Antardasha and Pratyantardasha) and the personal reading. */
function FullReport({ r }: { r: DashaReport }) {
  const now = Date.parse(r.generatedAt);
  const current = new Set<string>();
  for (const c of [r.current.mahadasha, r.current.antardasha, r.current.pratyantardasha]) if (c) current.add(`${c.level}:${c.start}`);
  const it = r.interpretation;
  return (
    <div className="space-y-5" data-testid="dasha-full">
      <section aria-labelledby="dasha-tl-h" className={card}>
        <h3 id="dasha-tl-h" className="font-display text-2xl font-bold text-[#45232a]">Your Mahadasha timeline</h3>
        <p className="mt-1 text-sm text-[#805B58]">Tap a period to see its Antardashas, and an Antardasha to see its Pratyantardashas. Dates are calendar dates at your birthplace.</p>
        <ul data-testid="dasha-timeline">{r.timeline.mahadashas.map((m) => <PeriodRow key={m.start} p={m} depth={0} current={current} now={now} />)}</ul>
      </section>

      <section className={card}>
        <h3 className="font-display text-2xl font-bold text-[#45232a]">Your Dasha reading</h3>
        <div className="mt-3 space-y-4 text-[#45232a]">
          <div><h4 className="font-semibold">{it.birth.title}</h4><p className="text-[#805B58]">{it.birth.text}</p></div>
          <div><h4 className="font-semibold">{it.balance.title}</h4><p className="text-[#805B58]">{it.balance.text}</p></div>
          {it.periods.map((p) => (
            <div key={p.level}>
              <h4 className="flex items-center gap-2 font-semibold"><Dot lord={p.lord} />Current {p.level}: {p.lord}</h4>
              <p className="text-sm text-[#805B58]">{fmtDate(p.start)} to {fmtDate(p.end)}</p>
              <p className="text-[#805B58]">{p.summary}</p>
              {p.chartLinks.length > 0 && <ul className="mt-1 list-disc pl-5 text-sm text-[#805B58]">{p.chartLinks.map((x) => <li key={x}>{x}</li>)}</ul>}
            </div>
          ))}
          {it.areas.map((a) => <div key={a.id}><h4 className="font-semibold">{a.title}</h4><p className="text-[#805B58]">{a.text}</p></div>)}
          <div className="grid gap-4 sm:grid-cols-2">
            <div><h4 className="font-semibold">Opportunities</h4><ul className="list-disc pl-5 text-[#805B58]">{it.opportunities.map((x) => <li key={x}>{x}</li>)}</ul></div>
            <div><h4 className="font-semibold">Challenges</h4><ul className="list-disc pl-5 text-[#805B58]">{it.challenges.map((x) => <li key={x}>{x}</li>)}</ul></div>
          </div>
          <div><h4 className="font-semibold">Traditional remedies</h4><ul className="list-disc space-y-1 pl-5 text-[#805B58]">{it.remedies.map((x) => <li key={x.lord}><b>{x.lord}:</b> {x.text}</li>)}</ul></div>
          {it.chartNote && <p className="text-sm text-[#805B58]">{it.chartNote}</p>}
        </div>
        <details className="mt-4 rounded-xl border border-[#54202e]/20 bg-[#FFFDF9] p-3" data-testid="dasha-advanced">
          <summary className="cursor-pointer font-semibold text-[#54202e]">{it.advanced.title}</summary>
          <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
            {it.advanced.items.map((x) => <div key={x.label} className="contents"><dt className="font-semibold text-[#45232a]">{x.label}</dt><dd className="text-[#805B58]">{x.value}</dd></div>)}
          </dl>
        </details>
        <p className="mt-4 text-sm italic text-[#805B58]">{it.disclaimer}</p>
      </section>
    </div>
  );
}

/* ---------------- section ---------------- */

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; report: DashaReport };

const BAD = "We could not load your Dasha. Please try again.";
const friendly = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Please try again.");

const btn = "min-h-[48px] rounded-lg px-8 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B96F58]";

export default function VimshottariDasha({ data }: { data: ChartData }) {
  const { t } = useTranslation();
  const birth = toBirthRequest(data);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [full, setFull] = useState(false);
  const key = birth ? JSON.stringify(birth) : "";

  // A different birth profile starts again from the button.
  useEffect(() => { setState({ kind: "idle" }); setFull(false); }, [key]);

  const check = useCallback(async () => {
    if (!birth) return;
    setState({ kind: "loading" });
    try {
      const report = await dashaApi.report(birth);
      if (!report?.timeline?.mahadashas || !report.current || !report.interpretation) throw new Error(BAD);
      setState({ kind: "ready", report });
    } catch (e) {
      setState({ kind: "error", message: friendly(e) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return (
    <section aria-labelledby="dasha-h" data-testid="vimshottari-dasha" className="mx-auto mt-10 max-w-[1100px]">
      <div className={card}>
        <h2 id="dasha-h" className="font-display text-2xl font-bold text-[#45232a] sm:text-3xl">{t("dasha.title", { defaultValue: "Vimshottari Dasha" })}</h2>
        <p className="mt-2 max-w-3xl text-[#805B58]">
          {t("dasha.desc", {
            defaultValue:
              "Discover your planetary life periods through the traditional 120-year Vimshottari Dasha system. Explore your Mahadasha, Antardasha and Pratyantardasha timelines, understand your current planetary period, and receive personalized Vedic astrology interpretations.",
          })}
        </p>
        <div className="mt-4">
          {!birth && <p className="text-[#805B58]" data-testid="dasha-needs-time">Vimshottari Dasha needs your exact birth time. Add it to your birth details to calculate it.</p>}
          {birth && state.kind === "idle" && (
            <button type="button" onClick={() => void check()} data-testid="dasha-check" className={`${btn} bg-[#54202e] text-[#FCEAE1] hover:bg-[#722E40]`}>
              {t("dasha.check", { defaultValue: "Check your Vimshottari Dasha" })}
            </button>
          )}
          {state.kind === "loading" && <p role="status" className="text-[#805B58]" data-testid="dasha-loading">Calculating your Dasha...</p>}
          {state.kind === "error" && (
            <div role="alert" data-testid="dasha-load-error">
              <p className="text-[#9B2C1D]">{state.message}</p>
              <button type="button" onClick={() => void check()} className="mt-2 rounded-lg border border-[#54202e]/40 px-4 py-2 text-sm text-[#54202e]">Try again</button>
            </div>
          )}
          {state.kind === "ready" && (
            <div className="space-y-4" data-testid="dasha-report">
              <Summary r={state.report} />
              <div className="text-center">
                <button type="button" aria-expanded={full} onClick={() => setFull((v) => !v)} data-testid="dasha-view-full" className={`${btn} border border-[#54202e] text-[#54202e] hover:bg-[#F5DCD0]`}>
                  {full ? "Hide full report" : "View full report"}
                </button>
              </div>
              {full && <FullReport r={state.report} />}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
