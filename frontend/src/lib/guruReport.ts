/**
 * The consultation report is a reflection written from the conversation. No birth chart is calculated for it, so
 * anything that would read as a calculation (planet scores, dates, forecasts, gemstone, scripture source) is
 * removed here, whatever the model returned.
 */
const TOP_LEVEL = ["forecast", "planetDashboard", "karmaScore", "timeline", "gemstone"];
const DIAGNOSIS = ["planetaryInfluence", "saturnScore", "severityScore", "areaScores", "confidenceLevels", "whyThisDiagnosis"];

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const without = (obj: Json, keys: string[]): Json => Object.fromEntries(Object.entries(obj).filter(([k]) => !keys.includes(k)));

export function stripUncalculated(report: unknown): any { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!isObject(report)) return null;
  const clean = without(report, TOP_LEVEL);
  if (isObject(clean.diagnosis)) clean.diagnosis = without(clean.diagnosis, DIAGNOSIS);
  if (isObject(clean.mantra)) clean.mantra = without(clean.mantra, ["source"]);
  if (Array.isArray(clean.remedies)) clean.remedies = clean.remedies.map((r) => (isObject(r) ? without(r, ["effectiveness"]) : r));
  return clean;
}
