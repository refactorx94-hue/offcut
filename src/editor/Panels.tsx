import { useEffect, useRef, useState } from 'react';
import { Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { mkText, uid, type Brand, type Doc } from '../core/model';
import { FONTS, customFonts, loadFont, loadFonts } from '../core/fonts';
import { CATS, findTemplates, sample } from '../core/templates';
import { restyle } from '../core/remix';
import { DataPanel } from './Data';
import { Draw, Elements } from './Elements';
import { Media } from './Media';
import { FillPanel } from './Mine';
import { RemixPanel } from './Remix';
import { resizePage } from '../core/resize';
import * as db from '../core/db';
import { S, add, addAsset, commit, importFont, openDoc, placeAsset, saveNow, set, toast, useStore, withPage } from './store';
import { Color, Thumb, ago } from './ui';

export type Tab = 'fill' | 'templates' | 'remix' | 'elements' | 'draw' | 'data' | 'text' | 'images' | 'brand' | 'history';

export function Panel({ tab, onBulk }: { tab: Tab; onBulk: () => void }) {
  return <>{tab === 'fill' ? <FillPanel /> : tab === 'templates' ? <Templates /> : tab === 'remix' ? <RemixPanel /> : tab === 'data' ? <DataPanel onBulk={onBulk} /> : tab === 'elements' ? <Elements /> : tab === 'text' ? <Texts /> : tab === 'draw' ? <Draw /> : tab === 'images' ? <Media /> : tab === 'brand' ? <Brands /> : <History />}</>;
}

export function Finder({ cat, q, set: put }: { cat: string; q: string; set: (cat: string, q: string) => void }) {
  return <div className="finder"><input className="search" type="search" placeholder="Search templates" aria-label="Search templates" value={q} onChange={(e) => put(cat, e.target.value)} /><div className="chips" role="group" aria-label="Kind of template">{CATS.map((c) => <button key={c} aria-pressed={c === cat} onClick={() => put(c, q)}>{c}</button>)}</div></div>;
}
function Templates() {
  const [[cat, q], setFind] = useState(['All', '']), list = findTemplates(cat, q);
  const use = async (d: Doc) => {
    const cur = S().doc!, pages = d.pages.map((p) => resizePage(p, d.w, d.h, cur.w, cur.h));
    await loadFonts(pages.flatMap((p) => p.els.flatMap((e) => ('font' in e ? [e.font] : []))));
    const empty = !cur.pages[S().page].els.length, i = S().page;
    const fitted = d.pages.map((p) => resizePage(p, d.w, d.h, cur.w, cur.h));
    commit({ ...cur, pages: [...cur.pages.slice(0, empty ? i : i + 1), ...fitted, ...cur.pages.slice(i + 1)] });
    set({ page: empty ? i : i + 1, sel: [] });
    if (!empty) toast('Added as a new page, so your current page is untouched.');
  };
  return <><h2>Templates</h2><p className="sub">Each one re-cuts itself to fit your page size.</p><Finder cat={cat} q={q} set={(c, v) => setFind([c, v])} />
    {!list.length && <p className="sub">Nothing matches that. Try a plainer word, like “menu”, or the “All” button.</p>}
    <div className="masonry">{list.map((t) => ({ ...t, doc: sample(t) })).map((t) => <button key={t.id} className="tile" onClick={() => void use(t.doc)}><Thumb doc={t.doc} page={t.doc.pages[0]} /><span>{t.name}</span></button>)}</div></>;
}

const PAIRS: [string, string, string, string][] = [['Dela Gothic One', 'Schibsted Grotesk', 'Loud and round', 'For posters people pass quickly.'], ['DM Serif Display', 'Lora', 'Dinner at eight', 'For invitations and menus.'], ['Anton', 'Oswald', 'FINAL WEEKEND', 'For sales and sport.'], ['Syne', 'Space Mono', 'Open studio', 'For galleries and portfolios.'], ['Pacifico', 'Schibsted Grotesk', 'Fresh today', 'For cafés and market stalls.'], ['Fraunces', 'Schibsted Grotesk', 'Field notes', 'For reports and reading.']];
function Texts() {
  useEffect(() => { void loadFonts(FONTS); }, []);
  const put = (text: string, k: number, o = {}) => { const d = S().doc!, w = d.w * 0.7; add(mkText(text, (d.w - w) / 2, d.h * 0.42, w, Math.min(d.w, d.h) * k, o)); };
  const pair = async (p: (typeof PAIRS)[number]) => {
    await loadFonts([p[0], p[1]]);
    const d = S().doc!, w = d.w * 0.7, x = (d.w - w) / 2, u = Math.min(d.w, d.h);
    add(mkText(p[2], x, d.h * 0.36, w, u * 0.11, { font: p[0], lh: 1.05 }), mkText(p[3], x, d.h * 0.36 + u * 0.27, w, u * 0.04, { font: p[1], lh: 1.35 }));
  };
  return <><h2>Text</h2>
    <div className="stack"><button className="wide-btn t1" onClick={() => put('Your headline', 0.12, { bold: true })}>Add a headline</button><button className="wide-btn t2" onClick={() => put('Your subheading', 0.06, { bold: true })}>Add a subheading</button><button className="wide-btn t3" onClick={() => put('Write something here', 0.035, { lh: 1.4 })}>Add body text</button></div>
    <h3>Font pairs</h3><div className="stack">{PAIRS.map((p) => <button key={p[0]} className="pair" onClick={() => void pair(p)}><b style={{ fontFamily: `"${p[0]}"` }}>{p[2]}</b><span style={{ fontFamily: `"${p[1]}"` }}>{p[3]}</span></button>)}</div>
    <FontUpload /></>;
}
function FontUpload({ onFont }: { onFont?: (f: string) => void }) {
  const r = useRef<HTMLInputElement>(null);
  return <><button className="line-btn" onClick={() => r.current!.click()}><Upload size={15} /> Upload a font</button><input ref={r} type="file" hidden accept=".ttf,.otf,.woff,.woff2" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { const n = await importFont(f); if (n) { toast(`${n} is ready to use.`); onFont?.(n); } } }} /></>;
}

/** Swaps a design's colours for the kit's, dark to dark and light to light, and keeps text readable. */
export const applyBrand = (doc: Doc, b: Brand): Doc => ({ ...doc, pages: restyle(doc.pages, b.colors, b.head, b.body) });
function Brands() {
  const brands = useStore((s) => s.brands), [id, setId] = useState(brands[0]?.id), b = brands.find((x) => x.id === id) ?? brands[0], assets = useStore((s) => s.assets), r = useRef<HTMLInputElement>(null);
  useStore((s) => s.fontsTick);
  const save = (n: Brand) => { void db.put('brands', n); const list = S().brands; set({ brands: list.some((x) => x.id === n.id) ? list.map((x) => (x.id === n.id ? n : x)) : [...list, n] }); setId(n.id); };
  const fresh = () => save({ id: uid(), name: `Brand ${brands.length + 1}`, colors: ['#14201c', '#2546c7', '#f27ba5', '#ffd9c2'], head: 'Dela Gothic One', body: 'Schibsted Grotesk' });
  const logo = b?.logo ? assets.get(b.logo) : undefined;
  if (!b) return <><h2>Brand kit</h2><p className="sub">Save your colours, fonts and logo once, then apply them to any design. Make as many kits as you like.</p><button className="main-btn" onClick={fresh}><Plus size={17} /> Make a brand kit</button></>;
  const font = (k: 'head' | 'body', label: string) => <label className="field"><span>{label}</span><select value={b[k]} onChange={(e) => save({ ...b, [k]: e.target.value })}>{[...FONTS, ...customFonts].map((f) => <option key={f}>{f}</option>)}</select></label>;
  return <><h2>Brand kit</h2>
    <div className="row"><select aria-label="Brand kit" value={b.id} onChange={(e) => setId(e.target.value)}>{brands.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><button className="icon" aria-label="New brand kit" onClick={fresh}><Plus size={17} /></button><button className="icon" aria-label="Delete this kit" onClick={() => { void db.del('brands', b.id); set({ brands: brands.filter((x) => x.id !== b.id) }); }}><Trash2 size={16} /></button></div>
    <label className="field"><span>Name</span><input value={b.name} onChange={(e) => save({ ...b, name: e.target.value })} /></label>
    <h3>Colours</h3>{b.colors.map((c, i) => <div className="row" key={i}><Color label={`Colour ${i + 1}`} value={c} onChange={(v) => save({ ...b, colors: b.colors.map((x, k) => (k === i ? v : x)) })} />{b.colors.length > 2 && <button className="icon" aria-label={`Remove colour ${i + 1}`} onClick={() => save({ ...b, colors: b.colors.filter((_, k) => k !== i) })}><Trash2 size={15} /></button>}</div>)}
    {b.colors.length < 8 && <button className="line-btn" onClick={() => save({ ...b, colors: [...b.colors, '#7fb069'] })}><Plus size={15} /> Add a colour</button>}
    <h3>Fonts</h3>{font('head', 'Headlines')}{font('body', 'Everything else')}<FontUpload />
    <h3>Logo</h3>{logo && <button className="logo-tile" onClick={() => placeAsset(logo)} title="Place on page"><img src={logo.url} alt="Brand logo" /></button>}
    <button className="line-btn" onClick={() => r.current!.click()}><Upload size={15} /> {logo ? 'Replace logo' : 'Upload logo'}</button>
    <input ref={r} type="file" hidden accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; const rd = new FileReader(); rd.onload = () => void addAsset(rd.result as string, f.name).then((a) => save({ ...b, logo: a.id })).catch(() => toast('Couldn’t read that image.')); rd.readAsDataURL(f); }} />
    <button className="main-btn" onClick={async () => { await Promise.all([loadFont(b.head), loadFont(b.body)]); const d = applyBrand(S().doc!, b); commit(d); set({ doc: withPage((p) => p, d), fontsTick: S().fontsTick + 1 }); toast('Brand applied. Undo brings the old colours back.'); }}>Apply to this design</button></>;
}

function History() {
  const doc = useStore((s) => s.doc)!, saved = useStore((s) => s.saved), [list, setList] = useState<db.Version[]>([]), [label, setLabel] = useState('');
  const load = () => void db.versionsOf(doc.id).then(setList);
  useEffect(load, [doc.id, saved]);
  return <><h2>Versions</h2><p className="sub">Offcut keeps a copy every two minutes while you work. Name one to keep it for good.</p>
    <form className="row" onSubmit={async (e) => { e.preventDefault(); await saveNow(); await db.snapshot(S().doc!, label.trim() || 'Saved version'); setLabel(''); load(); }}><input aria-label="Version name" placeholder="Name this version" value={label} onChange={(e) => setLabel(e.target.value)} /><button className="line-btn">Save</button></form>
    <ul className="versions">{list.map((v) => <li key={v.id}><Thumb doc={v.data} page={v.data.pages[0]} /><div><b>{v.label || 'Automatic copy'}</b><span>{ago(v.at)}</span></div><button className="line-btn" onClick={async () => { await saveNow(); await db.snapshot(S().doc!, `Before restoring ${ago(v.at).toLowerCase()}`); await openDoc({ ...v.data, updated: Date.now() }, true); load(); toast('Restored. The version you had is saved here too.'); }}><RotateCcw size={14} /> Restore</button></li>)}</ul>
    {!list.length && <p className="sub">No versions yet. The first is kept once you make changes.</p>}</>;
}
