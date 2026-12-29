import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play, RotateCw, Volume1, Volume2, VolumeX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { AUDIO_LANGUAGES, useAstrologyAudio, type AudioLanguage } from "@/lib/astrologyAudio";

const SPEEDS = [0.75, 1, 1.25, 1.5, 2] as const;

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

interface Props {
  /** Tool slug, e.g. "tarot". Must match the feature id in featureCatalog. */
  toolSlug: string;
  /**
   * "card": a premium player card that always shows its controls (disabled when no audio) with a clear status line.
   * "guide": the calm, flat guide player (language tabs, progress, time, volume, speed, friendly states and retry).
   */
  variant?: "default" | "card" | "guide";
  /** Layout classes for the outer box. Default: centred, 36rem wide, with space below (the About block). */
  className?: string;
}

/**
 * Listen-to-this-section player for a tool's About block. It only asks the API which audio is published;
 * the MP3 (hosted on Cloudinary) is not downloaded until Play is pressed, and ElevenLabs is never involved.
 */
export default function AboutAudioPlayer({ toolSlug, variant = "default", className = "mx-auto mb-6 w-full max-w-xl" }: Props) {
  const { t } = useTranslation();
  const [language, setLanguage] = useState<AudioLanguage>("en");
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState<number>(1);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rateRef = useRef(rate);
  rateRef.current = rate;
  const volumeRef = useRef({ volume: 1, muted: false });
  volumeRef.current = { volume, muted };

  const q = useAstrologyAudio(toolSlug, language);
  const url = q.data?.available ? q.data.url : null;
  const metaDuration = q.data?.available ? q.data.durationSeconds : null;

  const release = useCallback(() => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    }
    audioRef.current = null;
    setPlaying(false);
    setLoading(false);
    setTime(0);
  }, []);

  // Switching language (or the published file changing) stops the old audio so two never play at once.
  useEffect(() => {
    release();
    setFailed(false);
    setDuration(metaDuration ?? 0);
    return release;
  }, [language, url, metaDuration, release]);

  const ensureAudio = () => {
    if (audioRef.current || !url) return audioRef.current;
    const a = new Audio();
    a.preload = "none";
    a.src = url; // the download starts on play(), not here
    a.playbackRate = rateRef.current;
    a.volume = volumeRef.current.volume;
    a.muted = volumeRef.current.muted;
    a.addEventListener("timeupdate", () => setTime(a.currentTime));
    a.addEventListener("loadedmetadata", () => Number.isFinite(a.duration) && setDuration(a.duration));
    a.addEventListener("waiting", () => setLoading(true));
    a.addEventListener("playing", () => { setLoading(false); setPlaying(true); });
    a.addEventListener("pause", () => setPlaying(false));
    a.addEventListener("ended", () => { setPlaying(false); setTime(0); a.currentTime = 0; });
    a.addEventListener("error", () => { setFailed(true); setLoading(false); setPlaying(false); });
    audioRef.current = a;
    return a;
  };

  const toggle = async () => {
    const a = ensureAudio();
    if (!a) return;
    if (!a.paused) return a.pause();
    setFailed(false);
    setLoading(true);
    try {
      await a.play();
    } catch {
      setFailed(true);
      setLoading(false);
    }
  };

  const seek = (v: number) => {
    if (audioRef.current) audioRef.current.currentTime = v;
    setTime(v);
  };

  const changeRate = (r: number) => {
    setRate(r);
    if (audioRef.current) audioRef.current.playbackRate = r;
  };

  const changeVolume = (v: number) => {
    setVolume(v);
    setMuted(v === 0);
    if (audioRef.current) {
      audioRef.current.volume = v;
      audioRef.current.muted = v === 0;
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (audioRef.current) audioRef.current.muted = next;
    if (!next && volume === 0) changeVolume(0.6);
  };

  /** A failed file is dropped and a fresh element is created, so a broken or stale connection is not reused. */
  const retryPlay = () => {
    release();
    setFailed(false);
    void toggle();
  };

  const langLabel = AUDIO_LANGUAGES.find((l) => l.code === language)!.label;

  if (variant === "guide") {
    const ready = !!url && !q.isLoading && !q.isError;
    const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
    const status = q.isLoading
      ? "checking"
      : q.isError
        ? "error"
        : !url
          ? "unavailable"
          : failed
            ? "playFailed"
            : loading
              ? "buffering"
              : playing
                ? "playing"
                : "paused";
    const VolIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;
    const ring = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8E4F43]";
    return (
      <div
        data-testid="about-audio-player"
        data-status={status}
        role="group"
        aria-label={t("gunaText.audio.guideTitle")}
        className="w-full rounded-2xl border border-[#EBCBBE] bg-[#FFF8F3] p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#C69A4A]/15 text-[#8E6A22]">
              <Volume2 className="h-5 w-5" />
            </span>
            <div>
              <p className="font-home-serif text-[18px] font-semibold leading-tight text-[#54202E]">{t("gunaText.audio.guideTitle")}</p>
              <p className="mt-0.5 text-[13.5px] text-[#805B58]">{t("gunaText.audio.guideHint")}</p>
            </div>
          </div>
          <div role="radiogroup" aria-label={t("gunaText.audio.language")} className="flex gap-1.5">
            {AUDIO_LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                role="radio"
                aria-checked={language === l.code}
                onClick={() => setLanguage(l.code)}
                className={`min-h-[40px] rounded-full px-4 text-[14px] font-medium transition-colors duration-200 motion-reduce:transition-none ${ring} ${
                  language === l.code ? "bg-[#54202E] text-[#FFF4EC]" : "border border-[#D9A38F]/70 text-[#54202E] hover:bg-[#F5DCD0]/60"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className={`mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 transition-opacity duration-200 motion-reduce:transition-none ${ready ? "" : "opacity-60"}`}>
          <button
            type="button"
            onClick={toggle}
            disabled={!ready}
            aria-label={playing ? t("gunaText.audio.pause") : t("gunaText.audio.play")}
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#54202E] text-[#FFF4EC] transition-[background-color,transform] duration-200 hover:bg-[#722E40] active:scale-95 disabled:cursor-not-allowed disabled:bg-[#54202E]/40 motion-reduce:transition-none ${ring}`}
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5 translate-x-px" aria-hidden="true" />}
          </button>

          <div className="min-w-[10rem] flex-1">
            <div className="relative flex h-6 max-md:h-8 items-center rounded-full focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#8E4F43]">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#D9A38F]/35">
                <div className="h-full rounded-full bg-[#B96F58] transition-[width] duration-200 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
              </div>
              <input
                type="range"
                aria-label={t("gunaText.audio.progress")}
                aria-valuetext={`${fmt(time)} / ${duration > 0 ? fmt(duration) : "--:--"}`}
                min={0}
                max={duration > 0 ? duration : 1}
                step={0.1}
                value={Math.min(time, duration || 0)}
                disabled={!audioRef.current || duration <= 0}
                onChange={(e) => seek(Number(e.target.value))}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
              />
            </div>
            <div className="mt-0.5 flex justify-between text-[12.5px] tabular-nums text-[#805B58]">
              <span>{fmt(time)}</span>
              <span>{duration > 0 ? fmt(duration) : "--:--"}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              disabled={!ready}
              aria-label={muted || volume === 0 ? t("gunaText.audio.unmute") : t("gunaText.audio.mute")}
              aria-pressed={muted || volume === 0}
              className={`flex h-10 w-10 items-center justify-center rounded-full text-[#54202E] transition-colors hover:bg-[#F5DCD0]/70 disabled:cursor-not-allowed motion-reduce:transition-none ${ring}`}
            >
              <VolIcon className="h-5 w-5" aria-hidden="true" />
            </button>
            <input
              type="range"
              aria-label={t("gunaText.audio.volume")}
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              disabled={!ready}
              onChange={(e) => changeVolume(Number(e.target.value))}
              className="hidden h-1.5 w-20 cursor-pointer accent-[#B96F58] disabled:cursor-not-allowed sm:block"
            />
            <select
              value={rate}
              disabled={!ready}
              onChange={(e) => changeRate(Number(e.target.value))}
              aria-label={t("gunaText.audio.speed")}
              className={`min-h-[40px] rounded-lg border border-[#D9A38F]/70 bg-transparent px-2 text-[13px] text-[#54202E] disabled:cursor-not-allowed ${ring}`}
            >
              {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
            </select>
          </div>
        </div>

        <div className="mt-3 min-h-[24px] text-[14px] text-[#805B58]" aria-live="polite">
          {status === "checking" && (
            <p role="status" className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> {t("gunaText.audio.guideChecking")}
            </p>
          )}
          {status === "buffering" && (
            <p role="status" className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> {t("gunaText.audio.buffering")}
            </p>
          )}
          {status === "playing" && <p role="status">{t("gunaText.audio.nowPlaying", { language: langLabel })}</p>}
          {status === "unavailable" && (
            <p role="status" data-testid="audio-unavailable">{t("gunaText.audio.guideUnavailable", { language: langLabel })}</p>
          )}
          {status === "error" && (
            <p role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2" data-testid="audio-check-failed">
              <span>{t("gunaText.audio.guideCheckFailed")}</span>
              <button type="button" onClick={() => q.refetch()} className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#B96F58]/60 px-3 text-[13.5px] font-semibold text-[#54202E] hover:bg-[#F5DCD0]/60 ${ring}`}>
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> {t("gunaText.audio.tryAgain")}
              </button>
            </p>
          )}
          {status === "playFailed" && (
            <p role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span>{t("gunaText.audio.guidePlayFailed")}</span>
              <button type="button" onClick={retryPlay} className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#B96F58]/60 px-3 text-[13.5px] font-semibold text-[#54202E] hover:bg-[#F5DCD0]/60 ${ring}`}>
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" /> {t("gunaText.audio.tryAgain")}
              </button>
            </p>
          )}
        </div>
      </div>
    );
  }

  if (variant === "card") {
    const ready = !!url && !q.isLoading && !q.isError;
    const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
    return (
      <div
        data-testid="about-audio-player"
        role="group"
        aria-label={t("gunaText.audio.listen")}
        className="w-full rounded-2xl border border-[#B96F58]/35 bg-[#FFF8F3]/90 p-4 shadow-[0_10px_28px_-18px_rgba(84,35,15,0.35)] sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2.5 font-home-serif text-[16px] font-semibold text-[#54202E]">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#B96F58]/50 bg-[#FCEAE1] text-[#8E4F43]">
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            </span>
            {t("gunaText.audio.listen")}
          </p>
          <div role="radiogroup" aria-label={t("gunaText.audio.language")} className="flex gap-1.5">
            {AUDIO_LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                role="radio"
                aria-checked={language === l.code}
                onClick={() => setLanguage(l.code)}
                className={`rounded-full px-3 py-1 text-[13px] font-medium transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B96F58] ${
                  language === l.code ? "bg-[#54202E] text-[#FFF4EC]" : "border border-[#B96F58]/45 text-[#54202E] hover:border-[#B96F58] hover:bg-[#B96F58]/10"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3.5">
          <button
            type="button"
            onClick={toggle}
            disabled={!ready}
            aria-label={playing ? t("gunaText.audio.pause") : t("gunaText.audio.play")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#54202E] text-[#FFF4EC] shadow-[0_6px_16px_-6px_rgba(84,35,15,0.6)] transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-px hover:bg-[#722E40] hover:shadow-[0_8px_20px_-6px_rgba(84,35,15,0.6),0_0_0_2px_rgba(185,111,88,0.5)] active:translate-y-0 active:scale-95 disabled:cursor-not-allowed disabled:bg-[#54202E]/35 disabled:shadow-none disabled:hover:translate-y-0 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B96F58]"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5 translate-x-px" aria-hidden="true" />}
          </button>
          <div className="min-w-0 flex-1">
            <div className="relative h-1.5 w-full rounded-full bg-[#B96F58]/20">
              <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#B96F58] to-[#D9A38F] transition-[width] duration-200" style={{ width: `${pct}%` }} />
              <input
                type="range"
                aria-label={t("gunaText.audio.progress")}
                min={0}
                max={duration > 0 ? duration : 1}
                step={0.1}
                value={Math.min(time, duration || 0)}
                disabled={!audioRef.current || duration <= 0}
                onChange={(e) => seek(Number(e.target.value))}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-default"
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[12px] tabular-nums text-[#805B58]">
              <span>{fmt(time)}</span>
              <span>{duration > 0 ? fmt(duration) : "--:--"}</span>
            </div>
          </div>
          {ready && (
            <select
              value={rate}
              onChange={(e) => changeRate(Number(e.target.value))}
              aria-label={t("gunaText.audio.speed")}
              className="rounded-lg border border-[#B96F58]/45 bg-transparent px-1.5 py-1 text-[12px] text-[#54202E]"
            >
              {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
            </select>
          )}
        </div>

        {q.isLoading ? (
          <p className="mt-3 flex items-center gap-2 text-[13.5px] text-[#805B58]" role="status">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> {t("gunaText.audio.checking")}
          </p>
        ) : q.isError ? (
          <p className="mt-3 flex flex-wrap items-center gap-2 text-[13.5px] text-[#805B58]" role="status">
            {t("gunaText.audio.checkFailed")}
            <button type="button" onClick={() => q.refetch()} className="inline-flex items-center gap-1 rounded-full border border-[#B96F58]/50 px-2.5 py-0.5 text-[12.5px] font-semibold text-[#54202E] transition-colors hover:bg-[#B96F58]/12">
              <RotateCw className="h-3 w-3" aria-hidden="true" /> {t("gunaText.audio.tryAgain")}
            </button>
          </p>
        ) : !url ? (
          <p className="mt-3 text-[13.5px] text-[#805B58]" role="status" data-testid="audio-unavailable">
            {t("gunaText.audio.unavailable", { language: langLabel })}
          </p>
        ) : failed ? (
          <p className="mt-3 text-[13.5px] text-[#8E2A1A]" role="alert">{t("gunaText.audio.playFailed")}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      data-testid="about-audio-player"
      role="group"
      aria-label={t("gunaText.audio.listen")}
      className={`${className} rounded-2xl border border-[#54202e]/15 bg-white/[0.06] p-3 sm:p-4`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-[#54202e]">
          <Volume2 className="h-4 w-4" aria-hidden="true" /> {t("gunaText.audio.listen")}
        </p>
        <div role="radiogroup" aria-label={t("gunaText.audio.language")} className="flex gap-1">
          {AUDIO_LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              role="radio"
              aria-checked={language === l.code}
              onClick={() => setLanguage(l.code)}
              className={`inline-flex min-h-[40px] items-center rounded-full px-3 text-xs font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#54202e] ${
                language === l.code ? "bg-[#54202e] text-white" : "border border-[#54202e]/25 text-[#54202e] hover:bg-[#54202e]/10"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {q.isLoading ? (
        <p className="mt-3 flex items-center gap-2 text-sm text-[#805B58]" role="status">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {t("gunaText.audio.checking")}
        </p>
      ) : q.isError ? (
        <p className="mt-3 text-sm text-[#805B58]" role="status">
          {t("gunaText.audio.checkFailed")}{" "}
          <button type="button" onClick={() => q.refetch()} className="font-medium text-[#54202e] underline">{t("gunaText.audio.tryAgain")}</button>
        </p>
      ) : !url ? (
        <p className="mt-3 text-sm text-[#805B58]" role="status" data-testid="audio-unavailable">
          {t("gunaText.audio.unavailable", { language: langLabel })}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? t("gunaText.audio.pause") : t("gunaText.audio.play")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#54202e] text-white transition hover:bg-[#722e40] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#54202e]"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5 translate-x-px" aria-hidden="true" />}
          </button>
          <div className="min-w-[8rem] flex-1">
            <input
              type="range"
              aria-label={t("gunaText.audio.progress")}
              min={0}
              max={duration > 0 ? duration : 1}
              step={0.1}
              value={Math.min(time, duration || 0)}
              disabled={!audioRef.current || duration <= 0}
              onChange={(e) => seek(Number(e.target.value))}
              className="h-1.5 w-full cursor-pointer accent-[#54202e] disabled:cursor-default"
            />
            <div className="mt-1 flex justify-between text-xs tabular-nums text-[#805B58]">
              <span>{fmt(time)}</span>
              <span>{duration > 0 ? fmt(duration) : "--:--"}</span>
            </div>
          </div>
          <label className="flex items-center gap-1 text-xs text-[#805B58]">
            <span className="sr-only">{t("gunaText.audio.speed")}</span>
            <select
              value={rate}
              onChange={(e) => changeRate(Number(e.target.value))}
              aria-label={t("gunaText.audio.speed")}
              className="rounded-md border border-[#54202e]/25 bg-transparent px-1.5 py-1 text-xs text-[#54202e]"
            >
              {SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}
            </select>
          </label>
          {failed && <p className="basis-full text-sm text-red-800" role="alert">{t("gunaText.audio.playFailed")}</p>}
        </div>
      )}
    </div>
  );
}
