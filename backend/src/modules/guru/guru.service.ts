import type { GuruChart } from "../gemstone/chart.guru.js";
import { languageDirective, languageInfo, tokenBudget } from "../../utils/responseLanguage.js";
import { GURU_SYSTEM, GURU_TOPICS, personaInstruction } from "./guru.prompt.js";
import { allowedReferences, buildGrounding, findUnverifiedReferences, groundingPrompt, MAX_VERSES, wantsCalendar, type Grounding, type VerifiedVerse } from "./guru.scripture.js";
import { chartFactsFor, chartPrompt, type ChartRule } from "./guru.chart.js";
import { detectInputLanguage, isInLanguage } from "./guru.language.js";
import { parseGuruReply, type GuruRequest, type GuruTurn } from "./guru.request.js";
import type { TodayCalendar } from "./guru.calendar.js";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

/** A published knowledge base entry, as searchKnowledge returns it. */
export interface KbHit { key: string; type: string; factKey?: string | null; title: string; citation: string | null; meaning: string; note: string | null }

/** Everything the reply needs from outside: injected, so the logic is tested without a database or a provider. */
export interface GuruDeps {
  search: (q: { query: string; lang: string; types: string[]; factKeys?: string[]; limit: number }) => Promise<KbHit[]>;
  /** The user's chart, calculated from their saved birth details. Only called when they switched it on. */
  chart: () => Promise<GuruChart | null>;
  calendar: () => Promise<TodayCalendar | null>;
  /** One model call. Throws when the provider fails. */
  complete: (messages: ChatMessage[], maxTokens: number) => Promise<string>;
  /** Counts a refused reply (a reason code only, never the text). */
  reject: (reason: string) => void;
}

export type GuruOutcome = { ok: true; turn: GuruTurn } | { ok: false; code: "WRONG_LANGUAGE" | "UNREADABLE" | "UNVERIFIED" | "UNAVAILABLE" };

/** Prefers published knowledge base verses and stories over the built-in lists; unchanged when nothing is published or search fails. */
export async function withKnowledge(question: string, lang: string, base: Grounding, search: GuruDeps["search"]): Promise<Grounding> {
  let hits: KbHit[];
  try {
    hits = await search({ query: question, lang, types: ["PASSAGE", "STORY"], limit: 5 });
  } catch {
    return base;
  }
  const verses: VerifiedVerse[] = [];
  for (const h of hits) {
    // Only Gita verses: the reply checker recognises their "chapter.verse" references.
    const m = h.type === "PASSAGE" ? /bhagavad gita, (chapter (\d+), verse (\d+))/i.exec(h.citation ?? "") : null;
    if (m && verses.length < MAX_VERSES) verses.push({ id: h.key, reference: m[1], key: `${m[2]}.${m[3]}`, meaning: h.meaning, context: h.note ?? "", themes: [] });
  }
  const story = hits.find((h) => h.type === "STORY");
  return {
    ...base,
    verses: verses.length ? verses : base.verses,
    story: story ? { id: story.key, title: story.title, summary: story.meaning, lesson: story.note ?? "", cues: [] } : base.story,
  };
}

async function chartBlock(req: GuruRequest, deps: GuruDeps): Promise<string> {
  if (!req.useChart) return "";
  const chart = await deps.chart().catch(() => null);
  const facts = chartFactsFor(chart, req.message);
  const factKeys = facts.map((f) => f.factKey).filter((k): k is string => !!k);
  let rules: ChartRule[] = [];
  if (factKeys.length) {
    const hits = await deps.search({ query: req.message, lang: req.language, types: ["ASTRO_RULE"], factKeys, limit: 5 }).catch(() => []);
    rules = hits.filter((h) => h.factKey && h.meaning).map((h) => ({ factKey: h.factKey as string, meaning: h.meaning }));
  }
  return chartPrompt(chart, facts, rules);
}

/** A question about what will happen, a decision, or their chart: these are the ones a birth chart can add to. */
const ASKS_FUTURE = /\b(will i|will my|when will|when do i|when should|should i|future|predict|prediction|fate|destiny|luck|lucky|chart|kundli|kundali|horoscope|dasha|planet|graha|this year|next year|kab|hoga|hogi|milegi|milega|shaadi|shadi|vivah|naukri|kya karu|kya karun|decision|decide|choose)\b|भविष्य|कुंडली|शादी|नौकरी|कब होगा|कब होगी/i;
/** An earlier reply already invited them to use their chart: the invitation is made once per conversation. */
const ALREADY_INVITED = /birth chart|birth details|janam kundli|जन्म कुंडली|जन्म विवरण/i;

/**
 * With the chart switch off, a future or decision question must end with one line inviting them to use their chart: switch it on
 * when birth details are saved, otherwise add them in Profile. Asked once per conversation; never asks for birth data in chat.
 */
export function chartNudge(req: GuruRequest, hasBirthDetails: boolean): string {
  if (req.useChart) return "";
  if (req.history.some((h) => h.role === "assistant" && ALREADY_INVITED.test(h.content))) return "";
  const how = hasBirthDetails
    ? `switch on "Use my birth chart" (just above the message box) so you can look at their chart and dasha periods for this. Their birth details are already saved`
    : `add their birth details in Dashboard, Profile & Settings so you can look at their chart and dasha periods for this`;
  if (!ASKS_FUTURE.test(req.message)) {
    return `You have no chart facts. If they ask about their future, a decision or their chart, give practical guidance and invite them once to ${how}. Never ask for birth date, time or place in the chat.`;
  }
  return `You have no chart facts for this question about their future or a decision. Give practical guidance, then one short line (required in this reply) inviting them to ${how}. Then your one question. Never ask for birth date, time or place in the chat.`;
}

/** The instructions that change per message: profile emphasis, name, verified material, chart, topic and handoff. */
export function extraSystem(req: GuruRequest, firstName: string | null, grounding: Grounding, chart: string): string {
  const topic = req.topicId ? GURU_TOPICS[req.topicId] : null;
  const name = firstName?.trim().split(/\s+/)[0]?.slice(0, 40);
  return [
    personaInstruction(req.focus),
    name ? `The person's first name is ${name}.` : "",
    groundingPrompt(grounding),
    chart,
    topic ? `Topic chosen by the user: ${topic.title}. ${topic.hint}` : "",
    req.handoff ? `The user is asking about their own "${req.handoff.featureName}" result. Use these facts about it and do not invent others: ${req.handoff.context}` : "",
  ].filter(Boolean).join("\n\n");
}

/** The messages sent to the model, in order. */
export function buildMessages(req: GuruRequest, extra: string, retryNote = ""): ChatMessage[] {
  const detected = detectInputLanguage(req.message);
  const detectedName = detected === "hinglish" ? "Hinglish (Hindi in Roman letters)" : languageInfo(detected).english;
  const replyName = languageInfo(req.language).english;
  const hint = `The user's latest message appears to be written in ${detectedName}. Understand it in whatever language it is written, but write your reply only in ${replyName}.`;
  return [
    { role: "system", content: GURU_SYSTEM },
    { role: "system", content: hint },
    ...(retryNote ? [{ role: "system" as const, content: retryNote }] : []),
    ...(extra ? [{ role: "system" as const, content: extra }] : []),
    ...req.history,
    { role: "system", content: `${languageDirective(req.language)} This overrides any earlier language instruction.` },
    { role: "user", content: req.message },
  ];
}

/**
 * Writes one AI Guru reply. Verses, stories, calendar and chart facts are gathered here and handed to the model; the reply is
 * shown only if it is readable, cites no verse it was not given, and is in the chosen language (asked once more if not).
 */
export async function answerGuru(req: GuruRequest, firstName: string | null, deps: GuruDeps, hasBirthDetails = false): Promise<GuruOutcome> {
  const asksCalendar = wantsCalendar(req.message);
  const calendar = asksCalendar ? await deps.calendar().catch(() => null) : null;
  const [grounding, chart] = await Promise.all([
    withKnowledge(req.message, req.language, buildGrounding(req.message, calendar, asksCalendar), deps.search),
    chartBlock(req, deps),
  ]);
  const extra = [extraSystem(req, firstName, grounding, chart), chartNudge(req, hasBirthDetails)].filter(Boolean).join("\n\n");
  const allowed = allowedReferences(grounding);
  // gpt-oss spends part of the budget thinking before it writes; 900 cut off long chart replies.
  const maxTokens = tokenBudget(1500, req.language, 8000);

  const once = async (retryNote: string): Promise<GuruOutcome> => {
    let raw: string;
    try {
      raw = await deps.complete(buildMessages(req, extra, retryNote), maxTokens);
    } catch {
      return { ok: false, code: "UNAVAILABLE" };
    }
    const turn = parseGuruReply(raw);
    if (!turn) {
      deps.reject("unreadable-reply");
      return { ok: false, code: "UNREADABLE" };
    }
    // A reply that cites a chapter or verse we did not hand over is not shown: it could be wrong.
    if (findUnverifiedReferences(turn.message, allowed).length > 0) {
      deps.reject("unverified-reference");
      return { ok: false, code: "UNVERIFIED" };
    }
    return { ok: true, turn };
  };

  const first = await once("");
  if (!first.ok || isInLanguage(first.turn.message, req.language)) return first;
  // The model answered in another language. It is asked once more, firmly; if it still does not comply the reply is not shown.
  const info = languageInfo(req.language);
  const second = await once(`Your previous reply was not written in ${info.english}. Write the whole reply again, entirely in ${info.english} (${info.native}), in its own script.`);
  if (!second.ok || isInLanguage(second.turn.message, req.language)) return second;
  deps.reject("wrong-language");
  return { ok: false, code: "WRONG_LANGUAGE" };
}
