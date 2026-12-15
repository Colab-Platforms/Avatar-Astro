import { parseResponseLanguage, type ResponseLanguage } from "../../utils/responseLanguage.js";
import { GURU_TOPICS } from "./guru.prompt.js";

export const MAX_GURU_INPUT_CHARS = 1000;
/** Only the most recent turns are sent, so a long chat never exceeds the provider's limits. */
export const MAX_HISTORY_MESSAGES = 14;
const MAX_HISTORY_CHARS = 2000;

export interface GuruBasis {
  sources: string[];
  verses: string[];
  story?: string;
  calendar?: string;
  chartFacts: string[];
  /** Knowledge base entries handed to the model, sent back with a rating. */
  keys?: string[];
}

export interface GuruTurn {
  type: "greeting" | "gathering";
  message: string;
  progress?: number;
  readyForDiagnosis?: boolean;
  basis?: GuruBasis;
}

export interface GuruRequest {
  message: string;
  history: { role: "user" | "assistant"; content: string }[];
  language: ResponseLanguage;
  useChart: boolean;
  topicId: string | null;
  /** Expertise areas of the chosen profile: only an emphasis for the reply. */
  focus: string[];
  /** The user's own result from another feature, when they arrive from "Need more guidance?". */
  handoff: { featureName: string; context: string } | null;
  conversationId: string | null;
}

const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Checks what the browser sent. Returns an error message, or the request. Nothing here is trusted as an instruction. */
export function parseGuruRequest(body: unknown): GuruRequest | string {
  const b = (body ?? {}) as Record<string, unknown>;
  const message = str(b.message, MAX_GURU_INPUT_CHARS);
  if (!message) return "message is required";
  const history = (Array.isArray(b.history) ? b.history : [])
    .filter((h: any) => (h?.role === "user" || h?.role === "assistant") && typeof h?.content === "string" && h.content.trim())
    .slice(-MAX_HISTORY_MESSAGES)
    .map((h: any) => ({ role: h.role as "user" | "assistant", content: h.content.slice(0, MAX_HISTORY_CHARS) }));
  const topic = str(b.topicId, 40);
  const focus = (Array.isArray(b.focus) ? b.focus : [])
    .filter((f): f is string => typeof f === "string" && /^[\p{L}\p{M} &'-]{2,40}$/u.test(f.trim()))
    .map((f) => f.trim())
    .slice(0, 5);
  const h = b.handoff as Record<string, unknown> | undefined;
  const featureName = str(h?.featureName, 60);
  const context = str(h?.context, 1500);
  const conversationId = str(b.conversationId, 40);
  return {
    message,
    history,
    language: parseResponseLanguage(b.language) ?? "en",
    useChart: b.useChart === true,
    topicId: Object.prototype.hasOwnProperty.call(GURU_TOPICS, topic) ? topic : null,
    focus,
    handoff: featureName && context ? { featureName, context } : null,
    conversationId: /^[A-Za-z0-9_-]+$/.test(conversationId) ? conversationId : null,
  };
}

/** Turns a model reply into a GuruTurn, or null when it cannot be shown (never raw JSON). */
export function parseGuruReply(raw: string): GuruTurn | null {
  const text = (raw ?? "").trim();
  if (!text) return null;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      const obj = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
      const message = typeof obj.message === "string" ? obj.message.trim() : "";
      if (message) {
        const progress =
          typeof obj.progress === "number" && isFinite(obj.progress) ? Math.min(100, Math.max(0, Math.round(obj.progress))) : undefined;
        return {
          type: obj.type === "greeting" ? "greeting" : "gathering",
          message: message.slice(0, 2000),
          progress,
          readyForDiagnosis: obj.readyForDiagnosis === true,
        };
      }
    } catch {
      /* fall through */
    }
    return null;
  }
  return { type: "gathering", message: text.slice(0, 2000) };
}
