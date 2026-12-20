import { retext } from './model';
import type { Doc, El, Grad, ImgEl, Look, Node, Page, Run, ShapeKind, TextEl } from './model';
import { GFX } from './graphics';
import { ART, artSvg } from './art';
import { chartSvg, qrSvg, tableSvg, type Kit } from './data';

export interface Ctx { asset: (id: string) => string | undefined; pfx: string; anim?: boolean; clip?: (id: string) => string | undefined }
const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? Math.round(x * 100) / 100 : 0; };
// Project files can come from other people, so every string is escaped before it reaches markup.
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let mctx: CanvasRenderingContext2D | null = null;
const cv = () => (mctx ??= document.createElement('canvas').getContext('2d')!);
const fontStr = (e: TextEl, px: number) => `${e.ital ? 'italic ' : ''}${e.bold ? 700 : 400} ${px}px "${e.font}", sans-serif`;
// Letter by letter, so positions still match the original text ("ß" would grow).
const shown = (e: TextEl) => (e.upper ? e.text.replace(/./gsu, (c) => { const u = c.toUpperCase(); return u.length === c.length ? u : c; }) : e.text);
const kit: Kit = { esc, n, width: (font, size, s, bold) => { const c = cv(); c.font = `${bold ? 700 : 400} 100px "${font}", sans-serif`; return (c.measureText(s).width * size) / 100; } };

export function measure(e: TextEl, s: string) {
  const c = cv(); c.font = fontStr(e, 100);
  return (c.measureText(s).width * e.size) / 100 + [...s].length * e.ls * e.size;
}
/** Splits characters a–b into stretches that share one style. */
function pieces(e: TextEl, a: number, b: number) {
  const cuts = [...new Set([a, b, ...(e.runs ?? []).flatMap((r) => [r.a, r.b]).filter((i) => i > a && i < b)])].sort((x, y) => x - y);
  return cuts.slice(0, -1).map((s, i) => ({ a: s, b: cuts[i + 1], st: Object.assign({}, ...(e.runs ?? []).filter((r) => r.a <= s && r.b >= cuts[i + 1])) as Partial<Run> }));
}
function span(e: TextEl, txt: string, a: number, b: number) {
  if (!e.runs?.length) return measure(e, txt.slice(a, b));
  return pieces(e, a, b).reduce((w, p) => w + measure({ ...e, bold: p.st.bold ?? e.bold, ital: p.st.ital ?? e.ital, ls: p.st.ls ?? e.ls }, txt.slice(p.a, p.b)), 0);
}
export const indent = (e: TextEl) => (e.list && !e.curve ? e.size * 1.3 : 0);
interface Line { a: number; b: number; para: number; first: boolean }
/** Breaks text into lines, as character positions in the shown text. */
export function lines(e: TextEl, txt = shown(e)): Line[] {
  const out: Line[] = [], room = e.w - indent(e) + 0.5;
  const trim = (a: number, b: number) => { while (b > a && txt[b - 1] === ' ') b--; return b; };
  let from = 0;
  txt.split('\n').forEach((s, para) => {
    const end = from + s.length; let a = from, at = from, first = true;
    const push = (b: number) => { out.push({ a, b: trim(a, b), para, first }); first = false; a = b; };
    while (at < end) {
      const sp = txt.indexOf(' ', at), next = sp < 0 || sp >= end ? end : sp + 1;
      if (at > a && span(e, txt, a, trim(a, next)) > room) push(at);
      while (trim(a, next) - a > 1 && span(e, txt, a, trim(a, next)) > room) { let k = next - 1; while (k > a + 1 && span(e, txt, a, k) > room) k--; push(k); }
      at = next;
    }
    push(end); from = end + 1;
  });
  return out;
}
export const wrap = (e: TextEl) => { const t = shown(e); return lines(e, t).map((l) => t.slice(l.a, l.b)); };
const arc = (e: TextEl) => {
  const th = (Math.abs(e.curve) / 100) * Math.PI * 1.8, R = (measure(e, shown(e).replace(/\n/g, ' ')) * 1.03) / th;
  return { th, R, sag: R * (1 - Math.cos(th / 2)) };
};
export const textHeight = (e: TextEl) => Math.max(e.size * 0.5, e.curve ? e.size * 1.25 + arc(e).sag : (() => { const l = lines(e); return l.length * e.size * e.lh + l[l.length - 1].para * (e.ps ?? 0) * e.size; })());

/** Words never shrink past this share of their designed size: beyond it they'd stop being readable. */
export const FIT_FLOOR = 0.5;
const splits = (e: TextEl) => lines(e).some((l) => /\S/.test(e.text[l.b] ?? ' ') && /\S/.test(e.text[l.b - 1] ?? ' '));
/** Puts new words in a placeholder, at the largest size up to the designed one that stays inside the designed room. */
export function refill(e: TextEl, text: string): TextEl {
  const t = retext(e, text);
  if (!e.slot || !e.fit || e.curve) return t;
  // Resized by hand since: that becomes the designed size.
  const fit = e.fit.now === e.size && e.fit.w === e.w ? e.fit : { size: e.size, h: textHeight(e), w: e.w, now: e.size };
  let size = fit.size;
  for (let k = 1; k >= FIT_FLOOR - 0.001; k -= 0.02) { size = fit.size * k; const x = { ...t, size }; if (textHeight(x) <= fit.h + 0.5 && !splits(x)) break; }
  return { ...t, size, fit: { ...fit, now: size } };
}

function textSvg(e: TextEl, c: Ctx) {
  const anchor = { l: 'start', c: 'middle', r: 'end' }[e.align] ?? 'start';
  const ax = e.align === 'c' ? e.w / 2 : e.align === 'r' ? e.w : 0;
  const attrs = `font-family="'${esc(e.font.replace(/['\\]/g, ''))}', sans-serif" font-size="${n(e.size)}" font-weight="${e.bold ? 700 : 400}"${e.ital ? ' font-style="italic"' : ''} letter-spacing="${n(e.ls * e.size)}"`;
  let body = '', under = '';
  let plain = '';
  const layer = (fill: string, d = 0, x = '', b = plain || body) => `<g fill="${esc(fill)}" transform="translate(${n(d)} ${n(d)})" ${x}>${b}</g>`;
  const s = e.size;
  if (e.curve) {
    const { th, R, sag } = arc(e), up = e.curve > 0, half = R * Math.sin(th / 2), top = s * 0.95, id = `${c.pfx}c${esc(e.id)}`;
    const y = up ? top + sag : top;
    body = `<path id="${id}" fill="none" stroke="none" d="M${n(e.w / 2 - half)} ${n(y)}A${n(R)} ${n(R)} 0 ${th > Math.PI ? 1 : 0} ${up ? 1 : 0} ${n(e.w / 2 + half)} ${n(y)}"/><text text-anchor="middle"><textPath href="#${id}" startOffset="50%">${esc(shown(e).replace(/\n/g, ' '))}</textPath></text>`;
  } else {
    const k = cv(); k.font = fontStr(e, 100);
    const q = k.measureText('x'), asc = q.fontBoundingBoxAscent / 100, desc = q.fontBoundingBoxDescent / 100;
    const L = s * e.lh, off = (L - (asc + desc) * s) / 2 + asc * s, txt = shown(e), ls = lines(e, txt), pad0 = indent(e), al = e.list ? 'start' : anchor, x0 = e.list ? pad0 : ax;
    const top = (l: Line, i: number) => i * L + l.para * (e.ps ?? 0) * s;
    if (e.fx === 'block') under = ls.map((l, i) => {
      if (l.b <= l.a) return '';
      const w = span(e, txt, l.a, l.b), pad = s * 0.2, x = al === 'middle' ? x0 - w / 2 : al === 'end' ? x0 - w : x0;
      return `<rect x="${n(x - pad)}" y="${n(top(l, i) + (L - s * 1.12) / 2)}" width="${n(w + pad * 2)}" height="${n(s * 1.12)}" fill="${esc(e.fxc)}"/>`;
    }).join('');
    const line = (l: Line, color: boolean) => (!e.runs?.length ? esc(txt.slice(l.a, l.b)) : pieces(e, l.a, l.b).map(({ a, b, st }) => `<tspan${st.bold !== undefined ? ` font-weight="${st.bold ? 700 : 400}"` : ''}${st.ital !== undefined ? ` font-style="${st.ital ? 'italic' : 'normal'}"` : ''}${st.ls !== undefined ? ` letter-spacing="${n(st.ls * s)}"` : ''}${color && st.fill ? ` fill="${esc(st.fill)}"` : ''}>${esc(txt.slice(a, b))}</tspan>`).join(''));
    let item = 0;
    const marks = e.list ? ls.map((l, i) => (l.first && l.b > l.a ? `<text x="0" y="${n(top(l, i) + off)}">${e.list === 'num' ? `${++item}.` : '•'}</text>` : '')).join('') : '';
    const make = (color: boolean) => marks + `<text text-anchor="${al}" xml:space="preserve">${ls.map((l, i) => `<tspan x="${n(x0)}" y="${n(top(l, i) + off)}">${line(l, color) || ' '}</tspan>`).join('')}</text>`;
    body = make(true); plain = make(false);
  }
  if (e.fx === 'shadow') under = layer(e.fxc, s * 0.06);
  if (e.fx === 'echo') under = layer(e.fxc, s * 0.14, 'opacity=".35"') + layer(e.fxc, s * 0.07, 'opacity=".7"');
  if (e.fx === 'outline') under = `<g fill="none" stroke="${esc(e.fxc)}" stroke-width="${n(s * 0.14)}" stroke-linejoin="round">${plain || body}</g>`;
  if (e.fx === 'extrude') under = Array.from({ length: 12 }, (_, i) => layer(e.fxc, (s * 0.1 * (12 - i)) / 12)).join('');
  if (e.fx === 'misprint') return `<g ${attrs}>${layer(e.fxc, s * 0.035)}${layer(e.fill, 0, 'style="mix-blend-mode:multiply"', body)}</g>`;
  if (e.fx === 'hollow') return `<g ${attrs}><g fill="none" stroke="${esc(e.fill)}" stroke-width="${n(s * 0.022)}" stroke-linejoin="round">${plain || body}</g></g>`;
  if (e.fx === 'neon') { const id = `${c.pfx}n${esc(e.id)}`; return `<g ${attrs}><defs><filter id="${id}" x="-.3" y="-.5" width="1.6" height="2"><feGaussianBlur stdDeviation="${n(s * 0.09)}"/></filter></defs><g filter="url(#${id})" stroke="${esc(e.fxc)}" stroke-width="${n(s * 0.05)}">${layer(e.fxc)}${layer(e.fxc)}</g><g fill="none" stroke="${esc(e.fxc)}" stroke-width="${n(s * 0.03)}">${plain || body}</g>${layer(e.fill, 0, '', body)}</g>`; }
  if (e.fx === 'slice') { const id = `${c.pfx}x${esc(e.id)}`, H = textHeight(e), p = s * 0.1; return `<g ${attrs}><clipPath id="${id}">${Array.from({ length: Math.min(400, Math.ceil(H / p) + 4) }, (_, i) => `<rect x="${n(-e.w)}" y="${n((i - 2) * p)}" width="${n(e.w * 3)}" height="${n(p * 0.72)}"/>`).join('')}</clipPath><g clip-path="url(#${id})">${layer(e.fill, 0, '', body)}</g></g>`; }
  return `<g ${attrs}>${under}${layer(e.fill, 0, '', body)}</g>`;
}

const poly = (pts: number[][]) => 'M' + pts.map((q) => q.map(n).join(' ')).join('L') + 'Z';
const spokes = (k: number, w: number, h: number, inner: number) => poly(Array.from({ length: k * 2 }, (_, i) => {
  const a = (i * Math.PI) / k - Math.PI / 2, r = i % 2 ? inner : 1;
  return [w / 2 + (Math.cos(a) * r * w) / 2, h / 2 + (Math.sin(a) * r * h) / 2];
}));
export function shapePath(kind: ShapeKind, w: number, h: number, r = 0): string {
  const X = (v: number) => n(v * w), Y = (v: number) => n(v * h);
  switch (kind) {
    case 'ellipse': return `M0 ${Y(.5)}A${X(.5)} ${Y(.5)} 0 1 1 ${n(w)} ${Y(.5)}A${X(.5)} ${Y(.5)} 0 1 1 0 ${Y(.5)}Z`;
    case 'triangle': return poly([[w / 2, 0], [w, h], [0, h]]);
    case 'diamond': return poly([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]);
    case 'hexagon': return poly([[w * .25, 0], [w * .75, 0], [w, h / 2], [w * .75, h], [w * .25, h], [0, h / 2]]);
    case 'star': return spokes(5, w, h, 0.42);
    case 'burst': return spokes(14, w, h, 0.8);
    case 'arch': { const t = n(Math.min(h, w / 2)); return `M0 ${n(h)}L0 ${t}A${X(.5)} ${t} 0 0 1 ${n(w)} ${t}L${n(w)} ${n(h)}Z`; }
    case 'heart': return `M${X(.5)} ${n(h)}C${X(.1)} ${Y(.7)} 0 ${Y(.5)} 0 ${Y(.3)}C0 ${Y(-.05)} ${X(.4)} ${Y(-.1)} ${X(.5)} ${Y(.2)}C${X(.6)} ${Y(-.1)} ${n(w)} ${Y(-.05)} ${n(w)} ${Y(.3)}C${n(w)} ${Y(.5)} ${X(.9)} ${Y(.7)} ${X(.5)} ${n(h)}Z`;
    case 'arrow': return poly([[0, h * .3], [w * .6, h * .3], [w * .6, 0], [w, h / 2], [w * .6, h], [w * .6, h * .7], [0, h * .7]]);
    case 'bubble': return `M0 0L${n(w)} 0L${n(w)} ${Y(.78)}L${X(.42)} ${Y(.78)}L${X(.2)} ${n(h)}L${X(.2)} ${Y(.78)}L0 ${Y(.78)}Z`;
    default: {
      const q = Math.max(0, Math.min(n(r), w / 2, h / 2));
      return q ? `M${q} 0H${n(w - q)}A${q} ${q} 0 0 1 ${n(w)} ${q}V${n(h - q)}A${q} ${q} 0 0 1 ${n(w - q)} ${n(h)}H${q}A${q} ${q} 0 0 1 0 ${n(h - q)}V${q}A${q} ${q} 0 0 1 ${q} 0Z` : `M0 0H${n(w)}V${n(h)}H0Z`;
    }
  }
}
export function penPath(pts: Node[], closed: boolean, w: number, h: number) {
  if (!pts.length) return '';
  const P = (x: number, y: number) => `${n(x * w)} ${n(y * h)}`;
  let d = `M${P(pts[0].x, pts[0].y)}`;
  const seg = (a: Node, b: Node) => (d += `C${P(a.x + a.ox, a.y + a.oy)} ${P(b.x + b.ix, b.y + b.iy)} ${P(b.x, b.y)}`);
  for (let i = 1; i < pts.length; i++) seg(pts[i - 1], pts[i]);
  if (closed && pts.length > 1) { seg(pts[pts.length - 1], pts[0]); d += 'Z'; }
  return d;
}
const paint = (e: { fill: string; stroke: string; sw: number }) => `fill="${esc(e.fill)}"${e.sw ? ` stroke="${esc(e.stroke)}" stroke-width="${n(e.sw)}" stroke-linejoin="round" stroke-linecap="round"` : ''}`;

const gradSvg = (g: Grad, from: string, id: string, w: number, h: number, x = 0, y = 0) => {
  const stops = `<stop stop-color="${esc(from)}"/><stop offset="1" stop-color="${esc(g.to)}"/>`, cx = x + w / 2, cy = y + h / 2;
  if (g.round) return `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(cx)}" cy="${n(cy)}" r="${n(Math.hypot(w, h) / 2)}">${stops}</radialGradient>`;
  const a = (Number(g.a) * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), l = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(cx - dx * l)}" y1="${n(cy - dy * l)}" x2="${n(cx + dx * l)}" y2="${n(cy + dy * l)}">${stops}</linearGradient>`;
};
/** The same blend written for CSS, for the live page behind the layers. */
export const pageFill = (p: { bg: string; g?: Grad }) => (!p.g ? p.bg : p.g.round ? `radial-gradient(circle farthest-corner, ${p.bg}, ${p.g.to})` : `linear-gradient(${p.g.a}deg, ${p.bg}, ${p.g.to})`);

/** Where the whole picture sits relative to its frame (cover fit, zoom, focus point). */
export function imgRect(e: ImgEl) {
  const k = Math.max(e.w / e.iw, e.h / e.ih) * e.zoom, w = e.iw * k, h = e.ih * k;
  return { w, h, x: (e.w - w) * e.px, y: (e.h - h) * e.py };
}
const hex = (h: string) => { const v = parseInt(String(h).slice(1), 16) || 0; return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };
/** Photo adjustments as one SVG filter, so the screen, PNG, PDF and SVG files all agree. */
function lookSvg(f: Look, id: string, u: number) {
  const lin = (s: number, i: number, t = 0) => '<feComponentTransfer>' + ['R', 'G', 'B'].map((k, j) => `<feFunc${k} type="linear" slope="${n(s * (1 + t * [0.28, 0.02, -0.3][j]))}" intercept="${n(i)}"/>`).join('') + '</feComponentTransfer>';
  let s = lin(f.b, 0, Number(f.t) || 0) + lin(f.c, (1 - f.c) / 2) + `<feColorMatrix type="saturate" values="${n(f.s)}"/><feColorMatrix type="hueRotate" values="${n(f.h)}"/>`;
  if (f.duo) { const [d, l] = [hex(f.duo[0]), hex(f.duo[1])]; s += '<feColorMatrix type="saturate" values="0"/><feComponentTransfer>' + ['R', 'G', 'B'].map((k, i) => `<feFunc${k} type="table" tableValues="${n(d[i])} ${n(l[i])}"/>`).join('') + '</feComponentTransfer>'; }
  if (f.blur) s += `<feGaussianBlur stdDeviation="${n(f.blur)}"/>`;
  if (f.sh) s += `<feOffset result="base"/><feGaussianBlur in="base" stdDeviation="${n(Math.max(0.3, u * 0.004))}" result="soft"/><feComposite in="base" in2="soft" operator="arithmetic" k2="${n(1 + f.sh * 1.6)}" k3="${n(-f.sh * 1.6)}"/>`;
  if (f.n) s += `<feOffset result="clean"/><feTurbulence type="fractalNoise" baseFrequency="${Math.round((420 / Math.max(1, u)) * 1e4) / 1e4}" numOctaves="2" seed="4"/><feColorMatrix values="${`${n(f.n * 2.2)} 0 0 0 ${n(0.5 - f.n * 1.1)} `.repeat(3)}0 0 0 0 1" result="noise"/><feBlend in="noise" in2="clean" mode="overlay"/><feComposite in2="clean" operator="in"/>`;
  return `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">${s}</filter>`;
}
export const cssLook = (f: Look, k = 1) => `brightness(${n(f.b)}) contrast(${n(f.c)}) saturate(${n(f.s)}) hue-rotate(${n(f.h)}deg)${f.blur ? ` blur(${n(f.blur * k)}px)` : ''}`;
function imgSvg(e: ImgEl, c: Ctx) {
  const url = c.asset(e.src) ?? '', id = c.pfx + esc(e.id), d = shapePath(e.mask ?? 'rect', e.w, e.h, e.r), live = c.pfx === 'st', u = Math.min(e.w, e.h);
  if (!/^data:image\//.test(url)) {
    // An empty frame: a quiet tint everywhere, with a picture sign while editing.
    const k = u * 0.0032, sign = live ? `<g transform="translate(${n(e.w / 2)} ${n(e.h / 2)}) scale(${n(k * 10) / 10})" fill="none" stroke="#7d8f82" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"><path d="M-30 -22H30V22H-30ZM-30 14L-10 -5L6 10L15 2L30 16"/><circle cx="13" cy="-9" r="4.5"/></g>` : '';
    return `<path d="${d}" fill="#d9e0d7"/>${sign}`;
  }
  const q = imgRect(e), f = e.f, fx = f.b !== 1 || f.c !== 1 || f.s !== 1 || f.h || f.blur || f.t || f.sh || f.n || f.duo;
  const at = `x="${n(q.x)}" y="${n(q.y)}" width="${n(q.w)}" height="${n(q.h)}"`, film = e.clip && c.clip?.(e.clip.id);
  const defs = `<clipPath id="${id}k"><path d="${d}"/></clipPath>` + (fx && !film ? lookSvg(f, id + 'f', Math.min(q.w, q.h)) : '')
    + (f.v && !film ? `<radialGradient id="${id}v" gradientUnits="userSpaceOnUse" cx="${n(e.w / 2)}" cy="${n(e.h / 2)}" r="${n(Math.hypot(e.w, e.h) / 2)}"><stop offset=".45" stop-opacity="0"/><stop offset="1" stop-opacity="${n(f.v)}"/></radialGradient><mask id="${id}m" style="mask-type:alpha"><use href="#${id}i"/></mask>` : '');
  const body = film ? `<foreignObject ${at}><video xmlns="http://www.w3.org/1999/xhtml" src="${esc(film)}" data-a="${n(e.clip!.a)}" data-b="${n(e.clip!.b)}" autoplay playsinline loop${e.clip!.mute ? ' muted' : ''} style="display:block;width:100%;height:100%;object-fit:fill;filter:${cssLook(f)}"></video></foreignObject>`
    : `<image id="${id}i" href="${esc(url)}" ${at} preserveAspectRatio="none"${fx ? ` filter="url(#${id}f)"` : ''}/>${f.v ? `<rect width="${n(e.w)}" height="${n(e.h)}" fill="url(#${id}v)" mask="url(#${id}m)"/>` : ''}`;
  const badge = e.clip && live ? `<g transform="translate(${n(u * 0.06)} ${n(e.h - u * 0.2)}) scale(${n(u * 0.0014 * 100) / 100})"><circle cx="50" cy="50" r="50" fill="#12201a" fill-opacity=".8"/><path d="M38 28L74 50L38 72Z" fill="#fff"/></g>` : '';
  return `<defs>${defs}</defs><g clip-path="url(#${id}k)"><g${e.flip ? ` transform="translate(${n(e.w)} 0) scale(-1 1)"` : ''}>${body}</g></g>${badge}`;
}

export function elSvg(e: El, c: Ctx, i = 0): string {
  if (e.hidden) return '';
  let s = '', blend = '';
  if ((e.t === 'text' || e.t === 'shape' || e.t === 'path') && e.g && e.fill !== 'none') { const id = `${c.pfx}g${esc(e.id)}`; blend = `<defs>${gradSvg(e.g, e.fill, id, e.w, e.h)}</defs>`; e = { ...e, fill: `url(#${id})` }; }
  if (e.t === 'text') s = textSvg(e, c);
  else if (e.t === 'icon') s = `<svg width="${n(e.w)}" height="${n(e.h)}" viewBox="0 0 24 24" preserveAspectRatio="none" overflow="visible"><path d="${esc(e.d)}" fill="${esc(e.fill)}" stroke="${esc(e.c)}" stroke-width="${n(e.sw)}" stroke-linecap="round" stroke-linejoin="round"/><rect width="24" height="24" fill="none" pointer-events="all"/></svg>`;
  else if (e.t === 'shape') s = e.kind === 'line' ? `<path d="M0 ${n(e.h / 2)}H${n(e.w)}" stroke="${esc(e.fill)}" stroke-width="${n(e.h)}"/>` : `<path d="${shapePath(e.kind, e.w, e.h, e.r)}" ${paint(e)}/>`;
  else if (e.t === 'path') s = `<path d="${penPath(e.pts, e.closed, e.w, e.h)}" ${paint(e)}/>`;
  else if (e.t === 'gfx') {
    const g = GFX[e.key];
    if (Object.hasOwn(ART, e.key)) s = artSvg(e.key, ART[e.key].c.map((d, k) => esc(e.c?.[k] ?? d)), Number(e.w) || 1, Number(e.h) || 1, c.pfx + 'a' + esc(e.id));
    else if (g) s = `<g transform="scale(${Number(e.w) / 100} ${Number(e.h) / 100})">${g.d(g.c.map((d, k) => esc(e.c?.[k] ?? d)))}</g>`;
  } else if (e.t === 'img') s = imgSvg(e, c);
  else if (e.t === 'chart') s = chartSvg(e, kit);
  else if (e.t === 'table') s = tableSvg(e, kit);
  else if (e.t === 'qr') s = qrSvg(e, kit);
  s = blend + s;
  if (e.shadow) {
    const id = `${c.pfx}s${esc(e.id)}`, k = Math.min(e.w, e.h) * 0.03;
    s = `<defs><filter id="${id}" x="-.2" y="-.2" width="1.4" height="1.4"><feDropShadow dx="${n(k)}" dy="${n(k * 1.4)}" stdDeviation="${n(k)}" flood-opacity=".35"/></filter></defs><g filter="url(#${id})">${s}</g>`;
  }
  const g = `<g transform="translate(${n(e.x)} ${n(e.y)}) rotate(${n(e.rot)} ${n(e.w / 2)} ${n(e.h / 2)})" opacity="${n(e.op)}">${s}</g>`;
  return c.anim && e.anim && e.anim !== 'none' ? `<g class="an an-${esc(e.anim)}" style="animation-delay:${i * 110}ms">${g}</g>` : g;
}

export interface SvgOpts { width?: number; height?: number; bleed?: number; css?: string; transparent?: boolean; anim?: boolean; clip?: Ctx['clip']; pfx?: string; attrs?: string }
let count = 0;
export function pageSvg(doc: Pick<Doc, 'w' | 'h'>, page: Page, asset: Ctx['asset'], o: SvgOpts = {}) {
  const b = o.bleed ?? 0, c: Ctx = { asset, pfx: o.pfx ?? `v${count++}`, anim: o.anim, clip: o.clip };
  const box = `x="${n(-b)}" y="${n(-b)}" width="${n(doc.w + 2 * b)}" height="${n(doc.h + 2 * b)}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n(-b)} ${n(-b)} ${n(doc.w + 2 * b)} ${n(doc.h + 2 * b)}"${o.width ? ` width="${n(o.width)}"` : ''}${o.height ? ` height="${n(o.height)}"` : ''} ${o.attrs ?? ''}>${o.css ? `<style>${o.css}</style>` : ''}${o.transparent ? '' : page.g ? `<defs>${gradSvg(page.g, page.bg, c.pfx + 'bg', doc.w + 2 * b, doc.h + 2 * b, -b, -b)}</defs><rect ${box} fill="url(#${c.pfx}bg)"/>` : `<rect ${box} fill="${esc(page.bg)}"/>`}${page.els.map((e, i) => elSvg(e, c, i)).join('')}</svg>`;
}
export const docFonts = (pages: Page[]) => new Set(pages.flatMap((p) => p.els.flatMap((e) => ('font' in e ? [e.font] : []))));
