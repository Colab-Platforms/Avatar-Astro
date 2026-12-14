import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  TRACE, traceToObservation, type TracedLineId, type TracedLineObservation, type TracePoint,
} from "@/lib/palmAnalysis/tracing";
import { PALM_LINES, PalmPhoto, type PalmPhotoData } from "./PalmPhoto";
import type { PalmObservation } from "../../../../backend/src/modules/palmistry/observation";

type Lines = PalmObservation["lines"];
type Confirmed = NonNullable<Parameters<typeof traceToObservation>[2]>["confirmed"];

function pointFromEvent(event: PointerEvent<SVGSVGElement>, photo: PalmPhotoData) {
  const box = event.currentTarget.getBoundingClientRect();
  return photo.frame.toPalm({ x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height });
}

function inPalm({ u, v }: TracePoint) {
  return u >= 0 && u <= 1 && v >= 0 && v <= 1;
}

const clamp = (n: number) => Math.min(1, Math.max(0, n));

interface EditorProps {
  photo: PalmPhotoData;
  lines: Lines;
  busy: boolean;
  reportError: string | null;
  onLine: (id: TracedLineId, line: Lines[TracedLineId]) => void;
  onSubmit: () => void;
  onRetake: () => void;
}

export function PalmTraceEditor({ photo, lines, busy, reportError, onLine, onSubmit, onRetake }: EditorProps) {
  const { t } = useTranslation();
  const [active, setActive] = useState<TracedLineId>("heart");
  const [drafts, setDrafts] = useState<Partial<Record<TracedLineId, TracePoint[]>>>({});
  const [enhanced, setEnhanced] = useState(false);
  const [cursor, setCursor] = useState<TracePoint>();
  const [error, setError] = useState<string | null>(null);
  const pointer = useRef<number | null>(null);
  const current = drafts[active] ?? [];
  const savedLine = lines[active];
  const saved = savedLine?.status === "DETECTED";
  const confirmations = savedLine?.characteristics;
  const detectedCount = PALM_LINES.filter((id) => lines[id]?.status === "DETECTED").length;
  const dirty = PALM_LINES.some((id) => !!drafts[id]?.length);

  const paths = Object.fromEntries(PALM_LINES.map((id) => [id, drafts[id]?.length ? drafts[id] : lines[id]?.path]));

  const append = (p: TracePoint, showOutsideError = false) => {
    if (busy) return;
    if (!inPalm(p)) {
      if (showOutsideError) setError(t("palm.standard.outside"));
      return;
    }
    setError(null);
    setDrafts((prev) => {
      const points = prev[active] ?? [];
      const last = points[points.length - 1];
      if (points.length >= TRACE.MAX_POINTS || (last && Math.hypot(last.u - p.u, last.v - p.v) < 0.006)) return prev;
      return { ...prev, [active]: [...points, p] };
    });
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (busy || !e.isPrimary || e.button !== 0) return;
    const point = pointFromEvent(e, photo);
    append(point, true);
    if (!inPalm(point)) return;
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerId !== pointer.current) return;
    const point = pointFromEvent(e, photo);
    if (!inPalm(point)) {
      pointer.current = null;
      setError(t("palm.standard.outside"));
      return;
    }
    append(point);
  };
  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerId === pointer.current) {
      append(pointFromEvent(e, photo));
      pointer.current = null;
    }
  };
  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    if (busy) return;
    const p = cursor ?? { u: 0.55, v: 0.5 };
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setCursor(p);
      append(p);
      return;
    }
    const offsets: Record<string, [number, number]> = {
      ArrowUp: [0, -0.025], ArrowDown: [0, 0.025], ArrowLeft: [-0.025, 0], ArrowRight: [0.025, 0],
    };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const pos = photo.frame.toPhoto(p);
    const next = photo.frame.toPalm({ x: pos.x + offset[0], y: pos.y + offset[1] });
    setCursor({ u: clamp(next.u), v: clamp(next.v) });
  };

  const confirm = (path: TracePoint[], confirmed?: Confirmed) => {
    try {
      onLine(active, traceToObservation(active, path, {
        palmAspect: photo.frame.geometry.palmWidthToLengthRatio, confirmed,
      }));
      setDrafts((prev) => ({ ...prev, [active]: undefined }));
      setError(null);
    } catch {
      setError(t("palm.standard.traceInvalid"));
    }
  };
  const amend = (fields: Confirmed) => {
    if (savedLine?.path) confirm(savedLine.path, { ...confirmations, ...fields });
  };

  const mark = (status: "UNCERTAIN" | "NOT_VISIBLE") => {
    onLine(active, { status, provenance: status });
    setDrafts((prev) => ({ ...prev, [active]: undefined }));
    setError(null);
  };

  const correctionSelect = (label: string, values: string[], value: string | undefined, update: (value: string) => void) => (
    <label className="block space-y-1.5 text-sm font-medium text-[#45232a]">
      <span>{label}</span>
      <select className="block min-h-11 w-full rounded-lg border border-[#54202e]/25 bg-[#FFF8F3] px-3 text-[#45232a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]" value={value ?? ""} disabled={busy || !!current.length} onChange={(e) => update(e.target.value)}>
        <option value="">{t("palm.standard.unset")}</option>
        {values.map((choice) => <option key={choice} value={choice}>{t(`palm.standard.values.${choice}`)}</option>)}
      </select>
    </label>
  );

  return (
    <section data-testid="palm-tracing" className="space-y-6">
      <header className="space-y-2">
        <h1 className="t-h1 text-2xl text-[#45232a] sm:text-3xl">{t("palm.standard.traceTitle")}</h1>
        <p className="max-w-[68ch] text-sm leading-relaxed text-[#805B58] sm:text-base">{t("palm.standard.traceIntro")}</p>
      </header>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-8">
        <div className="flex min-w-0 flex-col items-center space-y-3 md:items-start">
          <PalmPhoto photo={photo} paths={paths} enhanced={enhanced} cursor={cursor}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
            onPointerCancel={() => { pointer.current = null; }} onKeyDown={onKeyDown} />
          {photo.enhancedUrl && <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-[#45232a]">
            <input type="checkbox" className="h-4 w-4 accent-[#54202e]" checked={enhanced} onChange={(e) => setEnhanced(e.target.checked)} />
            {t("palm.standard.enhance")}
          </label>}
        </div>
        <div className="min-w-0 space-y-4 rounded-2xl border border-[#54202e]/15 bg-[#FFF8F3] p-4 shadow-sm sm:p-6">
          <div className="grid grid-cols-2 gap-2.5" aria-label={t("palm.standard.linesTitle")}>
            {PALM_LINES.map((id) => (
              <Button key={id} type="button" variant={active === id ? "default" : "outline"} aria-pressed={active === id}
                className="h-auto min-h-12 flex-col gap-0.5 whitespace-normal rounded-xl px-3 py-2 text-center" disabled={busy}
                onClick={() => { setActive(id); setError(null); setCursor(undefined); }}>
                {t(`palm.standard.lines.${id}`)}
                <span className="text-xs font-normal opacity-80">
                  {t(`palm.standard.status.${drafts[id]?.length ? "DRAFT" : lines[id]?.status ?? "NOT_OBSERVED"}`)}
                </span>
              </Button>
            ))}
          </div>
          <p className="text-sm leading-relaxed text-[#805B58]" aria-live="polite">{t(`palm.standard.guide.${active}`)}</p>
          {error && <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2.5">
            <Button type="button" className="min-h-11 rounded-xl" data-testid="palm-confirm-trace" onClick={() => confirm(current)} disabled={busy || current.length < TRACE.MIN_POINTS}>
              {t("palm.standard.confirmTrace")}
            </Button>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 text-[#45232a]" disabled={busy || !current.length}
              onClick={() => { setDrafts((prev) => ({ ...prev, [active]: current.slice(0, -1) })); setError(null); }}>
              {t("palm.standard.undo")}
            </Button>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 text-[#45232a]" disabled={busy || (!current.length && !saved)}
              onClick={() => { setDrafts((prev) => ({ ...prev, [active]: undefined })); onLine(active, undefined); setError(null); }}>
              {t("palm.standard.resetLine")}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button type="button" variant="secondary" className="min-h-11 rounded-xl" disabled={busy} onClick={() => mark("NOT_VISIBLE")}>{t("palm.standard.markMissing")}</Button>
            <Button type="button" variant="secondary" className="min-h-11 rounded-xl" disabled={busy} onClick={() => mark("UNCERTAIN")}>{t("palm.standard.markUncertain")}</Button>
          </div>
          {saved && savedLine.path && <div className="space-y-3 border-t border-[#54202e]/10 pt-3">
            {correctionSelect(t("palm.standard.continuity"), ["continuous"], confirmations?.continuity,
              (value) => amend({ continuity: value === "continuous" ? value : undefined }))}
            {active === "heart" && correctionSelect(t("palm.standard.heartEnd"), ["Jupiter", "Saturn", "between", "other"], confirmations?.terminationRegion,
              (value) => amend({ terminationRegion: (value || undefined) as TracedLineObservation["characteristics"]["terminationRegion"] }))}
            {active === "head" && lines.life?.status === "DETECTED" && correctionSelect(t("palm.standard.headOrigin"), ["joined", "separated"], confirmations?.originWithLife,
              (value) => amend({ originWithLife: (value || undefined) as TracedLineObservation["characteristics"]["originWithLife"] }))}
            {active === "life" && correctionSelect(t("palm.standard.lifeSweep"), ["narrow", "moderate", "wide"], confirmations?.sweep,
              (value) => amend({ sweep: (value || undefined) as TracedLineObservation["characteristics"]["sweep"] }))}
            {active === "fate" && correctionSelect(t("palm.standard.fateOrigin"),
              ["wrist", "moon", "other", ...(lines.life?.status === "DETECTED" ? ["life"] : [])],
              confirmations?.originRegion, (value) => amend({ originRegion: (value || undefined) as TracedLineObservation["characteristics"]["originRegion"] }))}
          </div>}
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border border-[#54202e]/15 bg-[#FFF8F3] p-4 shadow-sm sm:p-6">
        <p className="text-sm text-[#805B58]" aria-live="polite">
          {t(dirty ? "palm.standard.pendingDraft" : detectedCount ? "palm.standard.traceReady" : "palm.standard.traceNeeded", { count: detectedCount })}
        </p>
        {reportError && <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">{reportError}</p>}
        <div className="flex flex-wrap gap-3">
          <Button type="button" className="min-h-11 rounded-xl px-5" data-testid="palm-generate" onClick={onSubmit} disabled={busy || dirty || !detectedCount}>
            {t(busy ? "palm.standard.generating" : reportError ? "palm.standard.retryReport" : "palm.standard.generate")}
          </Button>
          <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={onRetake}>{t("palm.standard.retake")}</Button>
        </div>
      </div>
    </section>
  );
}
