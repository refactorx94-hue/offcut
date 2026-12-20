export type Anim = 'none' | 'fade' | 'rise' | 'drop' | 'pop' | 'wipe';
export type TextFx = 'none' | 'shadow' | 'outline' | 'echo' | 'block' | 'extrude' | 'misprint' | 'hollow' | 'neon' | 'slice';
export type ShapeKind = 'rect' | 'ellipse' | 'triangle' | 'diamond' | 'hexagon' | 'star' | 'burst' | 'arch' | 'heart' | 'arrow' | 'line' | 'bubble';

/** Blends an element's own colour into a second one. Angles read like a compass: 90 runs left to right. */
export interface Grad { to: string; a: number; round?: boolean }
interface Base {
  id: string; name?: string;
  x: number; y: number; w: number; h: number; rot: number; op: number;
  locked?: boolean; hidden?: boolean; gid?: string; anim?: Anim; shadow?: boolean;
  /** A placeholder: the part to swap in each copy of a template. */
  slot?: boolean;
  /** Locked because the template holds its layout still, not because someone locked this layer. */
  held?: boolean;
}
export interface TextEl extends Base {
  /** In a copy of a template: the size and room the words had, so longer ones can shrink to fit. */
  fit?: { size: number; h: number; w: number; now: number };
  t: 'text'; text: string; font: string; size: number; bold?: boolean; ital?: boolean; upper?: boolean;
  align: 'l' | 'c' | 'r'; fill: string; lh: number; ls: number; fx: TextFx; fxc: string; curve: number;
  /** Space between paragraphs, in ems. */
  ps?: number; list?: 'dot' | 'num'; runs?: Run[]; g?: Grad;
}
/** Styling for part of a text box: characters a (inclusive) to b (exclusive). */
export interface Run { a: number; b: number; bold?: boolean; ital?: boolean; fill?: string; ls?: number }
export type ChartKind = 'bar' | 'row' | 'line' | 'pie' | 'donut';
export interface ChartEl extends Base { t: 'chart'; kind: ChartKind; rows: [string, number][]; colors: string[]; ink: string; font: string; size: number; vals: boolean }
export interface TableEl extends Base { t: 'table'; cells: string[][]; head: boolean; font: string; size: number; ink: string; line: string; hfill: string; hink: string; alt: string }
export interface QrEl extends Base { t: 'qr'; data: string; dark: string; light: string }
export interface ShapeEl extends Base { t: 'shape'; kind: ShapeKind; fill: string; stroke: string; sw: number; r: number; g?: Grad }
/** A pen node. Everything is a 0–1 fraction of the element box; handles are offsets from the anchor. */
export interface Node { x: number; y: number; ix: number; iy: number; ox: number; oy: number }
export interface PathEl extends Base { t: 'path'; pts: Node[]; closed: boolean; fill: string; stroke: string; sw: number; g?: Grad }
export interface GfxEl extends Base { t: 'gfx'; key: string; c: string[] }
/** A line icon on a 24-unit square. The drawing travels with the design. */
export interface IconEl extends Base { t: 'icon'; d: string; c: string; sw: number; fill: string }
export interface Look {
  b: number; c: number; s: number; h: number; blur: number;
  /** Warmth, sharpness, dark corners, film grain, and a two-colour print. All optional. */
  t?: number; sh?: number; v?: number; n?: number; duo?: [string, string];
}
/** One window of a photo grid: where it sits in the grid as fractions, and the gap between windows. */
export interface Cell { x: number; y: number; w: number; h: number; gap: number }
/** A moving picture. The image is its poster; a and b are where it starts and stops, in seconds. */
export interface Clip { id: string; a: number; b: number; mute?: boolean }
export interface ImgEl extends Base {
  t: 'img'; src: string; iw: number; ih: number; px: number; py: number; zoom: number; flip?: boolean;
  r: number; mask?: ShapeKind; f: Look; cell?: Cell; clip?: Clip;
}
export type El = TextEl | ShapeEl | PathEl | GfxEl | ImgEl | ChartEl | TableEl | QrEl | IconEl;
export interface Page { id: string; bg: string; els: El[]; g?: Grad; notes?: string }
export interface Music { id: string; name: string; vol: number; from: number }
export interface Doc { id: string; name: string; w: number; h: number; mm: number; pages: Page[]; updated: number; trashed?: number; folder?: string; guides?: { v: number[]; h: number[] }; grid?: { cols: number; margin: number; gutter: number }; music?: Music;
  /** tpl marks a private template. from is the template a design was made from, or saved as. */
  tpl?: boolean; from?: string;
  /** On a template: copies open with everything but the placeholders locked, and an earlier version is kept. */
  hold?: boolean; prev?: boolean }
export interface Brand { id: string; name: string; colors: string[]; head: string; body: string; logo?: string }

export const uid = () => Math.random().toString(36).slice(2, 10);
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** mm = physical width used for print; 0 means "screen design", treated as 96 px per inch. */
export const SIZES: { id: string; name: string; w: number; h: number; mm: number; group: string }[] = [
  { id: 'square', name: 'Square post', w: 1080, h: 1080, mm: 0, group: 'Social' },
  { id: 'portrait', name: 'Portrait post', w: 1080, h: 1350, mm: 0, group: 'Social' },
  { id: 'story', name: 'Story or reel', w: 1080, h: 1920, mm: 0, group: 'Social' },
  { id: 'thumb', name: 'Video thumbnail', w: 1280, h: 720, mm: 0, group: 'Social' },
  { id: 'banner', name: 'Wide banner', w: 1500, h: 500, mm: 0, group: 'Social' },
  { id: 'slides', name: 'Presentation', w: 1920, h: 1080, mm: 0, group: 'Screen' },
  { id: 'logo', name: 'Logo', w: 1000, h: 1000, mm: 0, group: 'Screen' },
  { id: 'a4', name: 'A4 flyer', w: 1240, h: 1754, mm: 210, group: 'Print' },
  { id: 'a4l', name: 'A4 landscape', w: 1754, h: 1240, mm: 297, group: 'Print' },
  { id: 'poster', name: 'Poster 18 × 24 in', w: 1350, h: 1800, mm: 457.2, group: 'Print' },
  { id: 'card', name: 'Business card', w: 1050, h: 600, mm: 88.9, group: 'Print' },
  { id: 'invite', name: 'Invitation 5 × 7 in', w: 1000, h: 1400, mm: 127, group: 'Print' },
];
export const widthMm = (d: { w: number; mm: number }) => d.mm || (d.w / 96) * 25.4;

const base = (x: number, y: number, w: number, h: number): Base => ({ id: uid(), x, y, w, h, rot: 0, op: 1 });
export const mkText = (text: string, x: number, y: number, w: number, size: number, o: Partial<TextEl> = {}): TextEl =>
  ({ ...base(x, y, w, size * 1.2), t: 'text', text, font: 'Schibsted Grotesk', size, align: 'l', fill: '#14201c', lh: 1.15, ls: 0, fx: 'none', fxc: '#ffd21f', curve: 0, ...o });
export const mkShape = (kind: ShapeKind, x: number, y: number, w: number, h: number, fill: string, o: Partial<ShapeEl> = {}): ShapeEl =>
  ({ ...base(x, y, w, h), t: 'shape', kind, fill, stroke: 'none', sw: 0, r: 0, ...o });
export const mkGfx = (key: string, x: number, y: number, w: number, h: number, c: string[], o: Partial<GfxEl> = {}): GfxEl =>
  ({ ...base(x, y, w, h), t: 'gfx', key, c, ...o });
export const mkImg = (src: string, iw: number, ih: number, x: number, y: number, w: number): ImgEl =>
  ({ ...base(x, y, w, (w * ih) / iw), t: 'img', src, iw, ih, px: 0.5, py: 0.5, zoom: 1, r: 0, f: { b: 1, c: 1, s: 1, h: 0, blur: 0 } });
export const mkChart = (kind: ChartKind, rows: [string, number][], x: number, y: number, w: number, h: number, size: number, o: Partial<ChartEl> = {}): ChartEl =>
  ({ ...base(x, y, w, h), t: 'chart', kind, rows, colors: ['#f2542d', '#2546c7', '#ffb21a', '#1f6b4a', '#f27ba5'], ink: '#14201c', font: 'Schibsted Grotesk', size, vals: true, ...o });
export const mkTable = (cells: string[][], x: number, y: number, w: number, h: number, size: number, o: Partial<TableEl> = {}): TableEl =>
  ({ ...base(x, y, w, h), t: 'table', cells, head: true, font: 'Schibsted Grotesk', size, ink: '#14201c', line: '#c9d3ca', hfill: '#14201c', hink: '#ffffff', alt: 'none', ...o });
export const mkQr = (data: string, x: number, y: number, s: number, o: Partial<QrEl> = {}): QrEl => ({ ...base(x, y, s, s), t: 'qr', data, dark: '#14201c', light: '#ffffff', ...o });
export const mkIcon = (name: string, d: string, x: number, y: number, s: number, o: Partial<IconEl> = {}): IconEl => ({ ...base(x, y, s, s), t: 'icon', name, d, c: '#14201c', sw: 2, fill: 'none', ...o });
export const mkPage = (bg = '#ffffff', els: El[] = []): Page => ({ id: uid(), bg, els });
export const mkDoc = (name: string, w: number, h: number, mm = 0, pages = [mkPage()]): Doc => ({ id: uid(), name, w, h, mm, pages, updated: Date.now() });
export const cloneEl = <T extends El>(e: T, d = 0): T => ({ ...structuredClone(e), id: uid(), x: e.x + d, y: e.y + d });

export const canSlot = (e: El) => e.t === 'text' || e.t === 'img' || e.t === 'chart';
export const elName = (e: El) =>
  e.name || (e.t === 'text' ? e.text.replace(/\s+/g, ' ').slice(0, 28) || 'Empty text' : e.t === 'shape' ? e.kind : e.t === 'gfx' ? e.key : e.t === 'img' ? 'Image' : e.t === 'chart' ? 'Chart' : e.t === 'table' ? 'Table' : e.t === 'qr' ? 'QR code' : e.t === 'icon' ? 'Icon' : 'Pen path');

/** Colours used by an element, with a setter, so palettes can be listed and swapped across a design. */
export function elColors(e: El): string[] {
  const c = e.t === 'icon' ? [e.c, e.fill] :  e.t === 'gfx' ? e.c : e.t === 'text' ? (e.fx === 'none' || e.fx === 'hollow' || e.fx === 'slice' ? [e.fill] : [e.fill, e.fxc]) : e.t === 'img' ? [] : e.t === 'chart' ? [...e.colors, e.ink] : e.t === 'table' ? [e.ink, e.line, e.hfill, e.hink, e.alt] : e.t === 'qr' ? [e.dark, e.light] : [e.fill, e.sw ? e.stroke : 'none'];
  if ('g' in e && e.g) c.push(e.g.to);
  return c.filter((x) => x && x !== 'none');
}
export function mapColors<T extends El>(e: T, f: (c: string) => string): T {
  const g = (c: string) => (c && c !== 'none' ? f(c) : c);
  if ('g' in e && e.g) e = { ...e, g: { ...e.g, to: g(e.g.to) } };
  if (e.t === 'icon') return { ...e, c: g(e.c), fill: g(e.fill) };
  if (e.t === 'gfx') return { ...e, c: e.c.map(g) };
  if (e.t === 'text') return { ...e, fill: g(e.fill), fxc: g(e.fxc), runs: e.runs?.map((r) => ({ ...r, fill: r.fill && g(r.fill) })) };
  if (e.t === 'chart') return { ...e, colors: e.colors.map(g), ink: g(e.ink) };
  if (e.t === 'table') return { ...e, ink: g(e.ink), line: g(e.line), hfill: g(e.hfill), hink: g(e.hink), alt: g(e.alt) };
  if (e.t === 'qr') return { ...e, dark: g(e.dark), light: g(e.light) };
  if (e.t === 'img') return e;
  return { ...e, fill: g(e.fill), stroke: g(e.stroke) };
}

/** Scales the parts of an element that aren't its box: type, outlines, corners. */
export function scaleInner<T extends El>(e: T, k: number): T {
  if (e.t === 'text' || e.t === 'chart' || e.t === 'table') return { ...e, size: e.size * k };
  if (e.t === 'shape') return { ...e, r: e.r * k, sw: e.sw * k };
  if (e.t === 'path') return { ...e, sw: e.sw * k };
  if (e.t === 'img') return { ...e, r: e.r * k, f: { ...e.f, blur: e.f.blur * k }, ...(e.cell ? { cell: { ...e.cell, gap: e.cell.gap * k } } : {}) };
  return e;
}
/** Changes the words and keeps part-styling attached to the letters it was on. */
export function retext(e: TextEl, text: string): TextEl {
  if (!e.runs?.length) return { ...e, text };
  const o = e.text; let p = 0, s = 0;
  while (p < Math.min(o.length, text.length) && o[p] === text[p]) p++;
  while (s < Math.min(o.length, text.length) - p && o[o.length - 1 - s] === text[text.length - 1 - s]) s++;
  const end = o.length - s, d = text.length - o.length;
  // Letters typed right before or after a styled stretch stay plain; letters typed over it take its style.
  const at = (i: number, open: boolean) => (open ? (i >= end ? i + d : i <= p ? i : text.length - s) : i <= p ? i : i >= end ? i + d : p);
  return { ...e, text, runs: e.runs.map((r) => ({ ...r, a: at(r.a, true), b: at(r.b, false) })).filter((r) => r.b > r.a) };
}
/** Styles characters a–b, splitting any styling already there. */
export function styleRun(e: TextEl, a: number, b: number, p: Omit<Run, 'a' | 'b'>): TextEl {
  const runs = e.runs ?? [], cuts = [...new Set([a, b, ...runs.flatMap((r) => [r.a, r.b])])].sort((x, y) => x - y), out: Run[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const A = cuts[i], B = cuts[i + 1], old = runs.filter((r) => r.a <= A && r.b >= B), inside = A >= a && B <= b;
    if (old.length || inside) out.push(Object.assign({}, ...old, inside ? p : {}, { a: A, b: B }));
  }
  return { ...e, runs: out };
}

// ── Photo grids
/** The whole grid's box, worked out from any one of its windows. */
export const gridBox = (e: ImgEl) => { const c = e.cell!, w = (e.w + c.gap) / c.w, h = (e.h + c.gap) / c.h; return { x: e.x - c.gap / 2 - c.x * w, y: e.y - c.gap / 2 - c.y * h, w, h }; };
export const inGrid = (e: ImgEl, b: { x: number; y: number; w: number; h: number }, gap: number): ImgEl =>
  ({ ...e, cell: { ...e.cell!, gap }, x: b.x + e.cell!.x * b.w + gap / 2, y: b.y + e.cell!.y * b.h + gap / 2, w: Math.max(1, e.cell!.w * b.w - gap), h: Math.max(1, e.cell!.h * b.h - gap) });
export const emptyFrame = (x: number, y: number, w: number, h: number, o: Partial<ImgEl> = {}): ImgEl => ({ ...mkImg('', 100, 100, x, y, w), h, name: 'Photo frame', ...o });
export function mkGrid(cells: [number, number, number, number][], b: { x: number; y: number; w: number; h: number }, gap: number): ImgEl[] {
  const gid = uid();
  return cells.map(([x, y, w, h]) => inGrid(emptyFrame(0, 0, 1, 1, { gid, cell: { x, y, w, h, gap } }), b, gap));
}
/** Everything searchable in a design. */
export const words = (d: Doc) => [d.name, d.folder, ...d.pages.flatMap((p) => p.els.map((e) => (e.t === 'text' ? e.text : e.t === 'table' ? e.cells.flat().join(' ') : e.t === 'chart' ? e.rows.map((r) => r[0]).join(' ') : e.name ?? '')))].join(' ').toLowerCase();
export const foldersOf = (l: Doc[]) => [...new Set(l.flatMap((d) => (d.folder ? [d.folder] : [])))].sort((a, b) => a.localeCompare(b));
