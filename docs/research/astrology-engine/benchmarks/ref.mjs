/**
 * First-party Swiss Ephemeris Lahiri ayanamsa at reference epochs.
 * Requires `swisseph-wasm` installed in the CURRENT working directory (a SANDBOX dir — do NOT add to
 * the product). Run from that sandbox dir:  node <repo>/docs/research/astrology-engine/benchmarks/ref.mjs
 */
import SwissEph from 'swisseph-wasm';
const swe = new SwissEph();
await swe.initSwissEph();
const NONUT = 64; // SEFLG_NONUT
const toDMS = (d) => { const s = d < 0 ? '-' : ''; d = Math.abs(d); const D = Math.floor(d), m = (d - D) * 60, M = Math.floor(m), S = (m - M) * 60; return `${s}${D}d ${M}' ${S.toFixed(1)}"`; };
console.log('swe version:', swe.version());
swe.set_sid_mode(swe.SE_SIDM_LAHIRI, 0, 0);
const epochs = [['1900-01-01', 1900, 1, 1, 0], ['1950-01-01', 1950, 1, 1, 0], ['2000-01-01 12:00', 2000, 1, 1, 12], ['2025-01-01', 2025, 1, 1, 0]];
console.log('\n=== Swiss-Eph Lahiri ayanamsa (first-party, SE_SIDM_LAHIRI) ===');
for (const [lbl, y, m, d, h] of epochs) {
  const jd = swe.julday(y, m, d, h);
  const trueA = swe.get_ayanamsa_ut(jd);
  let meanA = null; try { meanA = swe.get_ayanamsa_ex_ut(jd, NONUT); } catch (e) {}
  console.log(`  ${lbl.padEnd(16)} ${trueA.toFixed(6)}deg (${toDMS(trueA)})${meanA != null && meanA !== trueA ? '  mean=' + meanA.toFixed(6) : ''}`);
}
