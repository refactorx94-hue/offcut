import { useSyncExternalStore } from 'react';
import { getMedia, loadMedia, putMedia, readMedia } from '../core/media';
import { canSlot, cloneEl, mkImg, mkPage, styleRun, uid, type ImgEl, type Brand, type Doc, type El, type Page, type Run } from '../core/model';
import * as db from '../core/db';
import { addCustomFont, customFonts, loadFonts } from '../core/fonts';
import { docFonts, textHeight } from '../core/render';

export type Tool = 'select' | 'pen' | 'draw';
export interface Brush { kind: 'pen' | 'marker' | 'highlighter'; color: string; size: number }
export interface State {
  doc: Doc | null; page: number; sel: string[]; tool: Tool; editing: string | null;
  past: Doc[]; future: Doc[]; saved: 'saved' | 'saving' | 'failed'; assets: Map<string, db.Asset>; brands: Brand[];
  toast: string; fontsTick: number; rulers: boolean; brush: Brush;
  /** The letters last highlighted in a text box, so styling can apply to just those. */
  range: { id: string; a: number; b: number } | null;
}
let state: State = { doc: null, page: 0, sel: [], tool: 'select', editing: null, past: [], future: [], saved: 'saved', assets: new Map(), brands: [], toast: '', fontsTick: 0, range: null, brush: { kind: 'pen', color: '#14201c', size: 10 }, rulers: localStorage.getItem('rulers') === '1' };
const subs = new Set<() => void>();
export const S = () => state;
export function set(p: Partial<State>) { state = { ...state, ...p }; subs.forEach((f) => f()); }
export const useStore = <T,>(f: (s: State) => T) => useSyncExternalStore((cb) => (subs.add(cb), () => subs.delete(cb)), () => f(state));
export const asset = (id: string) => state.assets.get(id)?.url;
export const curPage = () => state.doc!.pages[state.page];
export const selected = () => curPage().els.filter((e) => state.sel.includes(e.id));

let toastT = 0;
export function toast(m: string) { set({ toast: m }); clearTimeout(toastT); toastT = window.setTimeout(() => set({ toast: '' }), 4200); }

// ── Saving: every change is on disk within half a second, and immediately when the tab hides.
let timer = 0, dirty = false, lastSnap = 0;
export const setRulers = (on: boolean) => { set({ rulers: on }); localStorage.setItem('rulers', on ? '1' : '0'); };
async function flush() {
  clearTimeout(timer);
  if (!dirty || !state.doc) return;
  dirty = false;
  const doc = { ...state.doc, updated: Date.now() };
  try {
    await db.put('docs', doc);
    if (Date.now() - lastSnap > 120_000) { lastSnap = Date.now(); await db.snapshot(doc); }
    if (!dirty) set({ saved: 'saved' });
  } catch { dirty = true; set({ saved: 'failed' }); toast('Couldn’t save to this device. Free up some space, or download the project file.'); }
}
export const saveNow = flush;
const queue = () => { dirty = true; clearTimeout(timer); timer = window.setTimeout(flush, 450); if (state.saved !== 'saving') set({ saved: 'saving' }); };
addEventListener('visibilitychange', () => { if (document.hidden) void flush(); });
addEventListener('pagehide', () => void flush());
addEventListener('beforeunload', (e) => { if (dirty) { void flush(); e.preventDefault(); } });

// ── Editing
const fit = (e: El): El => (e.t === 'text' ? { ...e, h: textHeight(e) } : e);
/** Change the document without touching history (used while dragging). */
export function live(doc: Doc) { set({ doc }); queue(); }
let lastKey = '', lastAt = 0;
/** Change the document as one undoable step. Repeats with the same key within a second merge. */
export function commit(doc: Doc, key = '') {
  if (!state.doc) return;
  const merge = key && key === lastKey && Date.now() - lastAt < 1000;
  lastKey = key; lastAt = Date.now();
  set({ doc, past: merge ? state.past : [...state.past.slice(-99), state.doc], future: [] });
  queue();
}
/** Finish a drag: history gets the state from before it started. */
export function commitFrom(before: Doc) { if (before !== state.doc) { lastKey = ''; set({ past: [...state.past.slice(-99), before], future: [] }); queue(); } }
function travel(from: 'past' | 'future') {
  const list = state[from], doc = list[list.length - 1], to = from === 'past' ? 'future' : 'past';
  if (!doc || !state.doc) return;
  lastKey = '';
  const page = Math.min(state.page, doc.pages.length - 1), ids = new Set(doc.pages[page].els.map((e) => e.id));
  set({ doc, page, [from]: list.slice(0, -1), [to]: [...state[to], state.doc], sel: state.sel.filter((i) => ids.has(i)), editing: null } as Partial<State>);
  queue();
}
export const undo = () => travel('past');
export const redo = () => travel('future');

export const withPage = (f: (p: Page) => Page, doc = state.doc!, i = state.page): Doc => ({ ...doc, pages: doc.pages.map((p, k) => (k === i ? f(p) : p)) });
export const withEls = (ids: string[], f: (e: El) => El, doc = state.doc!): Doc => withPage((p) => ({ ...p, els: p.els.map((e) => (ids.includes(e.id) ? fit(f(e)) : e)) }), doc);
export const patch = (p: object, key = '', ids = state.sel) => commit(withEls(ids, (e) => ({ ...e, ...p }) as El), key && key + ids.join());
/** Styles the highlighted letters if there are any, otherwise the whole box. */
export function styleText(p: Omit<Run, 'a' | 'b'>, key = '') {
  const r = state.range, e = r && selected().find((x) => x.id === r.id);
  if (!r || e?.t !== 'text' || state.sel.length > 1) {
    // Styling the whole box wins over any part styled differently before.
    const ks = Object.keys(p) as (keyof typeof p)[];
    commit(withEls(state.sel, (q) => (q.t !== 'text' ? q : { ...q, ...p, runs: q.runs?.map((x) => { const y = { ...x }; ks.forEach((k) => delete y[k]); return y; }).filter((x) => Object.keys(x).length > 2) })), key && key + state.sel.join()); return;
  }
  commit(withEls([e.id], (q) => (q.t === 'text' ? styleRun(q, r.a, Math.min(r.b, q.text.length), p) : q)), key && key + r.id + r.a);
}
export function add(...els: El[]) {
  commit(withPage((p) => ({ ...p, els: [...p.els, ...els.map(fit)] })));
  set({ sel: els.map((e) => e.id), tool: 'select', editing: null });
}
export function remove() {
  const ids = selected().filter((e) => !e.locked).map((e) => e.id);
  if (!ids.length) { if (state.sel.length) toast('That layer is locked. Unlock it first.'); return; }
  commit(withPage((p) => ({ ...p, els: p.els.filter((e) => !ids.includes(e.id)) }))); set({ sel: [], editing: null });
}
export function copies(src: El[], d: number) {
  const g = new Map<string, string>();
  return src.map((e) => { const c = cloneEl(e, d); if (e.gid) { if (!g.has(e.gid)) g.set(e.gid, uid()); c.gid = g.get(e.gid); } c.locked = false; c.held = undefined; return c; });
}
export function group(on: boolean) { const gid = on ? uid() : undefined; patch({ gid }); }
export function order(dir: 'up' | 'down' | 'top' | 'bottom') {
  commit(withPage((p) => {
    const ids = state.sel, els = [...p.els];
    if (dir === 'top') return { ...p, els: [...els.filter((e) => !ids.includes(e.id)), ...els.filter((e) => ids.includes(e.id))] };
    if (dir === 'bottom') return { ...p, els: [...els.filter((e) => ids.includes(e.id)), ...els.filter((e) => !ids.includes(e.id))] };
    const idx = els.map((_, i) => i); if (dir === 'up') idx.reverse();
    const step = dir === 'up' ? 1 : -1;
    for (const i of idx) { const j = i + step; if (ids.includes(els[i].id) && els[j] && !ids.includes(els[j].id)) [els[i], els[j]] = [els[j], els[i]]; }
    return { ...p, els };
  }));
}
/** Selecting one member of a group selects the group. */
export function pick(id: string, more = false) {
  const els = curPage().els, e = els.find((x) => x.id === id), ids = e?.gid ? els.filter((x) => x.gid === e.gid).map((x) => x.id) : [id];
  const has = state.sel.includes(id);
  set({ sel: more ? (has ? state.sel.filter((i) => !ids.includes(i)) : [...state.sel, ...ids]) : has ? state.sel : ids });
}
export function addPage(copy = false) {
  const p = curPage(), np = copy ? { ...p, id: uid(), els: copies(p.els, 0) } : mkPage(p.bg), d = state.doc!;
  commit({ ...d, pages: [...d.pages.slice(0, state.page + 1), np, ...d.pages.slice(state.page + 1)] });
  set({ page: state.page + 1, sel: [], editing: null });
}

// ── Opening, importing
export async function boot() {
  const [assets, brands, fonts] = await Promise.all([db.all('assets'), db.all('brands'), db.all('fonts')]);
  set({ assets: new Map(assets.map((a) => [a.id, a])), brands });
  await Promise.all(fonts.map((f) => addCustomFont(f.family, f.url).catch(() => {})));
  void navigator.storage?.persist?.();
}
export const mediaIds = (d: Doc) => [...d.pages.flatMap((p) => p.els.flatMap((e) => (e.t === 'img' && e.clip ? [e.clip.id] : []))), ...(d.music ? [d.music.id] : [])];
export async function openDoc(doc: Doc, isNew = false) {
  await flush();
  await loadFonts(docFonts(doc.pages));
  doc = { ...doc, pages: doc.pages.map((p) => ({ ...p, els: p.els.map(fit) })) };
  if (isNew) { await db.put('docs', doc); }
  await loadMedia(mediaIds(doc));
  lastSnap = Date.now();
  set({ doc, page: 0, sel: [], past: [], future: [], editing: null, tool: 'select', saved: 'saved' });
  location.hash = doc.id;
}
export async function closeDoc() {
  const d = state.doc, changed = state.past.length;
  await flush();
  if (d && changed) await db.snapshot(d);
  set({ doc: null, sel: [], editing: null }); location.hash = '';
}
export const readFile = (f: Blob) => read(f);
const read = (f: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
export async function addAsset(url: string, name: string, clip?: db.Asset['clip']): Promise<db.Asset> {
  const i = new Image(); i.src = url; await i.decode();
  const a: db.Asset = { id: uid(), name, url, w: i.naturalWidth || 800, h: i.naturalHeight || 800, added: Date.now(), clip };
  await db.put('assets', a);
  set({ assets: new Map(state.assets).set(a.id, a) });
  return a;
}
/** Pictures, videos and music all come in through here. */
export async function importImages(list: Iterable<File>, place = false, at?: { x: number; y: number }) {
  for (const f of list) {
    try {
      if (f.type.startsWith('image/')) { const a = await addAsset(await read(f), f.name); if (place) placeAsset(a, at); }
      else if (f.type.startsWith('video/')) { const { media, poster } = await readMedia(f), a = await addAsset(poster!, f.name, { id: media.id, dur: media.dur }); if (place) placeAsset(a, at); }
      else if (f.type.startsWith('audio/') && state.doc) { const { media } = await readMedia(f); commit({ ...state.doc, music: { id: media.id, name: f.name.replace(/\.\w+$/, ''), vol: 0.8, from: 0 } }); toast('Music added. It plays in Present and in video exports.'); }
      else toast(`${f.name} isn’t a picture, video or sound Offcut can open.`);
    } catch (e) { toast(`Couldn’t open ${f.name}. ${e instanceof DOMException ? '' : (e as Error).message}`.trim()); }
  }
}
const isFrame = (e: El): e is ImgEl => e.t === 'img' && !e.locked && !e.hidden && (!e.src || !!e.cell || !!e.slot);
/** Puts a picture into a frame that's already on the page, keeping the frame's shape and place. */
export const intoFrame = (id: string, a: db.Asset) => commit(withEls([id], (e) => (e.t !== 'img' ? e : { ...e, src: a.id, iw: a.w, ih: a.h, px: 0.5, py: 0.5, zoom: 1, clip: a.clip && { id: a.clip.id, a: 0, b: a.clip.dur } })));
export function placeAsset(a: db.Asset, at?: { x: number; y: number }) {
  if (a.clip) void loadMedia([a.clip.id]);
  const els = curPage().els, picked = els.filter((e) => state.sel.includes(e.id)), empty = (e: El) => isFrame(e) && !e.src;
  const inside = (e: El) => { const r = (-e.rot * Math.PI) / 180, x = at!.x - e.x - e.w / 2, y = at!.y - e.y - e.h / 2; return Math.abs(x * Math.cos(r) - y * Math.sin(r)) < e.w / 2 && Math.abs(x * Math.sin(r) + y * Math.cos(r)) < e.h / 2; };
  // Dropped on a frame: fill that one. Otherwise the selected frame, then the first empty one.
  const frame = at ? [...els].reverse().find((e) => isFrame(e) && inside(e)) : (picked.find((e) => isFrame(e) && (!e.src || e.slot)) ?? els.find(empty));
  if (frame) { intoFrame(frame.id, a); set({ sel: [frame.id] }); return; }
  const d = state.doc!, w = Math.min(d.w * 0.6, (d.h * 0.6 * a.w) / a.h), h = (w * a.h) / a.w, c = at ?? { x: d.w / 2, y: d.h / 2 };
  add({ ...mkImg(a.id, a.w, a.h, c.x - w / 2, c.y - h / 2, w), name: a.name.replace(/\.\w+$/, ''), ...(a.clip ? { clip: { id: a.clip.id, a: 0, b: a.clip.dur } } : {}) });
}
export async function importFont(f: File) {
  const family = f.name.replace(/\.\w+$/, '').replace(/[^\p{L}\p{N} -]/gu, ' ').trim();
  try { const url = await read(f); await addCustomFont(family, url); await db.put('fonts', { family, url }); set({ fontsTick: state.fontsTick + 1 }); return family; }
  catch { toast(`${f.name} isn’t a font this browser can use.`); }
}
/** A project file is plain JSON with its images inside, so a design can be backed up or handed over. */
async function belongings(docs: Doc[]) {
  const media = (await Promise.all([...new Set(docs.flatMap(mediaIds))].map(async (i) => { const m = await getMedia(i); return m && { id: m.id, name: m.name, dur: m.dur, url: await read(m.blob) }; }))).filter(Boolean);
  const ids = new Set(docs.flatMap((d) => d.pages.flatMap((p) => p.els.flatMap((e) => (e.t === 'img' ? [e.src] : [])))));
  return { assets: [...ids].map((i) => state.assets.get(i)).filter(Boolean), media };
}
const pack = (o: object) => new Blob([JSON.stringify({ offcut: 1, ...o })], { type: 'application/json' });
export const projectFile = async (doc: Doc) => pack({ doc, ...(await belongings([doc])) });
/** Templates travel with their uploaded fonts too, so they look the same on another computer. */
export async function templatesFile(templates: Doc[]) {
  const used = new Set(templates.flatMap((d) => [...docFonts(d.pages)]));
  return pack({ templates, fonts: (await db.all('fonts')).filter((f) => used.has(f.family)), ...(await belongings(templates)) });
}
const isDoc = (d: Doc) => d?.w > 0 && d.h > 0 && d.pages?.length > 0 && d.pages.every((p) => Array.isArray(p.els));
async function unpack(j: { assets?: db.Asset[]; media?: { id: string; name: string; dur: number; url: string }[] }) {
  for (const a of j.assets ?? []) if (/^data:image\//.test(a.url) && !state.assets.has(a.id)) { await db.put('assets', a); set({ assets: new Map(state.assets).set(a.id, a) }); }
  for (const m of j.media ?? []) if (/^data:(video|audio)\//.test(m.url) && !(await getMedia(String(m.id)))) { const blob = await (await fetch(m.url)).blob(); await putMedia({ id: String(m.id), name: String(m.name), dur: Number(m.dur) || 1, kind: blob.type.startsWith('audio/') ? 'audio' : 'video', blob }); }
}
export const holdsTemplates = async (f: File) => (await f.slice(0, 60).text()).includes('"templates"');
/** Adds templates from a backup, or any project file as one. Never replaces a design or template already here. */
export async function importTemplates(f: File): Promise<number | undefined> {
  try {
    const j = JSON.parse(await f.text()), list: Doc[] = Array.isArray(j.templates) ? j.templates : [j.doc];
    if (j.offcut !== 1 || !list.length || !list.every(isDoc)) throw 0;
    await unpack(j);
    for (const { family, url } of (j.fonts ?? []) as db.FontFile[]) if (/^data:[\w/+.-]*;base64,/.test(url) && !customFonts.includes(String(family))) { try { await addCustomFont(String(family), url); await db.put('fonts', { family: String(family), url }); } catch { toast(`The font ${family} in that file couldn’t be read.`); } }
    let n = 0;
    for (const d of list) {
      const id = String(d.id), here = await db.get('docs', id);
      if (here?.tpl && !here.trashed && here.updated === d.updated && here.name === d.name) continue;
      await db.put('docs', { ...d, id: here ? uid() : id, name: String(d.name ?? 'Imported template'), updated: Number(d.updated) || Date.now(), tpl: true, prev: undefined, from: undefined, trashed: undefined }); n++;
    }
    toast(n ? `${n} template${n > 1 ? 's' : ''} added.` : 'You already have everything in that file.');
    return n;
  } catch (e) { toast(e instanceof DOMException ? 'Couldn’t save those templates. Free up some space on this device and try again.' : `${f.name} isn’t an Offcut file.`); }
}
/** Stores a copy of the open design as a template. The design keeps a link to it, so it can be updated later. */
export async function saveTemplate(name: string, slots: Set<string>, hold: boolean, into?: string) {
  const id = into ?? uid(), old = into ? await db.get('docs', into) : undefined, each = (d: Doc, f: (e: El) => El): Doc => ({ ...d, pages: d.pages.map((p) => ({ ...p, els: p.els.map(f) })) }), free = (e: El): El => (e.held ? { ...e, held: undefined, locked: undefined } : e);
  const mark = (d: Doc): Doc => ({ ...each(d, (e) => (canSlot(e) && !e.hidden && !!e.slot !== slots.has(e.id) ? { ...(slots.has(e.id) ? free(e) : e), slot: slots.has(e.id) || undefined } : e)), from: id });
  const doc = mark(state.doc!);
  if (old) { for (const v of await db.versionsOf(id)) await db.del('versions', v.id); await db.snapshot(old, 'Before an update'); }
  await db.put('docs', { ...each(doc, free), id, name, tpl: true, hold: (hold && slots.size > 0) || undefined, prev: !!old || undefined, from: undefined, folder: old?.folder, trashed: undefined, updated: Date.now() });
  // Undo must not lose the link or the placeholders, so the whole history gets them.
  set({ doc, past: state.past.map(mark), future: state.future.map(mark) }); queue();
}
/** Swaps a template with the version before its last update. Doing it twice brings the update back. */
export async function swapTemplate(id: string) {
  const t = await db.get('docs', id), v = (await db.versionsOf(id))[0]; if (!t || !v) throw new Error('No earlier version');
  await db.snapshot(t, 'Before an update'); await db.put('docs', { ...v.data, name: t.name, folder: t.folder, prev: true, updated: Date.now() }); await db.del('versions', v.id);
}
/** Opens a fresh copy. The template itself is never opened, so it can't be changed by accident. */
export function useTemplate(t: Doc) {
  const ready = (e: El): El => (e.slot ? (e.t === 'text' && !(e.fit?.now === e.size && e.fit.w === e.w) ? { ...e, fit: { size: e.size, h: textHeight(e), w: e.w, now: e.size } } : e) : t.hold && !e.locked ? { ...e, locked: true, held: true } : e);
  const c = structuredClone(t);
  return loadFonts(docFonts(c.pages)).then(() => openDoc({ ...c, pages: c.pages.map((p) => ({ ...p, els: p.els.map(ready) })), id: uid(), tpl: undefined, hold: undefined, prev: undefined, folder: undefined, from: t.id, updated: Date.now(), name: `${t.name}, ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` }, true));
}
export const freeLayout = () => { const d = state.doc!; commit({ ...d, pages: d.pages.map((p) => ({ ...p, els: p.els.map((e) => (e.held ? { ...e, held: undefined, locked: undefined } : e)) })) }); };
export async function importProject(f: File): Promise<Doc | undefined> {
  try {
    const j = JSON.parse(await f.text());
    if (j.offcut !== 1 || !isDoc(j.doc)) throw 0;
    await unpack(j);
    return { ...j.doc, id: uid(), name: String(j.doc.name ?? 'Imported design'), updated: Date.now(), trashed: undefined, tpl: undefined, hold: undefined, prev: undefined, from: undefined };
  } catch { toast(`${f.name} isn’t an Offcut project file.`); }
}
