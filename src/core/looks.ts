import type { Look } from './model';

export const PLAIN: Look = { b: 1, c: 1, s: 1, h: 0, blur: 0 };
export const LOOKS: [string, Partial<Look>][] = [
  ['Original', {}], ['Newsprint', { s: 0, c: 1.35, b: 1.05 }], ['Warm', { h: -12, s: 1.2, b: 1.04 }], ['Cold', { h: 14, s: 0.85 }], ['Faded', { c: 0.75, b: 1.12, s: 0.8 }], ['Punchy', { c: 1.25, s: 1.45 }],
  ['Golden hour', { t: 0.55, s: 1.15, v: 0.3 }], ['Overcast', { t: -0.45, s: 0.75, c: 0.95 }], ['Old film', { c: 0.9, b: 1.07, s: 0.85, t: 0.2, n: 0.45, v: 0.35 }], ['Darkroom', { s: 0, c: 1.25, n: 0.5, v: 0.6 }],
  ['Cyanotype', { duo: ['#0b2a4a', '#eaf3f2'] }], ['Riso', { duo: ['#2546c7', '#ffd9e6'], c: 1.2 }], ['Ember', { duo: ['#3a0d2e', '#ffb347'], c: 1.1 }], ['Forest', { duo: ['#0d2b1d', '#e6f0b8'] }], ['Crisp', { sh: 0.7, c: 1.08 }],
];
const tidy = (f: Partial<Look>) => JSON.stringify(Object.entries({ ...PLAIN, ...f }).filter(([, v]) => v !== undefined && v !== 0).sort(([a], [b]) => (a < b ? -1 : 1)));
export const sameLook = (a: Partial<Look>, b: Partial<Look>) => tidy(a) === tidy(b);

/** Reads the picture's own tones and stretches them, easing out a colour cast. */
export function autoLook(d: Uint8ClampedArray): Look {
  const tone: number[] = [], sum = [0, 0, 0];
  let sat = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    tone.push(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]);
    for (let k = 0; k < 3; k++) sum[k] += d[i + k];
    sat += (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255;
  }
  if (tone.length < 16) return PLAIN;
  tone.sort((a, b) => a - b);
  const at = (q: number) => tone[Math.floor(q * (tone.length - 1))] / 255, lo = at(0.02), hi = Math.max(lo + 0.15, at(0.98));
  // The filter is (x × b) × c + (1 − c) / 2; solve it so lo lands near black and hi near white.
  const m = Math.min(1.9, 0.94 / (hi - lo)), c = Math.min(1.5, Math.max(0.85, 1 - 2 * (0.03 - lo * m))), b = Math.min(1.5, Math.max(0.7, m / c));
  const t = Math.max(-0.3, Math.min(0.3, ((sum[2] - sum[0]) / (sum[0] + sum[1] + sum[2] + 1)) * 1.6)), r = (v: number) => Math.round(v * 100) / 100;
  return { ...PLAIN, b: r(b), c: r(c), s: r(sat / tone.length < 0.35 ? 1.15 : 1.05), t: r(t) || undefined, sh: 0.25 };
}
