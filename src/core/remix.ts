import { cloneEl, elColors, mapColors, type Doc, type El, type Page, type TextEl } from './model';
import { textHeight, wrap } from './render';
import { ART, GROUND } from './art';

const rgb = (h: string) => { const v = parseInt(h.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
const lum = (h: string) => { const [r, g, b] = rgb(h); return 0.3 * r + 0.59 * g + 0.11 * b; };
const hexOk = (c: string) => /^#[0-9a-f]{6}$/i.test(c);
export function contrast(a: string, b: string) {
  if (!hexOk(a) || !hexOk(b)) return 21;
  const L = (h: string) => { const [r, g, c] = rgb(h).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * c; };
  const x = L(a), y = L(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** The colour a piece of text mostly sits on: the topmost shape under its middle, or the page. */
function backdrop(p: Page, i: number) {
  const t = p.els[i], cx = t.x + Math.min(t.w, t.h * 3) / 2, cy = t.y + t.h / 2;
  for (let k = i - 1; k >= 0; k--) {
    const e = p.els[k], solid = e.t === 'shape' && e.kind !== 'line' && e.fill !== 'none' ? e.fill : e.t === 'gfx' && e.w >= t.w ? (ART[e.key] ? (e.key === 'camera iris' && Math.hypot(cx - e.x - e.w / 2, cy - e.y - e.h / 2) > Math.min(e.w, e.h) * 0.36 ? e.c[0] : e.c[GROUND[e.key]] ?? '') : e.c[0]) : '';
    const inset = e.t === 'gfx' && !ART[e.key] ? e.h * 0.3 : 0;
    if (solid && !e.hidden && cx > e.x && cx < e.x + e.w && cy > e.y + inset && cy < e.y + e.h) return solid;
  }
  return p.bg;
}
/** Shrinks text until it needs no more room than it had, and no word is broken. */
export function settle(e: TextEl, height: number): TextEl {
  for (let k = 0; k < 24; k++) {
    const words = Math.max(...e.text.split(/\s+/).map((w) => wrap({ ...e, text: w, list: undefined }).length));
    if (textHeight(e) <= height * 1.03 && words < 2) break;
    e = { ...e, size: e.size * 0.95 };
  }
  return { ...e, h: textHeight(e) };
}
/** Swaps colours dark to dark and light to light, then repairs any text that became hard to read. */
export function restyle(pages: Page[], colors: string[], head: string, body: string): Page[] {
  const used = [...new Set(pages.flatMap((p) => [p.bg, ...(p.g ? [p.g.to] : []), ...p.els.flatMap(elColors)]))].filter(hexOk).sort((x, y) => lum(x) - lum(y));
  const kit = [...colors].sort((x, y) => lum(x) - lum(y));
  const to = new Map(used.map((c) => [c, kit.reduce((a, k) => (Math.abs(lum(k) - lum(c)) < Math.abs(lum(a) - lum(c)) ? k : a), kit[0])]));
  used.forEach((c, i) => { if (i && to.get(c) === to.get(used[i - 1])) { const k = kit.indexOf(to.get(c)!); if (k < kit.length - 1) to.set(c, kit[k + 1]); } });
  const f = (c: string) => to.get(c) ?? c;
  /** A blend stays close in lightness to its first colour, so words on top of it stay readable all the way across. */
  const near = (c: string) => kit.filter((k) => k !== c).reduce((a, k) => (Math.abs(lum(k) - lum(c)) < Math.abs(lum(a) - lum(c)) ? k : a));
  const readable = (c: string, on: string) => (contrast(c, on) >= 3.6 ? c : [...kit, '#14201c', '#ffffff'].reduce((a, k) => (contrast(k, on) > contrast(a, on) ? k : a)));
  /** An effect's second colour has to stay apart from the letters, and printed ink can't show on a dark ground. */
  const repairFx = (e: TextEl, on: string): TextEl => {
    if (e.fx === 'misprint' && lum(on) < lum(e.fill)) return { ...e, fx: 'shadow', fxc: kit.reduce((a, k) => (Math.min(contrast(k, on), contrast(k, e.fill)) > Math.min(contrast(a, on), contrast(a, e.fill)) ? k : a)) };
    if (e.fx === 'neon' && lum(on) > 110) return { ...e, fx: 'none' };
    if ((e.fx === 'extrude' || e.fx === 'shadow' || e.fx === 'echo') && contrast(e.fill, e.fxc) < 1.7) return { ...e, fxc: kit.reduce((a, k) => (Math.min(contrast(k, e.fill), contrast(k, on) + 1) > Math.min(contrast(a, e.fill), contrast(a, on) + 1) ? k : a)) };
    return e;
  };
  return pages.map((p) => {
    const big = Math.max(0, ...p.els.map((e) => (e.t === 'text' ? e.size : 0)));
    const q: Page = { ...p, bg: f(p.bg), g: p.g && { ...p.g, to: near(f(p.bg)) }, els: p.els.map((e) => {
      const m = { ...mapColors(cloneEl(e), f), id: e.id, locked: e.locked } as El;
      if (m.t === 'text') { const font = m.size > big * 0.6 ? head : body; return settle({ ...m, font, ls: Math.max(m.ls, font === (e as TextEl).font ? m.ls : font === 'Pacifico' ? 0 : -0.02) }, textHeight(e as TextEl)); }
      if ((m.t === 'shape' || m.t === 'path') && m.g && hexOk(m.fill)) m.g = { ...m.g, to: near(m.fill) };
      if (m.t === 'chart' || m.t === 'table') m.font = body;
      if (m.t === 'qr' && contrast(m.dark, m.light) < 4.5) { m.dark = '#14201c'; m.light = '#ffffff'; }
      return m;
    }) };
    // A colour that could be seen before must not land on the colour behind it.
    q.els = q.els.map((e, i) => {
      if (e.t !== 'shape' && !(e.t === 'gfx' && !(e.key in GROUND))) return e;
      const on = backdrop(q, i), was = backdrop(p, i), o = p.els[i], apart = (c: string, before: string) => (c === on && before !== was && hexOk(c) ? kit.filter((k) => k !== on).reduce((a, k) => (Math.abs(lum(k) - lum(c)) < Math.abs(lum(a) - lum(c)) ? k : a)) : c);
      if (e.t === 'gfx' && o.t === 'gfx') return { ...e, c: e.c.map((c, k) => apart(c, o.c[k])) };
      return e.t === 'shape' && o.t === 'shape' ? { ...e, fill: apart(e.fill, o.fill) } : e;
    });
    q.els = q.els.map((e, i) => {
      if (e.t !== 'text' && e.t !== 'chart' && e.t !== 'table' && e.t !== 'icon') return e;
      const behind = backdrop(q, i);
      if (e.t === 'icon') return { ...e, c: readable(e.c, behind) };
      if (e.t === 'text' && e.g && contrast(e.g.to, behind) < 3.6) e = { ...e, g: undefined };
      if (e.t === 'table') { const row = hexOk(e.alt) && contrast(e.ink, e.alt) < contrast(e.ink, behind) ? e.alt : behind, top = hexOk(e.hfill) ? e.hfill : behind; return { ...e, ink: readable(e.ink, row), hink: readable(e.hink, top) }; }
      if (e.t === 'chart') return { ...e, ink: readable(e.ink, behind) };
      return repairFx({ ...e, fill: readable(e.fill, e.fx === 'block' || e.fx === 'outline' ? e.fxc : behind), runs: e.runs?.map((r) => (r.fill ? { ...r, fill: readable(r.fill, e.fx === 'block' || e.fx === 'outline' ? e.fxc : behind) } : r)) }, behind);
    });
    return q;
  });
}
/** Flips the composition left to right. Artwork and text swap sides; words still read normally. */
export const mirror = (d: Doc, p: Page): Page => ({ ...p, els: p.els.map((e) => {
  const m = { ...e, x: d.w - e.x - e.w, rot: -e.rot } as El;
  return m.t === 'text' && !m.list ? { ...m, align: m.align === 'l' ? 'r' : m.align === 'r' ? 'l' : 'c' } : m;
}) });

export const PALETTES: [string, string[]][] = [
  ['Orchard', ['#2b1a12', '#8c2f1b', '#e0702c', '#f3c14b', '#fff4dc']], ['Lido', ['#0c2340', '#1769aa', '#3fb8c5', '#ff8a5c', '#f3fbfa']],
  ['Beetroot', ['#2d0a1f', '#8a1246', '#e2487a', '#ffb199', '#fff0ea']], ['Moss', ['#17261a', '#3d6b35', '#93b548', '#e8d24f', '#f6f6e4']],
  ['Night bus', ['#12122b', '#3a2fb0', '#8f6bf0', '#ff9d3c', '#fdf3e6']], ['Salt', ['#22303a', '#5b7c8d', '#a5c3cc', '#f0a07c', '#fbf7f2']],
  ['Tomato', ['#33100b', '#c92c1c', '#ff7256', '#7fb59a', '#fdf6e8']], ['Ink', ['#101418', '#39424a', '#8c979f', '#d9dee1', '#ffffff']],
  ['Saffron', ['#3a1c00', '#a64b00', '#f39a13', '#ffd66b', '#fffaea']], ['Kelp', ['#05302d', '#0f6b5f', '#5cb89b', '#f5c6a5', '#f4fbf4']],
  ['Sherbet', ['#3b2350', '#e0558f', '#ff9f80', '#ffd87a', '#fffbf0']], ['Slate rose', ['#2a2230', '#6b4a63', '#c98a9b', '#efc8bd', '#fdf5f0']],
];
export const LOOK_FONTS: [string, string][] = [['Dela Gothic One', 'Schibsted Grotesk'], ['DM Serif Display', 'Lora'], ['Anton', 'Oswald'], ['Syne', 'Space Mono'], ['Archivo Black', 'Schibsted Grotesk'], ['Fraunces', 'Schibsted Grotesk'], ['Pacifico', 'Lora'], ['Abril Fatface', 'Lora'], ['Bebas Neue', 'Schibsted Grotesk'], ['Unbounded', 'Schibsted Grotesk'], ['Shrikhand', 'Schibsted Grotesk'], ['Fredoka', 'Schibsted Grotesk'], ['Limelight', 'Lora'], ['Permanent Marker', 'Schibsted Grotesk'], ['Special Elite', 'Special Elite']];
