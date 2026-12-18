/**
 * Templates that people share. The same rules run in the editor before a file is made, in the pull request
 * check, and in the build, so what reaches a visitor is always rebuilt from known fields only.
 * Keep this file free of imports that run: Node reads it directly.
 */
import type { Doc } from './model';
export interface SharedAsset { id: string; name: string; url: string; w: number; h: number }
export interface Shared { offcut: 1; licence: 'MIT'; agreed: string; by: string; cat: string; doc: Doc; assets: SharedAsset[] }
export interface Entry { id: string; name: string; by: string; cat: string; w: number; h: number }
export const SHARED_CATS = ['Social', 'Work', 'Marketing', 'Events', 'School', 'Personal', 'Logos'];
export const MAX_BYTES = 3_000_000;

type Rule = (v: unknown, at: string) => unknown;
const no = (at: string, why: string): never => { throw new Error(`${at}: ${why}`); };
const num = (lo = -1e5, hi = 1e5): Rule => (v, at) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : no(at, 'not a sensible number'));
const str = (max: number): Rule => (v, at) => (typeof v === 'string' && v.length <= max ? v : no(at, `text is missing or longer than ${max} characters`));
const like = (re: RegExp, what: string): Rule => (v, at) => (typeof v === 'string' && re.test(v) ? v : no(at, `not ${what}`));
const one = (...a: unknown[]): Rule => (v, at) => (a.includes(v) ? v : no(at, 'not a known choice'));
const yes: Rule = (v, at) => (typeof v === 'boolean' ? v : no(at, 'not yes or no'));
const list = (r: Rule, max: number, min = 0): Rule => (v, at) => (Array.isArray(v) && v.length >= min && v.length <= max ? v.map((x, i) => r(x, `${at} ${i + 1}`)) : no(at, `needs ${min} to ${max} items`));
/** Copies the fields it knows and leaves everything else behind. A name ending in ? may be absent. */
const obj = (rules: Record<string, Rule>): Rule => (v, at) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return no(at, 'missing');
  const out: Record<string, unknown> = {};
  for (const [key, r] of Object.entries(rules)) { const opt = key.endsWith('?'), k = opt ? key.slice(0, -1) : key, x = (v as Record<string, unknown>)[k]; if (x === undefined && opt) continue; out[k] = r(x, `${at}, ${k}`); }
  return out;
};
const n = num(), id = like(/^[\w-]{1,60}$/, 'a valid id'), col = like(/^(#[0-9a-f]{3,8}|none|transparent|)$/i, 'a colour'), font = like(/^[\w '-]{1,60}$/, 'a font name'), path = like(/^[\d\s.,+\-a-z]{1,40000}$/i, 'a drawing path');
const kinds = one('rect', 'ellipse', 'triangle', 'diamond', 'hexagon', 'star', 'burst', 'arch', 'heart', 'arrow', 'line', 'bubble');
const grad = obj({ to: col, a: n, 'round?': yes });
const base = { id, 'name?': str(80), x: n, y: n, w: num(0), h: num(0), rot: n, op: num(0, 1), 'locked?': yes, 'hidden?': yes, 'gid?': id, 'anim?': one('none', 'fade', 'rise', 'drop', 'pop', 'wipe'), 'shadow?': yes };
const els: Record<string, Rule> = {
  text: obj({ ...base, t: one('text'), text: str(5000), font, size: num(0.1), 'bold?': yes, 'ital?': yes, 'upper?': yes, align: one('l', 'c', 'r'), fill: col, lh: n, ls: n, fx: one('none', 'shadow', 'outline', 'echo', 'block', 'extrude', 'misprint', 'hollow', 'neon', 'slice'), fxc: col, curve: n, 'ps?': n, 'list?': one('dot', 'num'), 'g?': grad, 'runs?': list(obj({ a: n, b: n, 'bold?': yes, 'ital?': yes, 'fill?': col, 'ls?': n }), 500) }),
  shape: obj({ ...base, t: one('shape'), kind: kinds, fill: col, stroke: col, sw: n, r: n, 'g?': grad }),
  path: obj({ ...base, t: one('path'), pts: list(obj({ x: n, y: n, ix: n, iy: n, ox: n, oy: n }), 3000), closed: yes, fill: col, stroke: col, sw: n, 'g?': grad }),
  gfx: obj({ ...base, t: one('gfx'), key: like(/^[\w -]{1,60}$/, 'a known artwork'), c: list(col, 12) }),
  icon: obj({ ...base, t: one('icon'), d: path, c: col, sw: n, fill: col }),
  chart: obj({ ...base, t: one('chart'), kind: one('bar', 'row', 'line', 'pie', 'donut'), rows: list((v, at) => (Array.isArray(v) && v.length === 2 ? [str(200)(v[0], at), num(-1e15, 1e15)(v[1], at)] : no(at, 'not a label and a number')), 200), colors: list(col, 60), ink: col, font, size: n, vals: yes }),
  table: obj({ ...base, t: one('table'), cells: list(list(str(1000), 40), 200), head: yes, font, size: n, ink: col, line: col, hfill: col, hink: col, alt: col }),
  qr: obj({ ...base, t: one('qr'), data: str(1200), dark: col, light: col }),
  img: obj({ ...base, t: one('img'), src: like(/^[\w-]{0,60}$/, 'a valid picture id'), iw: n, ih: n, px: n, py: n, zoom: n, 'flip?': yes, r: n, 'mask?': kinds, f: obj({ b: n, c: n, s: n, h: n, blur: n, 't?': n, 'sh?': n, 'v?': n, 'n?': n, 'duo?': list(col, 2, 2) }), 'cell?': obj({ x: n, y: n, w: n, h: n, gap: n }) }),
};
const el: Rule = (v, at) => { const t = (v as { t?: string } | null)?.t ?? ''; return Object.hasOwn(els, t) ? els[t](v, `${at} (${t})`) : no(at, 'unknown kind of layer'); };
// Speaker notes, folders, music, guides and file names are private to the person who made the design, so none are listed.
const file = obj({
  offcut: one(1), licence: one('MIT'), agreed: like(/^\d{4}-\d\d-\d\d$/, 'a date'), by: str(60), cat: one(...SHARED_CATS),
  doc: obj({ id, name: (v, at) => (String(str(60)(v, at)).trim() ? v : no(at, 'give it a name')), w: num(16, 8000), h: num(16, 8000), mm: num(0, 5000), updated: num(0, 1e14), pages: list(obj({ id, bg: col, 'g?': grad, els: list(el, 600) }), 40, 1) }),
  assets: list(obj({ id, name: str(60), url: like(/^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i, 'a PNG, JPEG or WebP picture'), w: num(1, 20000), h: num(1, 20000) }), 60),
});
/** Returns a clean copy, or throws with a plain reason. */
export function checkShared(j: unknown): Shared {
  const s = file(j, 'Template') as unknown as Shared, have = new Set(s.assets.map((a) => a.id));
  for (const p of s.doc.pages) for (const e of p.els) if (e.t === 'img' && e.src && !have.has(e.src)) throw new Error('Template: a picture is missing from the file');
  return s;
}
/** Picture ids get the template's own name in front, so they can never replace a picture someone already has. */
export function rename(s: Shared, slug: string): Shared {
  const to = (i: string) => (i ? `c-${slug}-${i}`.slice(0, 110) : '');
  return { ...s, assets: s.assets.map((a) => ({ ...a, id: to(a.id) })), doc: { ...s.doc, pages: s.doc.pages.map((p) => ({ ...p, els: p.els.map((e) => (e.t === 'img' ? { ...e, src: to(e.src) } : e)) })) } };
}
export const slugOf = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'template';
