import { API_BASE_URL } from "@/lib/api";
import { authedFetch } from "@/lib/authedFetch";
import type { ScoreEntry } from "@/lib/karmaScore";

/**
 * Inner Voice data lives on the server (GET/PUT /inner-voice/state...): the profile answers, the practices ticked today,
 * saved scores, and the switch for AI Guru memory. Scores are worked out on the server from the ticked practices.
 * Older versions kept this in the browser; `importLocalInnerVoice` copies it up once and then removes it.
 */
export interface IvProfile {
  reason: string;
  sign: string;
  nakshatra: string;
  dasha: string;
  memoryOn: boolean;
  memory: string;
  imported: boolean;
  /** True once the user has saved the Inner Voice set-up (or older saved data was copied up). */
  exists: boolean;
}

export interface IvState {
  profile: IvProfile;
  history: ScoreEntry[];
  done: string[];
}

export interface DailyReading {
  day: string;
  calendar: { vara: string; paksha: "Shukla" | "Krishna"; tithi: string; tithiNumber: number; nakshatra: string; masa: string; sunrise: string | null; sunset: string | null } | null;
  verse: { key: string; reference: string; devanagari: string; transliteration: string; meaning: string; origin: "knowledge-base" | "built-in"; citation: string | null };
  focus: "begin" | "build" | "complete" | "reflect" | "release" | "rest";
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await authedFetch(`${API_BASE_URL}/inner-voice${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) throw new Error(body?.error || `Request failed (${res.status})`);
  return body.data as T;
}

const json = (method: string, data: unknown): RequestInit => ({ method, body: JSON.stringify(data) });

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** The saved state, with anything missing or malformed replaced by an empty value. */
export async function fetchInnerVoiceState(day: string): Promise<IvState> {
  const raw = await call<Partial<IvState> | null>(`/state?day=${encodeURIComponent(day)}`);
  const p = (raw?.profile ?? {}) as Partial<IvProfile>;
  return {
    profile: {
      reason: str(p.reason), sign: str(p.sign), nakshatra: str(p.nakshatra), dasha: str(p.dasha),
      memoryOn: p.memoryOn === true, memory: str(p.memory), imported: p.imported === true, exists: p.exists === true,
    },
    history: Array.isArray(raw?.history) ? raw!.history.filter((e) => e && typeof e.date === "string" && typeof e.composite === "number") : [],
    done: Array.isArray(raw?.done) ? raw!.done.filter((d): d is string => typeof d === "string") : [],
  };
}
export const saveInnerVoiceProfile = (p: Pick<IvProfile, "reason" | "sign" | "nakshatra" | "dasha">) => call<IvProfile>("/state/profile", json("PUT", p));
export const savePracticeTicks = (day: string, done: string[]) => call<{ done: string[] }>(`/state/practice/${day}`, json("PUT", { done }));
export const saveDayScore = (day: string, done: string[]) => call<ScoreEntry>(`/state/practice/${day}/save`, json("POST", { done }));
export const setGuruMemory = (on: boolean) => call<IvProfile>("/state/memory", json("PUT", { on }));
export const clearGuruMemory = () => call<IvProfile>("/state/memory", { method: "DELETE" });
export async function fetchDailyReading(): Promise<DailyReading> {
  const r = await call<DailyReading | null>("/daily");
  if (!r || typeof r.verse?.devanagari !== "string" || typeof r.verse.meaning !== "string" || typeof r.focus !== "string") throw new Error("Unreadable daily reading");
  return r;
}

const read = (key: string): unknown => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/** The keys older versions used: the profile, the saved score list, and one list of ticks per day. */
function localKeys(): string[] {
  const keys: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k === "iv_profile" || k === "iv_karma_v2" || /^iv_done_\d{4}-\d{2}-\d{2}$/.test(k))) keys.push(k);
    }
  } catch {
    /* storage unavailable */
  }
  return keys;
}

/**
 * Copies Inner Voice data an older version saved in this browser to the server, once per account, then removes it from the
 * browser. Does nothing when there is none. A failure leaves the browser data in place to try again next visit.
 */
export async function importLocalInnerVoice(): Promise<boolean> {
  const keys = localKeys();
  if (!keys.length) return false;
  const days: Record<string, unknown> = {};
  for (const k of keys) if (k.startsWith("iv_done_")) days[k.slice("iv_done_".length)] = read(k);
  try {
    await call("/state/import", json("POST", { profile: read("iv_profile"), history: read("iv_karma_v2") ?? [], days }));
  } catch {
    return false;
  }
  for (const k of keys) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* storage unavailable */
    }
  }
  return true;
}
