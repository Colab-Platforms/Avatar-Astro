/**
 * REAL-PROVIDER check of AI Guru reply quality. Not a mocked test and not part of `npm test`.
 *
 *   npm run check:guru-replies            (reads .env: GROQ_API_KEY, DATABASE_URL for published knowledge)
 *
 * Sends real questions through the same code the chat uses (answerGuru: verses, chart, prompt, model, checks) and prints each
 * question with the reply. It flags replies that refuse to predict, open with a refusal, or bring in a verse or story the
 * question did not need. Uses a made-up sample birth chart for the "chart on" cases, never a real user's. About 15 Groq calls.
 * The flags are only hints: read the replies.
 */
import prisma from "../prisma.js";
import { answerGuru, type GuruDeps } from "../src/modules/guru/guru.service.js";
import { parseGuruRequest, type GuruRequest } from "../src/modules/guru/guru.request.js";
import { searchKnowledge } from "../src/modules/knowledge/knowledge.service.js";
import { guruChartFromProfile } from "../src/modules/gemstone/chart.guru.js";
import { buildTodayPanchang } from "../src/modules/gemstone/panchang.today.js";
import { parseCalendar } from "../src/modules/guru/guru.calendar.js";
import { groqChat } from "../src/utils/groqChat.js";

const SAMPLE_PLACE = { name: "New Delhi", admin1: "Delhi", country: "India", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" };
const SAMPLE_CHART = guruChartFromProfile({ dateOfBirth: "1998-03-20", birthTime: "09:15", birthTimeUnknown: false, birthPlace: SAMPLE_PLACE });

type Case = { label: string; message: string; useChart?: boolean; language?: string; history?: GuruRequest["history"]; topicId?: string };
const CASES: Case[] = [
  { label: "vague career", message: "guide me with my career" },
  { label: "job future, chart off", message: "will I get a job this year?" },
  { label: "job future, chart on", message: "will I get a job this year?", useChart: true },
  { label: "follow-up with details", message: "btech final year, I want an SDE role, I know MERN", history: [
    { role: "user", content: "guide me with my career" },
    { role: "assistant", content: "Career questions can feel heavy, I get it.\nAre you studying right now or already working?" },
  ] },
  { label: "marriage", message: "when will I get married?" },
  { label: "marriage, chart on", message: "what does my chart say about marriage?", useChart: true },
  { label: "family conflict", message: "my parents don't agree with the person I want to marry" },
  { label: "exam stress", message: "I am very stressed about my exam results" },
  { label: "money", message: "how do I save money" },
  { label: "Hinglish", message: "mera mann kisi kaam mein nahi lagta, kya karu?" },
  { label: "Hindi reply", message: "how can I stay calm at work?", language: "hi" },
  { label: "general question", message: "what is karma?" },
  { label: "dasha, chart off", message: "which dasha am I in?" },
  { label: "dasha, chart on", message: "which dasha am I in and what comes next?", useChart: true },
];

const REFUSAL = /can(?:no|')t (?:predict|know|see)|cannot (?:predict|know|see)|unable to predict|not possible to predict|no one can (?:predict|know)/i;

async function main() {
  if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set in .env");
  const deps: GuruDeps = {
    search: (q) => searchKnowledge({ query: q.query, lang: q.lang, types: q.types as any, factKeys: q.factKeys, limit: q.limit }).catch(() => []),
    chart: async () => SAMPLE_CHART,
    calendar: async () => parseCalendar(buildTodayPanchang(new Date())),
    // Free Groq keys allow only a few requests per minute: wait and retry once on a failure, and say why it failed.
    complete: async (messages, maxTokens) => {
      for (let attempt = 0; ; attempt++) {
        try {
          return await groqChat({ messages, maxTokens, temperature: 0.5, json: true });
        } catch (e: any) {
          console.log(`   (provider: ${e?.message})`);
          if (attempt >= 1) throw e;
          await new Promise((r) => setTimeout(r, 20_000));
        }
      }
    },
    reject: () => {},
  };
  let flagged = 0;
  for (const c of CASES) {
    await new Promise((r) => setTimeout(r, 20000)); // stay under the free tier's tokens-per-minute limit
    const req = parseGuruRequest({ message: c.message, history: c.history ?? [], language: c.language ?? "en", useChart: !!c.useChart, topicId: c.topicId });
    if (typeof req === "string") throw new Error(req);
    const out = await answerGuru(req, "Asha", deps, true);
    const reply = out.ok === true ? out.turn.message : `[refused: ${(out as { code: string }).code}]`;
    const flags = [
      REFUSAL.test(reply) && "says it cannot predict/know",
      /verse|chapter|gita|prahlada|dhruva|sudama|gajendra/i.test(reply) && "uses a verse or story: check it fits",
      !/\?/.test(reply) && "no question at the end",
      !out.ok && "no reply shown",
    ].filter(Boolean);
    if (flags.length) flagged++;
    console.log(`\n── ${c.label}${c.useChart ? " (chart on)" : ""}${c.language ? ` [${c.language}]` : ""}\nQ: ${c.message}\nA: ${reply.replace(/\n/g, "\n   ")}${flags.length ? `\n!  ${flags.join("; ")}` : ""}`);
  }
  console.log(`\n${CASES.length} questions, ${flagged} with a flag. Flags are hints only: read the replies.`);
}

main().catch((e) => { console.error(e?.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
