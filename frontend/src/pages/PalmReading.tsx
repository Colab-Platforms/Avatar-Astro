import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Camera, CheckCircle2, ShieldCheck, Sun, Upload, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FEATURES } from "@/data/featureCatalog";
import { useFeatureTitle } from "@/hooks/useFeatureTitle";
import { useBackOverride } from "@/context/NavigationContext";
import { defaultPalmAnalysisEngine, loadImageFromDataUrl } from "@/lib/palmAnalysis";
import { buildPalmFrame } from "@/lib/palmAnalysis/geometry";
import { autoDetectLines } from "@/lib/palmAnalysis/creaseDetector";
import { promoteDetectedLines } from "@/lib/palmAnalysis/promoteDetected";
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
    <div className="mx-auto w-full max-w-[1536px] px-4 page-top pb-6 sm:px-6 lg:px-10 xl:px-12">
      <section className="space-y-3 rounded-3xl border border-[#54202e]/15 bg-[#FFF8F3] p-6 shadow-sm sm:p-8">
        <h1 className="t-h1 text-[#45232a]">{t("features.palm-reading.name")}</h1>
        <p className="max-w-[65ch] text-base leading-relaxed text-[#805B58]">{t("palm.standard.disabled")}</p>
      </section>
    </div>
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
    // Clicking Generate is the user's explicit confirmation of the detected lines: promote accepted
    // auto-detections to definitive evidence so the (unchanged) rule engine can interpret them.
    const confirmedLines = promoteDetectedLines(lines, palmWidthToLengthRatio);
    const observation = validateObservation({
      schemaVersion: OBSERVATION_SCHEMA_VERSION,
      handedness: actualHand,
      handDominance: dominance === "Left" || dominance === "Right" ? dominance : undefined,
      handType,
      geometry: { thumbAngleDeg, palmWidthToLengthRatio, fingerLengthRatios },
      lines: confirmedLines,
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

  const palmLines = [
    { id: "heart", color: "#d94b78" },
    { id: "head", color: "#2d7eb8" },
    { id: "life", color: "#2e945d" },
    { id: "fate", color: "#c48f20" },
  ] as const;

  const idealGuides = [0, 1, 2, 3, 4].map((i) => t(`palm.guidelines.idealItems.${i}`));
  const avoidGuides = [0, 1, 2, 3, 4].map((i) => t(`palm.guidelines.avoidItems.${i}`));

  const containerCls = "mx-auto w-full max-w-[1536px] px-4 sm:px-6 lg:px-10 xl:px-12";

  return (
    <div className="w-full">
      <input ref={input} type="file" accept={ACCEPTED_TYPES.join(",")}
        aria-label={t("palm.upload.ariaLabel")} className="hidden" onChange={upload} />
      {stage === "landing" && <>
        <section className={`${containerCls} page-top pb-6 md:pb-8 lg:pb-[22px]`}>
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] xl:gap-16">
            <div className="min-w-0 space-y-6">
              <div className="space-y-4">
                <h1 className="t-hero text-balance text-[#45232a]">{t("features.palm-reading.name")}</h1>
                <p className="max-w-[58ch] text-base leading-relaxed text-[#805B58] sm:text-lg">{t("palm.standard.intro")}</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button type="button" size="lg" className="min-h-12 w-full rounded-xl px-7 text-base shadow-sm transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0 sm:w-auto" onClick={() => input.current?.click()}>
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {t("palm.upload.button")}
                </Button>
                <Button type="button" variant="outline" size="lg" className="min-h-12 w-full rounded-xl border-[#54202e]/30 bg-[#FFF8F3] px-7 text-base text-[#45232a] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-[#F5DCD0] hover:text-[#45232a] active:translate-y-0 sm:w-auto" onClick={() => setStage("camera")}>
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  {t("palm.standard.openCamera")}
                </Button>
              </div>
              <p className="text-sm leading-relaxed text-[#805B58]">{t("palm.standard.coinNotice", { defaultValue: "Generating your reading uses AI and consumes coins from your wallet." })}</p>
              <div className="grid gap-4 border-t border-[#54202e]/15 pt-6 sm:grid-cols-2">
                <div className="flex items-start gap-3 text-sm leading-relaxed text-[#805B58]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#54202e]" aria-hidden="true" />
                  <p>{t("palm.standard.privacy")}</p>
                </div>
                <div className="flex items-start gap-3 text-sm leading-relaxed text-[#805B58]">
                  <Sun className="mt-0.5 h-4 w-4 shrink-0 text-[#54202e]" aria-hidden="true" />
                  <p>{t("palm.standard.photoGuide")}</p>
                </div>
              </div>
            </div>
            <div className="mx-auto w-full max-w-[300px] sm:max-w-[360px] lg:ml-auto lg:mr-0 lg:max-w-[410px] xl:max-w-[440px]">
              <div className="group relative">
                <div className="absolute -bottom-3 -right-3 hidden h-full w-full rounded-2xl border border-[#B96F58]/55 sm:block" aria-hidden="true" />
                <div className="relative overflow-hidden rounded-2xl border border-[#B96F58]/50 bg-[#121629] shadow-[0_22px_50px_-18px_rgba(84, 32, 46,0.45)]">
                  <img
                    src="/images/palm-reading/premium-palm.jpeg"
                    alt={t("palm.hero.imageAlt")}
                    width={632}
                    height={873}
                    className="block aspect-[632/873] h-auto w-full object-contain transition-transform duration-500 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="palm-lines-overview-title" className="w-full border-y border-[#EBCBBE] bg-[#FFF8F3]">
          <div className={`${containerCls} py-[var(--space-section-half)]`}>
            <div className="space-y-2">
              <h2 id="palm-lines-overview-title" className="t-h2 text-[#45232a]">{t("palm.standard.linesTitle")}</h2>
              <p className="max-w-[65ch] text-sm leading-relaxed text-[#805B58] sm:text-base">{t("features.palm-reading.subtitle")}</p>
            </div>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {palmLines.map(({ id, color }) => (
                <li key={id} className="rounded-2xl border border-[#54202e]/15 bg-[#FCEAE1]/70 p-5 transition-colors hover:border-[#B96F58]/60">
                  <div className="mb-2.5 flex items-center gap-2.5">
                    <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                    <h3 className="text-base font-semibold text-[#45232a]">{t(`palm.standard.lines.${id}`)}</h3>
                  </div>
                  <p className="text-sm leading-relaxed text-[#805B58]">{t(`palm.standard.guide.${id}`)}</p>
                </li>
              ))}
            </ul>

            <div className="mt-6 border-t border-[#54202e]/10 pt-6 md:mt-8 md:pt-8">
              <h2 className="t-h2 text-[#45232a]">{t("palm.guidelines.title")}</h2>
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <div className="rounded-2xl border border-[#54202e]/15 bg-[#FCEAE1]/70 p-5 sm:p-6">
                  <h3 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#54202e]">
                    <CheckCircle2 className="h-4 w-4 text-[#2e945d]" aria-hidden="true" />
                    {t("palm.guidelines.ideal")}
                  </h3>
                  <ul className="space-y-2.5 text-sm leading-relaxed text-[#45232a]">
                    {idealGuides.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2e945d]" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl border border-[#54202e]/15 bg-[#FCEAE1]/70 p-5 sm:p-6">
                  <h3 className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[#54202e]">
                    <XCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
                    {t("palm.guidelines.avoid")}
                  </h3>
                  <ul className="space-y-2.5 text-sm leading-relaxed text-[#45232a]">
                    {avoidGuides.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        <PalmEducation />
      </>}
      {stage !== "landing" && <div className={`${containerCls} page-top pb-6 sm:pb-8`}>
        {stage === "camera" && <section className="space-y-5 rounded-3xl border border-[#54202e]/15 bg-[#FFF8F3] p-5 shadow-sm sm:p-8">
          <div className="space-y-2">
            <h1 className="t-h1 text-2xl text-[#45232a] sm:text-3xl">{t("palm.standard.openCamera")}</h1>
            <p className="max-w-[60ch] text-sm leading-relaxed text-[#805B58] sm:text-base">{t("palm.standard.photoGuide")}</p>
          </div>
          <video ref={video} playsInline muted className="max-h-[60vh] w-full max-w-3xl rounded-2xl border border-[#54202e]/15 bg-[#45232a]/10 object-contain" />
          {cameraError && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{cameraError}</p>}
          <div className="flex flex-wrap gap-3">
            <Button type="button" className="min-h-11 rounded-xl px-5" disabled={!cameraReady} onClick={capture}>{t("palm.standard.capture")}</Button>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={() => input.current?.click()}>{t("palm.upload.button")}</Button>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={reset}>{t("palm.live.cancel")}</Button>
          </div>
        </section>}
        {stage === "preview" && imageUrl && <section className="space-y-5 rounded-3xl border border-[#54202e]/15 bg-[#FFF8F3] p-5 shadow-sm sm:p-8" data-testid="palm-preview">
          <h1 className="t-h1 text-2xl text-[#45232a] sm:text-3xl">{t("palm.standard.previewTitle")}</h1>
          <div className="flex justify-center rounded-2xl border border-[#54202e]/10 bg-[#FCEAE1]/50 p-3 sm:p-5">
            <img src={imageUrl} alt={t("palm.results.photoAlt")} className="max-h-[62vh] w-auto max-w-full rounded-xl object-contain" />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="button" className="min-h-11 rounded-xl px-5" data-testid="palm-check" onClick={() => void checkPhoto(imageUrl)}>{t("palm.standard.checkPhoto")}</Button>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={reset}>{t("palm.standard.retake")}</Button>
          </div>
        </section>}
        {stage === "processing" && <section className="mx-auto max-w-md space-y-5 rounded-3xl border border-[#54202e]/15 bg-[#FFF8F3] p-6 text-center shadow-sm sm:p-8" role="status">
          <h1 className="t-h1 text-2xl text-[#45232a]">{t("palm.processing.detecting")}</h1>
          <progress aria-label={t("palm.processing.detecting")} value={progress} max={100} className="h-2.5 w-full overflow-hidden rounded-full accent-[#54202e]" />
          <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={reset}>{t("palm.live.cancel")}</Button>
        </section>}
        {stage === "review" && processed && <section className="space-y-6" data-testid="palm-review">
          <h1 className="t-h1 text-2xl text-[#45232a] sm:text-3xl">{t("palm.standard.reviewTitle")}</h1>
          <div className="grid items-start gap-6 md:grid-cols-2 lg:gap-10">
            <div className="flex min-w-0 justify-center md:justify-start">
              <PalmPhoto photo={processed.photo} />
            </div>
            <form className="space-y-4 rounded-2xl border border-[#54202e]/15 bg-[#FFF8F3] p-5 shadow-sm sm:p-6" onSubmit={confirmPhoto}>
              <p className="text-sm leading-relaxed text-[#805B58]">{t("palm.standard.reviewIntro")}</p>
              <label className="block text-sm font-medium text-[#45232a]">
                {t("palm.standard.facing")}
                <select required value={facing} onChange={(e) => { setFacing(e.currentTarget.value as typeof facing); setReviewError(""); }}
                  className="mt-1.5 block min-h-11 w-full rounded-lg border border-[#54202e]/25 bg-[#FFF8F3] px-3 text-[#45232a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]">
                  <option value="">{t("palm.standard.choose")}</option>
                  <option value="palm">{t("palm.standard.palmSide")}</option>
                  <option value="back">{t("palm.standard.backSide")}</option>
                </select>
              </label>
              {facing !== "back" && <>
                <label className="block text-sm font-medium text-[#45232a]">
                  {t("palm.results.handInPhoto")}
                  <select required value={actualHand} onChange={(e) => { setActualHand(e.currentTarget.value as typeof actualHand); setReviewError(""); }}
                    className="mt-1.5 block min-h-11 w-full rounded-lg border border-[#54202e]/25 bg-[#FFF8F3] px-3 text-[#45232a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]">
                    <option value="">{t("palm.standard.choose")}</option>
                    <option value="Left">{t("palm.handedness.Left")}</option>
                    <option value="Right">{t("palm.handedness.Right")}</option>
                  </select>
                </label>
                <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg py-1.5 text-sm leading-relaxed text-[#805B58]">
                  <input type="checkbox" checked={mirrored} className="mt-1 h-4 w-4 shrink-0 accent-[#54202e]"
                    onChange={(e) => { setMirrored(e.currentTarget.checked); setReviewError(""); }} />
                  <span>{t("palm.standard.mirrored")}</span>
                </label>
                <label className="block text-sm font-medium text-[#45232a]">
                  {t("palm.standard.dominance")}
                  <select required value={dominance} onChange={(e) => setDominance(e.currentTarget.value as typeof dominance)}
                    className="mt-1.5 block min-h-11 w-full rounded-lg border border-[#54202e]/25 bg-[#FFF8F3] px-3 text-[#45232a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B96F58]">
                    <option value="">{t("palm.standard.choose")}</option>
                    <option value="Left">{t("palm.handedness.Left")}</option>
                    <option value="Right">{t("palm.handedness.Right")}</option>
                    <option value="unknown">{t("palm.standard.unknownDominance")}</option>
                  </select>
                </label>
              </>}
              {reviewError && <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">{reviewError}</p>}
              <div className="flex flex-wrap gap-3 pt-1">
                <Button type="submit" className="min-h-11 rounded-xl px-5" data-testid="palm-confirm-photo" disabled={!facing || (facing !== "back" && (!actualHand || !dominance))}>
                  {t(facing === "back" ? "palm.standard.rejectPhoto" : "palm.standard.autoAnalyze")}
                </Button>
                <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={reset}>{t("palm.standard.retake")}</Button>
              </div>
            </form>
          </div>
        </section>}
        {stage === "detecting" && <section className="mx-auto max-w-md space-y-5 rounded-3xl border border-[#54202e]/15 bg-[#FFF8F3] p-6 text-center shadow-sm sm:p-8" role="status">
          <h1 className="t-h1 text-2xl text-[#45232a]">{t("palm.standard.autoDetecting")}</h1>
          <progress aria-label={t("palm.standard.autoDetecting")} className="h-2.5 w-full overflow-hidden rounded-full accent-[#54202e]" />
          <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={reset}>{t("palm.live.cancel")}</Button>
        </section>}
        {stage === "detected" && processed && (() => {
          const ids = ["heart", "head", "life", "fate"] as const;
          const paths = Object.fromEntries(ids.map((id) => [id, lines[id]?.path]));
          const anyLine = ids.some((id) => lines[id]?.status === "DETECTED" || lines[id]?.status === "UNCERTAIN");
          return <section className="space-y-6" data-testid="palm-detected">
            <h1 className="t-h1 text-2xl text-[#45232a] sm:text-3xl">{t("palm.standard.detectedTitle")}</h1>
            <div className="grid items-start gap-6 md:grid-cols-2 lg:gap-10">
              <div className="flex min-w-0 justify-center md:justify-start">
                <PalmPhoto photo={processed.photo} paths={paths} />
              </div>
              <div className="space-y-4 rounded-2xl border border-[#54202e]/15 bg-[#FFF8F3] p-5 shadow-sm sm:p-6">
                <p className="text-sm leading-relaxed text-[#805B58]">{anyLine ? t("palm.standard.detectedIntro") : t("palm.standard.noAutoLines")}</p>
                {/* Previous behavior: listed all four lines regardless of detection — kept for future use.
                <ul className="divide-y divide-[#54202e]/10 text-sm">
                  {ids.map((id) => (
                    <li key={id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="font-medium text-[#45232a]">{t(`palm.standard.lines.${id}`)}</span>
                      <span className="text-[#805B58]">{t(`palm.standard.status.${lines[id]?.status ?? "NOT_OBSERVED"}`)}</span>
                    </li>
                  ))}
                </ul>
                */}
                {anyLine && <ul className="divide-y divide-[#54202e]/10 text-sm">
                  {ids.filter((id) => lines[id]?.status === "DETECTED" || lines[id]?.status === "UNCERTAIN").map((id) => (
                    <li key={id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="font-medium text-[#45232a]">{t(`palm.standard.lines.${id}`)}</span>
                      <span className="text-[#805B58]">{t(`palm.standard.status.${lines[id]?.status ?? "NOT_OBSERVED"}`)}</span>
                    </li>
                  ))}
                </ul>}
                <p className="text-xs leading-relaxed text-[#805B58]">{t("palm.standard.detectedNote")}</p>
                {reportError && <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">{reportError}</p>}
                <div className="flex flex-wrap gap-3 pt-1">
                  {anyLine && <Button type="button" className="min-h-11 rounded-xl px-5" data-testid="palm-detected-generate" disabled={submitting} onClick={() => void generateReport()}>
                    {t(submitting ? "palm.standard.generating" : "palm.standard.generate")}
                  </Button>}
                  <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={() => setStage("tracing")}>{t("palm.standard.adjustLines")}</Button>
                  <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={reset}>{t("palm.standard.retake")}</Button>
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
        {stage === "retake" && <section className="mx-auto max-w-lg space-y-5 rounded-3xl border border-[#54202e]/15 bg-[#FFF8F3] p-6 shadow-sm sm:p-8" data-testid="palm-retake">
          <h1 className="t-h1 text-2xl text-[#45232a] sm:text-3xl">{t("palm.retake.title")}</h1>
          <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm leading-relaxed text-destructive">{imageError}</p>
          <div className="flex flex-wrap gap-3">
            <Button type="button" className="min-h-11 rounded-xl px-5" onClick={() => input.current?.click()}>{t("palm.retake.uploadAnother")}</Button>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={() => setStage("camera")}>{t("palm.standard.openCamera")}</Button>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl border-[#54202e]/30 px-5 text-[#45232a]" onClick={reset}>{t("palm.retake.back")}</Button>
          </div>
        </section>}
      </div>}
    </div>
  );
}