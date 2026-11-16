// Calcul du score. Formules EAP et composite reprises de NeuroMap (MIT, maxmila0219-alt).
import { clamp } from './rng.js';

/** Estimation EAP d'un niveau θ (modèle 3PL simplifié, a = 1,6, devinette c, a priori N(0,1)). */
export function eap(resp, c) {
  let s0 = 0, s1 = 0, s2 = 0;
  for (let th = -4; th <= 4.0001; th += 0.05) {
    let L = Math.exp((-th * th) / 2);
    for (const r of resp) {
      const p = c + (1 - c) / (1 + Math.exp(-1.6 * (th - r.b)));
      L *= r.x ? p : 1 - p;
    }
    s0 += L; s1 += th * L; s2 += th * th * L;
  }
  const m = s1 / s0;
  return { theta: m, se: Math.sqrt(Math.max(0, s2 / s0 - m * m)) };
}

export const levelFromTheta = (theta) => clamp(Math.round((theta + 2.45) / 0.7) + 1, 1, 8);
export const bOfLevel = (lvl) => -2.45 + 0.7 * (lvl - 1);

/* Normes adultes approximatives (littérature, pas un échantillon d'étalonnage). */
export const spanZ = (best) => (best - 6.5) / 1.25; // empan endroit ~6,5 ± 1,25
export const symbolZ = (net, seconds) => ((net * 90) / Math.max(1, seconds) - 30) / 8; // net par 90 s ~30 ± 8
export const reactionZ = (medianMs, touch, early) => (285 + (touch ? 35 : 0) - medianMs) / 45 - early * 0.08;

export const TESTS = ['matrices', 'suites', 'rotation', 'memoire', 'symboles', 'reflexes'];
export const WEIGHT = { matrices: 0.8, suites: 0.72, rotation: 0.65, memoire: 0.6, symboles: 0.55, reflexes: 0.3 };
export const RHO = 0.3; // corrélation moyenne supposée entre épreuves
export const NORM_SD = 0.2; // incertitude ajoutée car les normes sont approximatives
export const FIXED_REL = { memoire: 0.75, symboles: 0.8, reflexes: 0.7 };

export const median = (a) => {
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function Phi(z) {
  // Approximation d'Abramowitz-Stegun 26.2.17
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

/** results: { id: { z, rel? , se? } } → score global sur 100 ± 15 avec marge d'erreur à 90 %. */
export function composite(results) {
  let S = 0, sw = 0, sw2 = 0, err = 0;
  const per = {};
  for (const id of TESTS) {
    const r = results[id];
    const w = WEIGHT[id];
    const z = clamp(r.z, -3.3, 3.3);
    const rel = r.se !== undefined ? clamp(1 - r.se * r.se, 0.3, 0.95) : FIXED_REL[id];
    S += w * z; sw += w; sw2 += w * w; err += w * w * (1 - rel);
    per[id] = { index: Math.round(100 + 15 * z), rel };
  }
  const D = Math.sqrt(sw2 + RHO * (sw * sw - sw2));
  const zc = S / D;
  const se = Math.sqrt(err / (D * D) + NORM_SD * NORM_SD);
  const iq = Math.round(clamp(100 + 15 * zc, 55, 145));
  const half = Math.round(1.645 * 15 * se);
  const pct = Phi(zc) * 100;
  return { iq, lo: iq - half, hi: iq + half, half, z: zc, se, pct, per };
}

export function band(iq) {
  if (iq >= 130) return 'très au-dessus de la moyenne';
  if (iq >= 120) return 'nettement au-dessus de la moyenne';
  if (iq >= 110) return 'un peu au-dessus de la moyenne';
  if (iq >= 90) return 'dans la moyenne';
  if (iq >= 80) return 'un peu sous la moyenne';
  return 'sous la moyenne';
}
