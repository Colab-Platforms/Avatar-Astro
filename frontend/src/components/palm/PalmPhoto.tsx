import type { KeyboardEventHandler, PointerEventHandler } from "react";
import { useTranslation } from "react-i18next";
import type { PalmFrame } from "@/lib/palmAnalysis/geometry";
import type { TracedLineId, TracePoint } from "@/lib/palmAnalysis/tracing";

export const PALM_LINES: TracedLineId[] = ["heart", "head", "life", "fate"];

const LINE_COLORS: Record<TracedLineId, string> = {
  heart: "#ff78a0",
  head: "#72c9ff",
  life: "#75e3a4",
  fate: "#ffe089",
};

export interface PalmPhotoData {
  url: string;
  enhancedUrl?: string;
  width: number;
  height: number;
  frame: PalmFrame;
}

interface PhotoProps {
  photo: PalmPhotoData;
  paths?: Partial<Record<TracedLineId, TracePoint[]>>;
  enhanced?: boolean;
  cursor?: TracePoint;
  onPointerDown?: PointerEventHandler<SVGSVGElement>;
  onPointerMove?: PointerEventHandler<SVGSVGElement>;
  onPointerUp?: PointerEventHandler<SVGSVGElement>;
  onPointerCancel?: PointerEventHandler<SVGSVGElement>;
  onKeyDown?: KeyboardEventHandler<SVGSVGElement>;
}

export function PalmPhoto({ photo, paths, enhanced, cursor, ...input }: PhotoProps) {
  const { t } = useTranslation();
  const interactive = !!input.onPointerDown;
  const screenPoint = (point: TracePoint) => {
    const { x, y } = photo.frame.toPhoto(point);
    return { x: x * photo.width, y: y * photo.height };
  };
  const marker = cursor && screenPoint(cursor);
  return (
    <div className="relative max-w-full overflow-hidden rounded-2xl border border-[#592209]/15 bg-muted shadow-sm" style={{
      width: `min(100%, ${(photo.width / photo.height) * 34}rem)`,
      aspectRatio: `${photo.width}/${photo.height}`,
    }}>
      <img
        data-testid="palm-photo"
        src={(enhanced && photo.enhancedUrl) || photo.url}
        alt={t("palm.results.photoAlt")}
        draggable={false}
        className="absolute inset-0 block h-full w-full"
      />
      {paths && <svg
        data-testid={interactive ? "palm-trace-surface" : "palm-report-overlay"}
        viewBox={`0 0 ${photo.width} ${photo.height}`}
        preserveAspectRatio="none"
        tabIndex={interactive ? 0 : undefined}
        aria-label={interactive ? t("palm.standard.traceSurface") : undefined}
        aria-hidden={!interactive || undefined}
        className={`absolute inset-0 h-full w-full ${interactive ? "touch-none cursor-crosshair focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-ring" : "pointer-events-none"}`}
        {...input}
      >
        {PALM_LINES.map((id) => {
          const points = paths[id]?.map(screenPoint);
          if (!points?.length) return null;
          const coordinates = points.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
          return <g data-palm-line={id} key={id} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points={coordinates} stroke="#23160e" strokeWidth={6} vectorEffect="non-scaling-stroke" />
            <polyline points={coordinates} stroke={LINE_COLORS[id]} strokeWidth={3} vectorEffect="non-scaling-stroke" />
            {points.length === 1 && <circle cx={points[0].x} cy={points[0].y} r={photo.width / 125} fill={LINE_COLORS[id]} />}
          </g>;
        })}
        {marker && <circle cx={marker.x} cy={marker.y} r={photo.width / 90}
          stroke="#23160e" strokeWidth={2} fill="white" vectorEffect="non-scaling-stroke" />}
      </svg>}
    </div>
  );
}
