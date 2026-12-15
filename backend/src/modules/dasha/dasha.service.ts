import crypto from "node:crypto";
import prisma from "@root/prisma.js";
import { computeBirthChart } from "../gemstone/chart.engine.js";
import { buildKundali, parseKundaliInput, type KundaliResult } from "../gemstone/kundali.js";
import { ValidationError } from "../gemstone/gemstone.service.js";
import { buildDashaTimeline, currentDasha, DASHA_ENGINE_VERSION, DashaInputError, type CurrentDasha, type DashaTimeline } from "./engine.js";
import { buildInterpretation, DASHA_DISCLAIMER, type DashaInterpretation } from "./interpretation.js";

export interface ResolvedDasha {
  profileKey: string;
  birthUtc: Date;
  timeZone: string;
  moonLongitude: number;
  kundali: KundaliResult;
}

/**
 * Canonical key of a birth profile. Derived on the server from the validated birth details only: civil date, exact time,
 * coordinates (4 decimals, about 10 m) and IANA zone. Editing any of them produces a different key, so a paid unlock never
 * silently covers a different or edited profile. The user's name and the place's display name are deliberately NOT part of it.
 */
export const profileKeyOf = (dateOfBirth: string, timeOfBirth: string, latitude: number, longitude: number, timeZone: string): string =>
  crypto.createHash("sha256").update(`dasha-profile-v1|${dateOfBirth}|${timeOfBirth}|${latitude.toFixed(4)}|${longitude.toFixed(4)}|${timeZone}`).digest("hex");

/** Validates the birth details (the same rules as the Kundali) and recomputes everything server-side. Throws ValidationError. */
export const resolveDasha = (body: unknown, now: Date = new Date()): ResolvedDasha => {
  const input = parseKundaliInput(body);
  if (input.timeUnknown || !input.timeOfBirth) {
    throw new ValidationError("Vimshottari Dasha needs your exact birth time. Please add it to calculate your Dasha.");
  }
  const kundali = buildKundali(input, now);
  if (!kundali.timeKnown || !kundali.birth.resolvedInstantUtc) throw new ValidationError("Your birth time could not be resolved.");
  const birthUtc = new Date(kundali.birth.resolvedInstantUtc);
  const chart = computeBirthChart(birthUtc, input.place.latitude, input.place.longitude, { ayanamsa: input.ayanamsa });
  return {
    profileKey: profileKeyOf(input.dateOfBirth, input.timeOfBirth, input.place.latitude, input.place.longitude, input.place.timezone),
    birthUtc,
    timeZone: input.place.timezone,
    moonLongitude: chart.planets.Moon.longitude,
    kundali,
  };
};

export const hasDashaAccess = async (userId: string, profileKey: string): Promise<boolean> =>
  Boolean(await prisma.dashaEntitlement.findUnique({ where: { userId_profileKey: { userId, profileKey } }, select: { id: true } }));

export const buildTimeline = (r: ResolvedDasha): DashaTimeline => {
  try {
    return buildDashaTimeline({ moonLongitude: r.moonLongitude, birthUtc: r.birthUtc, timeZone: r.timeZone });
  } catch (e) {
    if (e instanceof DashaInputError) throw new ValidationError(e.message);
    throw e;
  }
};

export interface DashaReport {
  engineVersion: string;
  generatedAt: string;
  profileKey?: never;
  timeline: DashaTimeline;
  current: CurrentDasha;
  interpretation: DashaInterpretation;
}

export const buildReport = (r: ResolvedDasha, now: Date = new Date()): DashaReport => {
  const timeline = buildTimeline(r);
  const current = currentDasha(timeline, now);
  return { engineVersion: DASHA_ENGINE_VERSION, generatedAt: now.toISOString(), timeline, current, interpretation: buildInterpretation(r.kundali, timeline, current) };
};
