/**
 * Sidereal birth-chart engine (Vedic: sidereal zodiac, Lahiri / Chitrapaksha ayanamsa).
 *
 * EXACT CONVENTION (every number below is reproducible from the code):
 *  - Planet positions: `astronomy-engine`, geocentric, apparent (aberration included), referred to the TRUE equinox and ecliptic of
 *    date (nutation included). Checked against NASA JPL Horizons to about 0.003 degree (see gochar/__tests__/reference.test.ts).
 *  - Ayanamsa: the standard Lahiri (Chitrapaksha) ayanamsa as defined by the Indian Calendar Reform Committee (1956) and the Indian
 *    Astronomical Ephemeris (1985): 23 deg 15' 00.658" on 21 March 1956, 0h Terrestrial Time (JD 2435553.5). That value is a TRUE
 *    ayanamsa: it includes the nutation in longitude of that instant and is measured against the true equinox of date.
 *      MEAN ayanamsa at t0   = 23 deg 15' 00.658" - dPsi(t0)
 *      MEAN ayanamsa at t    = MEAN(t0) + the longitude of the mean equinox of t, measured on the mean ecliptic of t0 from the
 *                              mean equinox of t0 (IAU 2006 / P03 precession, Fukushima-Williams angles)
 *      TRUE ayanamsa at t    = MEAN(t) + dPsi(t)       (IAU 2000B nutation in longitude, `Astronomy.e_tilt`)
 *    This is the same definition the Swiss Ephemeris documents for SE_SIDM_LAHIRI (ICRC/IAE 1985).
 *  - Swiss Ephemeris evidence (see backend/docs/vedic-conversion-notes.md, section 0):
 *      (a) RECORDED reference: Swiss output for 11 charts stored in docs/research/astrology-engine/benchmarks and checked by
 *          gochar/__tests__/lahiri.reference.test.ts. Those numbers were recorded earlier and are taken on trust.
 *      (b) LIVE independent comparison (2026-12-10): Swiss Ephemeris 2.10.03 (swisseph-wasm 0.1.0, Moshier mode, SE_SIDM_LAHIRI,
 *          SEFLG_SIDEREAL, geocentric apparent, mean node, whole-sign Ascendant) run in a throwaway sandbox OUTSIDE this
 *          application, over 400 instants 1900-2100 at 10 locations. Engine minus Swiss: ayanamsa true 0.4" max, mean a constant
 *          -0.17"; mean Rahu/Ketu 0.16"; Ascendant 3.6"; Sun 5.6", Moon 69" (both almost entirely the Delta-T difference after
 *          2020: with Delta-T matched, Sun 1.8", Moon 3.8"); other planets up to 18" (astronomy-engine vs Moshier). Swiss
 *          Ephemeris is NOT a dependency of this application.
 *  - Sidereal longitude of a body or point referred to the TRUE equinox of date (planets, Ascendant) = tropical longitude - TRUE
 *    ayanamsa. This is the same as (mean-equinox longitude - MEAN ayanamsa): nutation cancels, as it must, because the sidereal
 *    zodiac is fixed to the stars and does not wobble. (Subtracting the MEAN ayanamsa from a TRUE-equinox longitude, as this
 *    engine did before, left an extra nutation term of up to 17.7 arcseconds in every sidereal longitude.)
 *  - Rahu/Ketu: mean lunar node (Meeus ch. 47, referred to the MEAN equinox of date), so they use the MEAN ayanamsa. Ketu is
 *    opposite Rahu. The true (osculating) node is available only when a caller asks for it (`node: "true"`, referred to the true
 *    equinox of date, so it uses the TRUE ayanamsa); the default and everything the app shows is the mean node.
 *  - Ascendant: from local apparent sidereal time, true obliquity and the geographic latitude/longitude, true equinox of date, then
 *    shifted by the TRUE ayanamsa.
 *  - Houses: whole sign (house 1 = the sign of the Ascendant).
 *
 * Limitations: latitudes beyond +-66 degrees are rejected (the Ascendant is unreliable near the polar circles); planets are
 * geocentric, not topocentric (Moon parallax of up to ~1 degree can very rarely matter on a sign boundary).
 */
import * as Astronomy from "astronomy-engine";
import { SIGNS, type Planet, type Sign } from "./gemstone.catalogue.js";

/** Epoch of the Lahiri definition: 21 March 1956, 0h TDT, as a Julian Day (TT). */
export const LAHIRI_T0_JD_TT = 2435553.5;
/** The defined (TRUE, nutation-inclusive) Lahiri ayanamsa at t0: 23 deg 15' 00.658" (IAE 1985). */
export const LAHIRI_TRUE_AT_T0_DEG = 23 + 15 / 60 + 0.658 / 3600;
export const MAX_LATITUDE = 66;

/**
 * API compatibility for the `ayanamsa` parameter ("icrc" | "sweph"), which other parts of MyBhagya accept and echo.
 *
 * THERE IS ONE LAHIRI CALCULATION. Both names resolve to the corrected convention documented above (the IAE 1985 value
 * 23 deg 15' 00.658" at t0, IAU 2006 precession, true/mean split), which was verified against Swiss Ephemeris SE_SIDM_LAHIRI:
 * mean 23.857045 deg at J2000 against Swiss 23.857092 deg (a constant 0.17"), true within 0.4". The older "icrc" anchor
 * 23.85306 deg at J2000 (14.3" lower) is NOT used by this engine any more. Accepting "sweph" therefore changes nothing; it is
 * not a second convention, and results must not be presented as if it were.
 */
export type AyanamsaMode = "icrc" | "sweph";
export const AYANAMSA_MODES: readonly AyanamsaMode[] = ["icrc", "sweph"];

export interface PlanetPosition {
  planet: Planet;
  longitude: number; // sidereal degrees [0, 360)
  sign: Sign;
  signIndex: number;
  degreeInSign: number;
}

export interface AscendantPosition {
  longitude: number;
  sign: Sign;
  signIndex: number;
  degreeInSign: number;
}

export interface BirthChart {
  /** The birth instant the chart was computed for (used for retrograde and dasha). */
  instant?: Date;
  ayanamsa: number;
  ascendant: AscendantPosition;
  planets: Record<Planet, PlanetPosition>;
}

const norm = (d: number): number => ((d % 360) + 360) % 360;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Julian centuries (TT) since J2000.0. */
const centuries = (time: Astronomy.AstroTime): number => time.tt / 36525;

const ARCSEC = Math.PI / 648000;
const poly = (c: number[], T: number): number => c.reduce((sum, k, i) => sum + k * Math.pow(T, i), 0);
type Vec = [number, number, number];
type Mat = [Vec, Vec, Vec];
const R1 = (a: number): Mat => [[1, 0, 0], [0, Math.cos(a), Math.sin(a)], [0, -Math.sin(a), Math.cos(a)]];
const R3 = (a: number): Mat => [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const mul = (a: Mat, b: Mat): Mat => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j])) as Mat;
const apply = (m: Mat, v: Vec): Vec => [m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2], m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2], m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]];
const transpose = (m: Mat): Mat => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];

/** IAU 2006 (P03) Fukushima-Williams precession angles (radians) and mean obliquity of date, T = Julian centuries TT from J2000. */
const fwAngles = (T: number) => ({
  gamma: poly([-0.052928, 10.556378, 0.4932044, -0.00031238, -0.000002788, 0.000000026], T) * ARCSEC,
  phi: poly([84381.412819, -46.811016, 0.0511268, 0.00053289, -0.00000044, -0.0000000176], T) * ARCSEC,
  psi: poly([-0.041775, 5038.481484, 1.5584175, -0.00018522, -0.000026452, -0.0000000148], T) * ARCSEC,
  eps: poly([84381.406, -46.836769, -0.0001831, 0.0020034, -0.000000576, -0.0000000434], T) * ARCSEC,
});
/** Rotation from the J2000 frame to the mean equator and equinox of date. */
const precessionMatrix = (T: number): Mat => {
  const f = fwAngles(T);
  return mul(R1(-f.eps), mul(R3(-f.psi), mul(R1(f.phi), R3(f.gamma))));
};

const T_T0 = (LAHIRI_T0_JD_TT - 2451545.0) / 36525;
const M_T0 = precessionMatrix(T_T0);
const EPS_T0 = fwAngles(T_T0).eps;

/** Nutation in longitude (IAU 2000B), degrees. */
export const nutationInLongitude = (date: Date): number => Astronomy.e_tilt(Astronomy.MakeTime(date)).dpsi / 3600;

/** Mean Lahiri ayanamsa at t0 = the defined TRUE value minus the nutation in longitude at t0. */
const LAHIRI_MEAN_AT_T0_DEG =
  LAHIRI_TRUE_AT_T0_DEG - nutationInLongitude(new Date((LAHIRI_T0_JD_TT - 2440587.5) * 86_400_000));

/**
 * MEAN Lahiri ayanamsa (degrees), no nutation. Use it for quantities referred to the MEAN equinox (the mean lunar node).
 * See the file header for the exact definition.
 */
export const lahiriAyanamsa = (date: Date, _mode?: AyanamsaMode): number => {
  const T = centuries(Astronomy.MakeTime(date));
  const equinoxOfDate = apply(transpose(precessionMatrix(T)), [1, 0, 0]); // mean equinox of date, in J2000 coordinates
  const q = apply(M_T0, equinoxOfDate); //                                   ... in the equator frame of t0
  const y = q[1] * Math.cos(EPS_T0) + q[2] * Math.sin(EPS_T0); //            ... in the ecliptic frame of t0
  return LAHIRI_MEAN_AT_T0_DEG - deg(Math.atan2(y, q[0]));
};

/**
 * TRUE Lahiri ayanamsa (mean + nutation in longitude). Subtract THIS from longitudes referred to the true equinox of date.
 */
export const lahiriAyanamsaTrue = (date: Date, _mode?: AyanamsaMode): number => lahiriAyanamsa(date) + nutationInLongitude(date);

/** Both values at once (one precession evaluation). */
const ayanamsaPair = (date: Date): { mean: number; true: number } => {
  const mean = lahiriAyanamsa(date);
  return { mean, true: mean + nutationInLongitude(date) };
};

/**
 * Other ayanamsas, as a fixed offset from Lahiri. Values follow the Swiss Ephemeris definitions at J1900 (Raman 21.014722°,
 * Krishnamurti 22.363889°), which precess at the same rate as Lahiri, so the offset stays constant.
 */
export type Ayanamsa = "lahiri" | "raman" | "kp";
const J1900 = new Date(Date.UTC(1899, 11, 31, 12));
const AYANAMSA_J1900: Record<Exclude<Ayanamsa, "lahiri">, number> = { raman: 21.014722, kp: 22.363889 };

/** Ayanamsa (degrees) for an instant in the chosen system; Lahiri is the default and what the app shows. */
export const ayanamsaFor = (date: Date, system: Ayanamsa = "lahiri"): number =>
  system === "lahiri" ? lahiriAyanamsa(date) : lahiriAyanamsa(date) + (AYANAMSA_J1900[system] - lahiriAyanamsa(J1900));

const toPosition = (
  longitude: number,
): { longitude: number; sign: Sign; signIndex: number; degreeInSign: number } => {
  const lon = norm(longitude);
  const signIndex = Math.floor(lon / 30);
  return {
    longitude: lon,
    sign: SIGNS[signIndex],
    signIndex,
    degreeInSign: lon - signIndex * 30,
  };
};

const BODIES: Partial<Record<Planet, Astronomy.Body>> = {
  Sun: Astronomy.Body.Sun,
  Moon: Astronomy.Body.Moon,
  Mars: Astronomy.Body.Mars,
  Mercury: Astronomy.Body.Mercury,
  Jupiter: Astronomy.Body.Jupiter,
  Venus: Astronomy.Body.Venus,
  Saturn: Astronomy.Body.Saturn,
};

/**
 * Tropical ecliptic longitude of date (true equinox of date). Verified
 * against the 2024 March equinox: the Sun reads 359.9997° at 03:06 UTC.
 */
const tropicalLongitudeOfDate = (body: Astronomy.Body, date: Date): number => {
  const time = Astronomy.MakeTime(date);
  return norm(Astronomy.Ecliptic(Astronomy.GeoVector(body, time, true)).elon);
};

/** Sidereal (Lahiri) geocentric longitude of the Sun, degrees [0, 360). */
export const siderealSunLongitude = (date: Date, _ayanamsa?: AyanamsaMode): number =>
  norm(tropicalLongitudeOfDate(Astronomy.Body.Sun, date) - lahiriAyanamsaTrue(date));

/** Mean ascending node of the Moon (tropical, of date) — Meeus ch. 47. */
const meanNodeTropical = (date: Date): number => {
  const T = centuries(Astronomy.MakeTime(date));
  return norm(
    125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + (T * T * T) / 467441,
  );
};

/**
 * True (osculating) ascending node of the Moon (tropical, of date): where the plane of the Moon's motion at this
 * instant crosses the ecliptic. It swings up to about 1.75 degrees around the mean node.
 */
const trueNodeTropical = (date: Date): number => {
  const time = Astronomy.MakeTime(date);
  const s = Astronomy.RotateState(Astronomy.Rotation_EQJ_ECT(time), Astronomy.GeoMoonState(time));
  // Orbit normal h = position x velocity; the ascending node points along (-h.y, h.x, 0).
  const hx = s.y * s.vz - s.z * s.vy;
  const hy = s.z * s.vx - s.x * s.vz;
  return norm(deg(Math.atan2(hx, -hy)));
};

export interface PlanetOptions {
  /** Rahu/Ketu from the mean node (the default, and what the app shows) or the true node. */
  node?: "mean" | "true";
  /** Accepted for API compatibility only: both values use the same corrected Lahiri calculation (see AyanamsaMode). */
  ayanamsa?: AyanamsaMode;
  /** Ayanamsa system; Lahiri by default. */
  system?: Ayanamsa;
  /**
   * Moon seen from the birthplace (topocentric) instead of the Earth's centre (geocentric, the default). Parallax moves the
   * Moon by up to about 1°, which can change the nakshatra near a boundary.
   */
  moonFrom?: { latitude: number; longitude: number };
}

/** Tropical longitude of the Moon as seen from a place on the Earth's surface. */
const topocentricMoonTropical = (date: Date, latitude: number, longitude: number): number => {
  const time = Astronomy.MakeTime(date);
  const eq = Astronomy.Equator(Astronomy.Body.Moon, time, new Astronomy.Observer(latitude, longitude, 0), false, true); // false: J2000 frame, which Ecliptic() expects
  return norm(Astronomy.Ecliptic(eq.vec).elon);
};

/** Tropical Ascendant (degrees) for an instant and geographic location. */
export const tropicalAscendant = (
  date: Date,
  latitude: number,
  longitude: number,
): number => {
  const time = Astronomy.MakeTime(date);
  const gstHours = Astronomy.SiderealTime(time); // apparent sidereal time
  const ramc = rad(norm(gstHours * 15 + longitude));
  const eps = rad(Astronomy.e_tilt(time).tobl); // true obliquity of date
  const phi = rad(latitude);
  const asc = Math.atan2(
    Math.cos(ramc),
    -(Math.sin(ramc) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps)),
  );
  return norm(deg(asc));
};

export const assertValidLocation = (latitude: number, longitude: number) => {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error("Invalid geographic coordinates.");
  }
  if (Math.abs(latitude) > MAX_LATITUDE) {
    throw new Error(
      "Birthplaces beyond 66° latitude are not supported: the Ascendant is unreliable there.",
    );
  }
};

/**
 * Sidereal (Lahiri) longitude of ONE graha, degrees [0, 360). Identical arithmetic to `computePlanets` (which the tests tie it to),
 * but cheap enough to sample thousands of times for ingress and station searches.
 */
export const siderealPlanetLongitude = (planet: Planet, date: Date): number => {
  if (planet === "Rahu") return norm(meanNodeTropical(date) - lahiriAyanamsa(date));
  if (planet === "Ketu") return norm(meanNodeTropical(date) - lahiriAyanamsa(date) + 180);
  const body = BODIES[planet];
  if (!body) throw new Error(`No body for ${planet}`);
  return norm(tropicalLongitudeOfDate(body, date) - lahiriAyanamsaTrue(date));
};

/** How far the chosen system sits from Lahiri (0 for Lahiri). */
const systemOffset = (date: Date, system: Ayanamsa): number =>
  system === "lahiri" ? 0 : ayanamsaFor(date, system) - lahiriAyanamsa(date);

/** Sidereal positions of the nine grahas (no houses). */
export const computePlanets = (date: Date, { node = "mean", system = "lahiri", moonFrom }: PlanetOptions = {}): Record<Planet, PlanetPosition> => {
  const ayan = ayanamsaPair(date);
  const offset = systemOffset(date, system);
  const out = {} as Record<Planet, PlanetPosition>;
  for (const [name, body] of Object.entries(BODIES) as [
    Planet,
    Astronomy.Body,
  ][]) {
    out[name] = {
      planet: name,
      ...toPosition(
        (name === "Moon" && moonFrom
          ? topocentricMoonTropical(date, moonFrom.latitude, moonFrom.longitude)
          : tropicalLongitudeOfDate(body, date)) - ayan.true - offset, // true-equinox longitude: true ayanamsa
      ),
    };
  }
  // Mean node: mean-equinox longitude, MEAN ayanamsa. True node: true-equinox longitude, TRUE ayanamsa (nutation cancels either way).
  const rahu = (node === "true" ? trueNodeTropical(date) - ayan.true : meanNodeTropical(date) - ayan.mean) - offset;
  out.Rahu = { planet: "Rahu", ...toPosition(rahu) };
  out.Ketu = { planet: "Ketu", ...toPosition(rahu + 180) };
  return out;
};

export const computeBirthChart = (
  date: Date,
  latitude: number,
  longitude: number,
  { node = "mean", system = "lahiri", topocentricMoon }: PlanetOptions & { topocentricMoon?: boolean } = {},
): BirthChart => {
  assertValidLocation(latitude, longitude);
  const ayan = ayanamsaPair(date);
  const offset = systemOffset(date, system);
  return {
    instant: date,
    ayanamsa: ayan.mean + offset, // the MEAN value (quoted as ayanamsaDegrees); the TRUE value is used for the planets and the Ascendant
    ascendant: toPosition(tropicalAscendant(date, latitude, longitude) - ayan.true - offset),
    planets: computePlanets(date, { node, system, ...(topocentricMoon ? { moonFrom: { latitude, longitude } } : {}) }),
  };
};

/** Whole-sign house number (1–12) of a sign relative to the Ascendant sign. */
export const wholeSignHouse = (
  ascSignIndex: number,
  signIndex: number,
): number => ((signIndex - ascSignIndex + 12) % 12) + 1;
