import { buildKundali, parseKundaliInput } from "./kundali.js";

/** The facts the AI reading may use, calculated here from the birth details so the browser's chart values are not trusted. */
export function chartFactsFromBirth(birth: unknown) {
  const k = buildKundali(parseKundaliInput(birth));
  const planets: Record<string, string> = {};
  for (const p of k.planets ?? []) planets[p.planet] = `${p.rashi.sign}, house ${p.house}`;
  const houses: Record<string, string> = {};
  const aspects: string[] = [];
  for (const h of k.houses?.d1 ?? []) {
    houses[String(h.house)] = h.sign;
    for (const a of h.aspectedBy) aspects.push(`${a.planet} in house ${a.fromHouse} aspects house ${h.house} (its ${a.aspect}th-house aspect)`);
  }
  return {
    sign: k.sun.rashi?.sign,
    moon: k.moon.rashi?.sign,
    rising: k.lagna?.rashi.sign,
    ...(Object.keys(planets).length ? { planets } : {}),
    ...(Object.keys(houses).length ? { houses, aspects } : {}),
    timeKnown: k.timeKnown,
    ayanamsaMode: k.method.ayanamsaMode,
  };
}
