import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/store/authStore";
import { clearGuruMemory, fetchInnerVoiceState, setGuruMemory } from "@/lib/innerVoiceState";
import { localDateKey } from "@/lib/karmaScore";

/**
 * Memory across AI Guru chats: a switch, what is remembered, and a button to forget it. When on, a new chat starts with a
 * few short notes of what the user told the Guru before (made on the server from their own messages).
 */
export default function GuruMemoryControl() {
  const { t } = useTranslation();
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  const [on, setOn] = useState<boolean | null>(null);
  const [memory, setMemory] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    fetchInnerVoiceState(localDateKey())
      .then((s) => {
        if (!live) return;
        setOn(s.profile.memoryOn);
        setMemory(s.profile.memory);
      })
      .catch(() => live && setError(true));
    return () => {
      live = false;
    };
  }, [signedIn]);

  if (!signedIn) return null;
  // Shown while loading (disabled) and when loading failed (off, with the error), so the switch never silently disappears.
  const loading = on === null && !error;
  const isOn = on === true;

  const run = async (action: () => Promise<{ memoryOn: boolean; memory: string }>) => {
    setBusy(true);
    setError(false);
    try {
      const p = await action();
      setOn(p.memoryOn);
      setMemory(p.memory);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-t border-primary/15 px-4 py-3 text-[12px] text-foreground" data-testid="guru-memory">
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span className="font-medium">{t("guru.memory.label")}</span>
        <input
          type="checkbox"
          role="switch"
          aria-checked={isOn}
          checked={isOn}
          disabled={busy || loading}
          onChange={(e) => run(() => setGuruMemory(e.target.checked))}
          className="h-4 w-4 accent-[#B4532A]"
        />
      </label>
      <p className="mt-1 text-[11px] text-muted-foreground">{isOn ? t("guru.memory.onHelp") : t("guru.memory.offHelp")}</p>
      {isOn && (
        <div className="mt-2 flex flex-wrap gap-3">
          <button type="button" className="text-[11px] underline" onClick={() => {
              setOpen((v) => !v);
              // Notes are written when a new chat starts, so read them again each time they are opened.
              if (!open) run(async () => (await fetchInnerVoiceState(localDateKey())).profile);
            }} aria-expanded={open}>
            {open ? t("guru.memory.hide") : t("guru.memory.show")}
          </button>
          {memory && (
            <button type="button" className="text-[11px] underline" disabled={busy} onClick={() => run(clearGuruMemory)}>
              {t("guru.memory.forget")}
            </button>
          )}
        </div>
      )}
      {isOn && open && (
        <p className="mt-2 whitespace-pre-line rounded-lg bg-primary/5 p-2 text-[11px] leading-relaxed">{memory || t("guru.memory.empty")}</p>
      )}
      {error && <p role="alert" className="mt-1 text-[11px] text-[#9a3412]">{t("guru.memory.error")}</p>}
    </div>
  );
}
