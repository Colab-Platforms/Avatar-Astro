import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import { useBackOverride } from "@/context/NavigationContext";
import { defaultPalmAnalysisEngine, loadImageFromDataUrl } from "@/lib/palmAnalysis";
import { buildPalmFrame } from "@/lib/palmAnalysis/geometry";
import { autoDetectLines } from "@/lib/palmAnalysis/creaseDetector";
import type { HandLandmarks } from "@/lib/palmAnalysis/types";
import { PalmPhoto, type PalmPhotoData } from "@/components/palm/PalmPhoto";
import { PalmTraceEditor } from "@/components/palm/PalmTraceEditor";
import { PalmStandardReport } from "@/components/palm/PalmStandardReport";
import PalmEducation from "@/components/palm/PalmEducation";
import { authedFetch, requireSignIn, SignInRequiredError } from "@/lib/authedFetch";
import { AUTH_API_BASE_URL } from "@/lib/authClient";
import {
  OBSERVATION_SCHEMA_VERSION, validateObservation, type PalmObservation,
} from "../../../backend/src/modules/palmistry/observation";
import type { StandardReport } from "../../../backend/src/modules/palmistry/report";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

type Stage = "landing" | "camera" | "preview" | "processing" | "review" | "detecting" | "detected" | "tracing" | "report" | "retake";
type Hand = PalmObservation["handedness"];

function palmistryEnabled() {
  // Production opt-in: explicit build-time flag enables the workflow publicly (defaults off when unset).
  if (import.meta.env.VITE_PALMISTRY_PUBLIC_ENABLED === "1") return true;
  // Local dev preview: dev build + preview flag + loopback (page and API both on loopback).
  return import.meta.env.DEV && import.meta.env.VITE_PALMISTRY_LOCAL_PREVIEW === "1"
    && LOOPBACK_HOSTS.includes(window.location.hostname)
    && LOOPBACK_HOSTS.includes(new URL(AUTH_API_BASE_URL, window.location.origin).hostname);
}

export default function PalmReading() {
  useFeatureTitle(FEATURES.palm);
  const { t } = useTranslation();
  return palmistryEnabled() ? <PalmReadingWorkflow /> : (
    <section className="mx-auto max-w-3xl space-y-3 px-5 py-12">
      <h1 className="text-3xl font-bold">{t("features.palm-reading.name")}</h1>
      <p>{t("palm.standard.disabled")}</p>
    </section>
  );
}

function PalmReadingWorkflow() {
  const { t } = useTranslation();
  const [stage, setStage] = useState<Stage>("landing");
  const [imageUrl, setImageUrl] = useState<string>();
  const [processed, setProcessed] = useState<{ photo: PalmPhotoData; palmSide: Hand; landmarks: HandLandmarks }>();
  const [imageError, setImageError] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [cameraError, setCameraError] = useState("");
  const [cameraReady, setCameraReady] = useState(false);
  const [progress, setProgress] = useState(0);
  const [actualHand, setActualHand] = useState<Hand | "">("");
  const [facing, setFacing] = useState<"palm" | "back" | "">("");
  const [mirrored, setMirrored] = useState(false);
  const [dominance, setDominance] = useState<Hand | "unknown" | "">("");
  const [lines, setLines] = useState<PalmObservation["lines"]>({});
  const [report, setReport] = useState<{ data: StandardReport; observation: PalmObservation }>();
  const [reportError, setReportError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const run = useRef(0);
  const request = useRef<AbortController>();

  const reset = useCallback(() => {
    run.current++;
    request.current?.abort();
    request.current = undefined;
    setStage("landing");
    setImageUrl(undefined);
    setProcessed(undefined);
    setImageError("");
    setReviewError("");
    setCameraError("");
    setActualHand("");
    setFacing("");
    setMirrored(false);
    setDominance("");
    setLines({});
    setReport(undefined);
    setReportError(null);
    setSubmitting(false);
  }, []);
  useBackOverride(stage === "landing" ? null : reset, [stage]);

  useEffect(() => () => {
    run.current++;
    request.current?.abort();
  }, []);

  useEffect(() => {
    if (stage !== "camera") return;
    let active = true;
    let stream: MediaStream | undefined;
    const preview = video.current;
    setCameraReady(false);
    setCameraError("");

    async function open() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(t("palm.errors.cameraUnsupported"));
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (!active || !preview) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        preview.srcObject = stream;
        await preview.play();
        if (active) setCameraReady(true);
      } catch (error) {
        if (!active) return;
        const denied = error instanceof DOMException && ["NotAllowedError", "SecurityError"].includes(error.name);
        setCameraError(t(denied ? "palm.errors.cameraDenied" : "palm.errors.cameraFailed"));
      }
    }
    void open();
    return () => {
      active = false;
      stream?.getTracks().forEach((track) => track.stop());
      if (preview) preview.srcObject = null;
    };
  }, [stage, t]);

  function retakeError(message: string) {
    setImageError(message);
    setStage("retake");
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) return retakeError(t("palm.errors.fileType"));
    if (file.size === 0) return retakeError(t("palm.errors.fileEmpty"));
    if (file.size > MAX_UPLOAD_BYTES) return retakeError(t("palm.errors.fileTooLarge"));
    const current = ++run.current;
    const reader = new FileReader();
    reader.onload = () => {
      if (run.current !== current || typeof reader.result !== "string") return;
      setImageUrl(reader.result);
      setStage("preview");
    };
    reader.onerror = () => {
      if (run.current === current) retakeError(t("palm.errors.fileRead"));
    };
    reader.readAsDataURL(file);
  }

  function capture() {
    const source = video.current;
    if (!source?.videoWidth || !source.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = source.videoWidth;
    canvas.height = source.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) return retakeError(t("palm.errors.frameLoad"));
    context.drawImage(source, 0, 0);
    setImageUrl(canvas.toDataURL("image/jpeg", 0.95));
    setStage("preview");
  }

  async function checkPhoto(url: string) {
    const current = ++run.current;
    setProgress(0);
    setStage("processing");
    const timeout = window.setTimeout(() => {
      if (run.current !== current) return;
      run.current++;
      retakeError(t("palm.errors.tooLong"));
    }, 60_000);
    try {
      let image: HTMLImageElement;
      try {
        image = await loadImageFromDataUrl(url);
      } catch {
        if (run.current === current) retakeError(t("palm.errors.openImage"));
        return;
      }
      const quality = await defaultPalmAnalysisEngine.checkQuality(image, (value) => {
        if (run.current === current) setProgress(Math.round(value * 0.7));
      });
      if (run.current !== current) return;
      if (!quality.ok || !quality.landmarks) {
        retakeError(quality.message ?? t("palm.errors.noClearReading"));
        return;
      }
      setProgress(75);
      const width = image.naturalWidth;
      const height = image.naturalHeight;
      const frame = buildPalmFrame(quality.landmarks, width, height);
      const ratio = frame.geometry.palmWidthToLengthRatio;
      if (!Number.isFinite(ratio) || ratio < 0.3 || ratio > 2
        || Object.values(frame.geometry.fingerLengthRatios).some((length) => !Number.isFinite(length) || length > 2)) {
        retakeError(t("palm.standard.croppedHand"));
        return;
      }
      const enhanced = await defaultPalmAnalysisEngine.preprocess(image, quality.landmarks);
      if (run.current !== current) return;
      setProcessed({ photo: { url, enhancedUrl: enhanced.dataUrl, width, height, frame }, palmSide: quality.landmarks.handedness, landmarks: quality.landmarks });
      setProgress(100);
      setStage("review");
    } catch {
      if (run.current === current) retakeError(t("palm.errors.modelLoad"));
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function confirmPhoto(event: FormEvent) {
    event.preventDefault();
    if (!processed || !facing) return;
    if (facing === "back") return retakeError(t("palm.standard.backOfHand"));
    if (!actualHand || !dominance) return;
    const estimated = mirrored ? (processed.palmSide === "Left" ? "Right" : "Left") : processed.palmSide;
    if (actualHand !== estimated) {
      setReviewError(t("palm.standard.facingMismatch"));
      return;
    }
    setReviewError("");
    void runDetection();
  }

  // Automatic palm-line detection (classical CV, browser-local) — replaces mandatory manual tracing.
  // Runs only AFTER the user confirms the photo shows a palm (the detector cannot tell palm from back).
  async function runDetection() {
    if (!processed) return;
    const current = ++run.current;
    setStage("detecting");
    try {
      const image = await loadImageFromDataUrl(processed.photo.url);
      if (run.current !== current) return;
      const { lines: detected } = autoDetectLines(image, processed.landmarks, processed.photo.frame);
      if (run.current !== current) return;
      setLines(detected);
      setStage("detected");
    } catch {
      if (run.current === current) setStage("detected"); // land on the review with no lines → offer retake/adjust
    }
  }

  async function generateReport() {
    if (!processed || !actualHand || request.current) return;
    const current = run.current;
    if (!requireSignIn(() => {
      if (current === run.current) void generateReport();
    })) return;
    const { handType, thumbAngleDeg, palmWidthToLengthRatio, fingerLengthRatios } = processed.photo.frame.geometry;
    const observation = validateObservation({
      schemaVersion: OBSERVATION_SCHEMA_VERSION,
      handedness: actualHand,
      handDominance: dominance === "Left" || dominance === "Right" ? dominance : undefined,
      handType,
      geometry: { thumbAngleDeg, palmWidthToLengthRatio, fingerLengthRatios },
      lines,
      mountsSupported: false,
      imageQuality: { ok: true },
    });
    if (!observation.ok || !observation.value) {
      setReportError(t("palm.standard.invalidReport"));
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setSubmitting(true);
    setReportError(null);
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    try {
      const response = await authedFetch(`${AUTH_API_BASE_URL}/palm-reading/standard-report`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ observation: observation.value }),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (request.current !== controller) return;
      if (!response.ok || result?.success !== true || result.data?.usedLLM !== false) {
        setReportError(t(response.status === 400 ? "palm.standard.invalidReport"
          : response.status === 404 || response.status === 503 ? "palm.standard.disabled"
          : response.status === 429 ? "palm.standard.rateLimited" : "palm.standard.reportFailed"));
        return;
      }
      setReport({ data: result.data, observation: observation.value });
      setStage("report");
    } catch (error) {
      if (request.current === controller) {
        setReportError(t(error instanceof SignInRequiredError ? "palm.standard.signInAgain" : "palm.standard.reportFailed"));
      }
    } finally {
      window.clearTimeout(timeout);
      if (request.current === controller) {
        request.current = undefined;
        setSubmitting(false);
      }
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <input ref={input} type="file" accept={ACCEPTED_TYPES.join(",")}
        aria-label={t("palm.upload.ariaLabel")} className="hidden" onChange={upload} />
      {stage === "landing" && <>
        <section className="grid items-center gap-6 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <h1 className="text-3xl font-bold sm:text-4xl">{t("features.palm-reading.name")}</h1>
            <p className="max-w-[58ch]">{t("palm.standard.intro")}</p>
            <p className="text-sm text-muted-foreground">{t("palm.standard.privacy")}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => input.current?.click()}>{t("palm.upload.button")}</Button>
              <Button type="button" variant="outline" onClick={() => setStage("camera")}>{t("palm.standard.openCamera")}</Button>
            </div>
          </div>
          <img src="/images/palm-reading/premium-palm.jpeg" alt="" className="max-h-80 w-full rounded-xl object-cover" />
        </section>
        <div className="mt-8">
          <p className="border-y border-border py-4 text-sm">{t("palm.standard.photoGuide")}</p>
          <PalmEducation />
        </div>
      </>}
      {stage === "camera" && <section className="space-y-4">
        <h1 className="text-2xl font-bold">{t("palm.standard.openCamera")}</h1>
        <p className="text-sm">{t("palm.standard.photoGuide")}</p>
        <video ref={video} playsInline muted className="max-h-[60vh] w-full max-w-2xl rounded-xl bg-muted object-contain" />
        {cameraError && <p role="alert" className="text-destructive">{cameraError}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={!cameraReady} onClick={capture}>{t("palm.standard.capture")}</Button>
          <Button type="button" variant="outline" onClick={() => input.current?.click()}>{t("palm.upload.button")}</Button>
          <Button type="button" variant="outline" onClick={reset}>{t("palm.live.cancel")}</Button>
        </div>
      </section>}
      {stage === "preview" && imageUrl && <section className="space-y-4" data-testid="palm-preview">
        <h1 className="text-2xl font-bold">{t("palm.standard.previewTitle")}</h1>
        <img src={imageUrl} alt={t("palm.results.photoAlt")} className="max-h-[60vh] max-w-full rounded-xl object-contain" />
        <div className="flex flex-wrap gap-2">
          <Button type="button" data-testid="palm-check" onClick={() => void checkPhoto(imageUrl)}>{t("palm.standard.checkPhoto")}</Button>
          <Button type="button" variant="outline" onClick={reset}>{t("palm.standard.retake")}</Button>
        </div>
      </section>}
      {stage === "processing" && <section className="max-w-sm space-y-4" role="status">
        <h1 className="text-2xl font-bold">{t("palm.processing.detecting")}</h1>
        <progress aria-label={t("palm.processing.detecting")} value={progress} max={100} className="w-full" />
        <Button type="button" variant="outline" onClick={reset}>{t("palm.live.cancel")}</Button>
      </section>}
      {stage === "review" && processed && <section className="space-y-4" data-testid="palm-review">
        <h1 className="text-2xl font-bold">{t("palm.standard.reviewTitle")}</h1>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <PalmPhoto photo={processed.photo} />
          <form className="space-y-4" onSubmit={confirmPhoto}>
            <p className="text-sm text-muted-foreground">{t("palm.standard.reviewIntro")}</p>
            <label className="block text-sm">
              {t("palm.standard.facing")}
              <select required value={facing} onChange={(e) => { setFacing(e.currentTarget.value as typeof facing); setReviewError(""); }}
                className="mt-1 block min-h-11 w-full rounded-md border border-input bg-background px-2">
                <option value="">{t("palm.standard.choose")}</option>
                <option value="palm">{t("palm.standard.palmSide")}</option>
                <option value="back">{t("palm.standard.backSide")}</option>
              </select>
            </label>
            {facing !== "back" && <>
              <label className="block text-sm">
                {t("palm.results.handInPhoto")}
                <select required value={actualHand} onChange={(e) => { setActualHand(e.currentTarget.value as typeof actualHand); setReviewError(""); }}
                  className="mt-1 block min-h-11 w-full rounded-md border border-input bg-background px-2">
                  <option value="">{t("palm.standard.choose")}</option>
                  <option value="Left">{t("palm.handedness.Left")}</option>
                  <option value="Right">{t("palm.handedness.Right")}</option>
                </select>
              </label>
              <label className="flex min-h-11 items-start gap-2 text-sm">
                <input type="checkbox" checked={mirrored} className="mt-1"
                  onChange={(e) => { setMirrored(e.currentTarget.checked); setReviewError(""); }} />
                {t("palm.standard.mirrored")}
              </label>
              <label className="block text-sm">
                {t("palm.standard.dominance")}
                <select required value={dominance} onChange={(e) => setDominance(e.currentTarget.value as typeof dominance)}
                  className="mt-1 block min-h-11 w-full rounded-md border border-input bg-background px-2">
                  <option value="">{t("palm.standard.choose")}</option>
                  <option value="Left">{t("palm.handedness.Left")}</option>
                  <option value="Right">{t("palm.handedness.Right")}</option>
                  <option value="unknown">{t("palm.standard.unknownDominance")}</option>
                </select>
              </label>
            </>}
            {reviewError && <p className="text-sm text-destructive" role="alert">{reviewError}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" data-testid="palm-confirm-photo" disabled={!facing || (facing !== "back" && (!actualHand || !dominance))}>
                {t(facing === "back" ? "palm.standard.rejectPhoto" : "palm.standard.autoAnalyze")}
              </Button>
              <Button type="button" variant="outline" onClick={reset}>{t("palm.standard.retake")}</Button>
            </div>
          </form>
        </div>
      </section>}
      {stage === "detecting" && <section className="max-w-sm space-y-4" role="status">
        <h1 className="text-2xl font-bold">{t("palm.standard.autoDetecting")}</h1>
        <progress aria-label={t("palm.standard.autoDetecting")} className="w-full" />
        <Button type="button" variant="outline" onClick={reset}>{t("palm.live.cancel")}</Button>
      </section>}
      {stage === "detected" && processed && (() => {
        const ids = ["heart", "head", "life", "fate"] as const;
        const paths = Object.fromEntries(ids.map((id) => [id, lines[id]?.path]));
        const anyLine = ids.some((id) => lines[id]?.status === "DETECTED" || lines[id]?.status === "UNCERTAIN");
        return <section className="space-y-4" data-testid="palm-detected">
          <h1 className="text-2xl font-bold">{t("palm.standard.detectedTitle")}</h1>
          <div className="grid items-start gap-6 md:grid-cols-2">
            <PalmPhoto photo={processed.photo} paths={paths} />
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{anyLine ? t("palm.standard.detectedIntro") : t("palm.standard.noAutoLines")}</p>
              <ul className="space-y-1 text-sm">
                {ids.map((id) => (
                  <li key={id} className="flex justify-between gap-2">
                    <span>{t(`palm.standard.lines.${id}`)}</span>
                    <span className="text-muted-foreground">{t(`palm.standard.status.${lines[id]?.status ?? "NOT_OBSERVED"}`)}</span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">{t("palm.standard.detectedNote")}</p>
              {reportError && <p className="text-sm text-destructive" role="alert">{reportError}</p>}
              <div className="flex flex-wrap gap-2">
                {anyLine && <Button type="button" data-testid="palm-detected-generate" disabled={submitting} onClick={() => void generateReport()}>
                  {t(submitting ? "palm.standard.generating" : "palm.standard.generate")}
                </Button>}
                <Button type="button" variant="outline" onClick={() => setStage("tracing")}>{t("palm.standard.adjustLines")}</Button>
                <Button type="button" variant="outline" onClick={reset}>{t("palm.standard.retake")}</Button>
              </div>
            </div>
          </div>
        </section>;
      })()}
      {stage === "tracing" && processed && <PalmTraceEditor
        photo={processed.photo} lines={lines} busy={submitting} reportError={reportError}
        onLine={(id, line) => {
          setReportError(null);
          setLines((previous) => {
            const next = { ...previous };
            if (line) next[id] = line;
            else delete next[id];
            if (id === "life" && next.head?.characteristics?.originWithLife) {
              const characteristics = { ...next.head.characteristics };
              delete characteristics.originWithLife;
              next.head = { ...next.head, characteristics };
            }
            return next;
          });
        }}
        onSubmit={() => void generateReport()} onRetake={reset}
      />}
      {stage === "report" && processed && report && <PalmStandardReport
        report={report.data} observation={report.observation} photo={processed.photo}
        onRetake={reset} onEdit={() => setStage("tracing")}
      />}
      {stage === "retake" && <section className="space-y-4" data-testid="palm-retake">
        <h1 className="text-2xl font-bold">{t("palm.retake.title")}</h1>
        <p role="alert">{imageError}</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => input.current?.click()}>{t("palm.retake.uploadAnother")}</Button>
          <Button type="button" variant="outline" onClick={() => setStage("camera")}>{t("palm.standard.openCamera")}</Button>
          <Button type="button" variant="outline" onClick={reset}>{t("palm.retake.back")}</Button>
        </div>
      </section>}
    </div>
  );
}