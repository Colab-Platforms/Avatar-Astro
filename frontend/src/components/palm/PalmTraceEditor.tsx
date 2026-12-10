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
    <label className="block space-y-1 text-sm">
      <span>{label}</span>
      <select className="block min-h-10 w-full rounded-md border border-input bg-background px-2" value={value ?? ""} disabled={busy || !!current.length} onChange={(e) => update(e.target.value)}>
        <option value="">{t("palm.standard.unset")}</option>
        {values.map((choice) => <option key={choice} value={choice}>{t(`palm.standard.values.${choice}`)}</option>)}
      </select>
    </label>
  );

  return (
    <section data-testid="palm-tracing" className="space-y-5">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">{t("palm.standard.traceTitle")}</h1>
        <p className="max-w-[68ch] text-sm text-muted-foreground">{t("palm.standard.traceIntro")}</p>
      </header>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          <PalmPhoto photo={photo} paths={paths} enhanced={enhanced} cursor={cursor}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
            onPointerCancel={() => { pointer.current = null; }} onKeyDown={onKeyDown} />
          {photo.enhancedUrl && <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" checked={enhanced} onChange={(e) => setEnhanced(e.target.checked)} />
            {t("palm.standard.enhance")}
          </label>}
        </div>
        <div className="min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-2" aria-label={t("palm.standard.linesTitle")}>
            {PALM_LINES.map((id) => (
              <Button key={id} type="button" variant={active === id ? "default" : "outline"} aria-pressed={active === id}
                className="h-auto min-h-12 flex-col gap-0.5 whitespace-normal text-center" disabled={busy}
                onClick={() => { setActive(id); setError(null); setCursor(undefined); }}>
                {t(`palm.standard.lines.${id}`)}
                <span className="text-xs font-normal">
                  {t(`palm.standard.status.${drafts[id]?.length ? "DRAFT" : lines[id]?.status ?? "NOT_OBSERVED"}`)}
                </span>
              </Button>
            ))}
          </div>
          <p className="text-sm" aria-live="polite">{t(`palm.standard.guide.${active}`)}</p>
          {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" data-testid="palm-confirm-trace" onClick={() => confirm(current)} disabled={busy || current.length < TRACE.MIN_POINTS}>
              {t("palm.standard.confirmTrace")}
            </Button>
            <Button type="button" variant="outline" disabled={busy || !current.length}
              onClick={() => { setDrafts((prev) => ({ ...prev, [active]: current.slice(0, -1) })); setError(null); }}>
              {t("palm.standard.undo")}
            </Button>
            <Button type="button" variant="outline" disabled={busy || (!current.length && !saved)}
              onClick={() => { setDrafts((prev) => ({ ...prev, [active]: undefined })); onLine(active, undefined); setError(null); }}>
              {t("palm.standard.resetLine")}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" disabled={busy} onClick={() => mark("NOT_VISIBLE")}>{t("palm.standard.markMissing")}</Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={() => mark("UNCERTAIN")}>{t("palm.standard.markUncertain")}</Button>
          </div>
          {saved && savedLine.path && <div className="space-y-2">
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
      <div className="space-y-3 border-t border-border pt-5">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t(dirty ? "palm.standard.pendingDraft" : detectedCount ? "palm.standard.traceReady" : "palm.standard.traceNeeded", { count: detectedCount })}
        </p>
        {reportError && <p className="text-sm text-destructive" role="alert">{reportError}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" data-testid="palm-generate" onClick={onSubmit} disabled={busy || dirty || !detectedCount}>
            {t(busy ? "palm.standard.generating" : reportError ? "palm.standard.retryReport" : "palm.standard.generate")}
          </Button>
          <Button type="button" variant="outline" onClick={onRetake}>{t("palm.standard.retake")}</Button>
        </div>
      </div>
    </section>
  );
}
