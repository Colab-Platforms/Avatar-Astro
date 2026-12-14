import type { Request, Response } from "express";
import prisma from "@root/prisma.js";
import { buildTodayPanchang } from "../gemstone/panchang.today.js";
import { parseCalendar } from "../guru/guru.calendar.js";
import { requestLanguage } from "../../utils/responseLanguage.js";
import { buildDailyReading, type PublishedVerse } from "./daily.service.js";
import { cleanDone, dayKey, isCurrentDay, parseDay, parseImport, parseProfile, scoreFor } from "./state.service.js";

const HISTORY_DAYS = 60;

const profileView = (p: { reason: string; sign: string; nakshatra: string; dasha: string; memory: string; memoryOn: boolean; importedAt: Date | null; setupAt: Date | null } | null) => ({
  reason: p?.reason ?? "",
  sign: p?.sign ?? "",
  nakshatra: p?.nakshatra ?? "",
  dasha: p?.dasha ?? "",
  memoryOn: p?.memoryOn ?? false,
  memory: p?.memory ?? "",
  imported: !!p?.importedAt,
  exists: !!p?.setupAt,
});

/** GET /api/inner-voice/state?day=YYYY-MM-DD: profile answers, saved scores (last 60) and the ticks for that day. */
export async function getState(req: Request, res: Response) {
  const userId = req.user!.id;
  const day = parseDay(req.query.day) ?? parseDay(new Date().toISOString().slice(0, 10))!;
  const [profile, saved, today] = await Promise.all([
    prisma.ivProfile.findUnique({ where: { userId } }),
    prisma.ivPracticeDay.findMany({ where: { userId, savedAt: { not: null } }, orderBy: { day: "desc" }, take: HISTORY_DAYS }),
    prisma.ivPracticeDay.findUnique({ where: { userId_day: { userId, day } } }),
  ]);
  return res.json({
    success: true,
    data: {
      profile: profileView(profile),
      history: saved.map((d) => ({ date: dayKey(d.day), composite: d.composite ?? 0, behaviorPts: d.behaviorPts ?? 0, actionsCompleted: d.actionsCompleted ?? 0 })),
      done: today?.done ?? [],
    },
  });
}

/** PUT /api/inner-voice/state/profile: the Inner Voice answers (reason, Moon sign, nakshatra, dasha). */
export async function putProfile(req: Request, res: Response) {
  const userId = req.user!.id;
  const p = parseProfile(req.body);
  const row = await prisma.ivProfile.upsert({ where: { userId }, create: { userId, ...p, setupAt: new Date() }, update: { ...p, setupAt: new Date() } });
  return res.json({ success: true, data: profileView(row) });
}

/** PUT /api/inner-voice/state/practice/:day: the practices ticked so far today. */
export async function putPractice(req: Request, res: Response) {
  const userId = req.user!.id;
  const day = parseDay(req.params.day);
  if (!day || !isCurrentDay(day)) return res.status(400).json({ success: false, error: "Only today's practices can be changed." });
  const done = cleanDone(req.body?.done);
  await prisma.ivPracticeDay.upsert({ where: { userId_day: { userId, day } }, create: { userId, day, done }, update: { done } });
  return res.json({ success: true, data: { done } });
}

/** POST /api/inner-voice/state/practice/:day/save: saves today's score, worked out here from the saved ticks. */
export async function savePractice(req: Request, res: Response) {
  const userId = req.user!.id;
  const day = parseDay(req.params.day);
  if (!day || !isCurrentDay(day)) return res.status(400).json({ success: false, error: "Only today's score can be saved." });
  const done = req.body?.done !== undefined ? cleanDone(req.body.done) : (await prisma.ivPracticeDay.findUnique({ where: { userId_day: { userId, day } } }))?.done ?? [];
  const score = scoreFor(done);
  await prisma.ivPracticeDay.upsert({
    where: { userId_day: { userId, day } },
    create: { userId, day, done, ...score, savedAt: new Date() },
    update: { done, ...score, savedAt: new Date() },
  });
  return res.json({ success: true, data: { date: dayKey(day), ...score } });
}

/**
 * POST /api/inner-voice/state/import: copies what an older version of the app kept in this browser, once per account.
 * A day already on the server is never overwritten.
 */
export async function importState(req: Request, res: Response) {
  const userId = req.user!.id;
  const existing = await prisma.ivProfile.findUnique({ where: { userId }, select: { importedAt: true } });
  if (existing?.importedAt) return res.json({ success: true, data: { imported: 0, already: true } });
  const { profile, days } = parseImport(req.body);
  let imported = 0;
  await prisma.$transaction(async (tx) => {
    for (const d of days) {
      const have = await tx.ivPracticeDay.findUnique({ where: { userId_day: { userId, day: d.day } }, select: { id: true } });
      if (have) continue;
      await tx.ivPracticeDay.create({ data: { userId, day: d.day, done: d.done, ...(d.score ? { ...d.score, savedAt: d.day } : {}) } });
      imported++;
    }
    await tx.ivProfile.upsert({
      where: { userId },
      create: { userId, ...(profile ? { ...profile, setupAt: new Date() } : {}), importedAt: new Date() },
      update: { ...(profile ? { ...profile, setupAt: new Date() } : {}), importedAt: new Date() },
    });
  });
  return res.json({ success: true, data: { imported, already: false } });
}

/** PUT /api/inner-voice/state/memory { on }: switches Guru memory on or off. Switching it off also clears it. */
export async function putMemory(req: Request, res: Response) {
  const userId = req.user!.id;
  const on = req.body?.on === true;
  const data = on ? { memoryOn: true } : { memoryOn: false, memory: "", memoryUpTo: new Date() };
  const row = await prisma.ivProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return res.json({ success: true, data: profileView(row) });
}

/** DELETE /api/inner-voice/state/memory: forgets everything remembered so far; earlier chats are not read again. */
export async function clearMemory(req: Request, res: Response) {
  const userId = req.user!.id;
  const data = { memory: "", memoryUpTo: new Date() };
  const row = await prisma.ivProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return res.json({ success: true, data: profileView(row) });
}

/** GET /api/inner-voice/daily: today's reading, made once per user, day and language, then read from the database. */
export async function getDaily(req: Request, res: Response) {
  const userId = req.user!.id;
  const language = requestLanguage(req) ?? "en";
  let calendar = null;
  try {
    calendar = parseCalendar(buildTodayPanchang(new Date()));
  } catch {
    calendar = null;
  }
  const key = calendar?.date ?? new Date().toISOString().slice(0, 10);
  const day = parseDay(key)!;
  const cached = await prisma.ivDailyReading.findUnique({ where: { userId_day_language: { userId, day, language } } });
  if (cached) return res.json({ success: true, data: cached.payload });

  const rows = await prisma.kbEntry
    .findMany({ where: { type: "PASSAGE", status: "PUBLISHED" }, select: { key: true, citation: true, originalText: true, transliteration: true, meanings: true } })
    .catch(() => []);
  const published: PublishedVerse[] = rows.map((r) => ({ ...r, meanings: (r.meanings ?? {}) as Record<string, string> }));
  const reading = buildDailyReading(key, language, calendar, published);
  // Two requests at once may both build it; the unique key keeps one row and both return the same content.
  // A reading without its calendar (calculation failed) is not kept, so a later visit can still get the full one.
  if (calendar) await prisma.ivDailyReading
    .create({ data: { userId, day, language, payload: reading as any } })
    .catch(() => {});
  return res.json({ success: true, data: reading });
}
