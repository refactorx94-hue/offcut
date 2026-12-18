import { useEffect, useRef, useState } from 'react';
import { MAX_BYTES, SHARED_CATS, checkShared, slugOf, type Entry, type Shared } from '../core/community';
import { loadImage } from '../core/cutout';
import { download } from '../core/export';
import { customFonts } from '../core/fonts';
import type { Doc } from '../core/model';
import { docFonts } from '../core/render';
import mit from '../../LICENSE?raw';
import { asset, importProject, openDoc, toast, useStore } from './store';
import { Modal, Thumb } from './ui';

const REPO = import.meta.env.VITE_REPO as string, HUB = `https://github.com/${REPO}`;

/** Redraws a picture before it is shared: smaller, and without the place and camera details photos can carry. */
async function plainPicture(url: string) {
  const i = await loadImage(url), k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
  c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height);
  return { url: c.toDataURL('image/webp', 0.86), w: c.width, h: c.height };
}
async function sharedFile(doc: Doc, name: string, by: string, cat: string): Promise<Blob> {
  const ids = [...new Set(doc.pages.flatMap((p) => p.els.flatMap((e) => (e.t === 'img' && e.src && asset(e.src) ? [e.src] : []))))];
  const assets = await Promise.all(ids.map(async (id) => ({ id, name: 'picture', ...(await plainPicture(asset(id)!)) })));
  // Layers named after a file could give away something private, so pictures lose their names.
  const pages = doc.pages.map((p) => ({ ...p, els: p.els.filter((e) => !e.hidden).map((e) => (e.t === 'img' ? { ...e, name: undefined, src: ids.includes(e.src) ? e.src : '' } : e)) }));
  const clean = checkShared({ offcut: 1, licence: 'MIT', agreed: new Date().toISOString().slice(0, 10), by: by.trim() || 'Anonymous', cat, doc: { ...doc, name: name.trim(), pages }, assets });
  const b = new Blob([JSON.stringify(clean)], { type: 'application/json' });
  if (b.size > MAX_BYTES) throw new Error('This design is over 3 MB. Use fewer or smaller photos, then try again.');
  return b;
}
export function ShareDialog({ onClose }: { onClose: () => void }) {
  const doc = useStore((s) => s.doc)!, [name, setName] = useState(doc.name), [by, setBy] = useState(''), [cat, setCat] = useState(SHARED_CATS[0]), [agreed, setAgreed] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [file, setFile] = useState('');
  const own = [...docFonts(doc.pages)].filter((f) => customFonts.includes(f)), plays = !!doc.music || doc.pages.some((p) => p.els.some((e) => e.t === 'img' && e.clip));
  const make = async () => {
    setBusy(true); setErr('');
    try { const b = await sharedFile(doc, name, by, cat), n = `${slugOf(name)}.offcut`; download(b, n); setFile(n); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  if (file) return <Modal title="One step left" onClose={onClose}><p><b>{file}</b> is in your downloads. Drop it on the GitHub page, then choose <b>Propose changes</b>.</p>
    <p className="sub">GitHub needs a free account. Your GitHub name and the file will be public. Someone looks at each template before it appears in Offcut.</p>
    <div className="row">{REPO && <a className="main-btn" href={`${HUB}/upload/main/community`} target="_blank" rel="noreferrer">Open GitHub</a>}<button className="line-btn" onClick={onClose}>Done</button></div></Modal>;
  return <Modal title="Share as a template" onClose={onClose}><form className="stack" onSubmit={(e) => { e.preventDefault(); void make(); }}>
    <p className="sub">Give this design to everyone who uses Offcut. Every word and picture on its pages becomes public, so take out anything private first. Speaker notes and hidden layers stay with you.</p>
    <label className="field"><span>Template name</span><input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></label>
    <label className="field"><span>Credit to show (optional)</span><input maxLength={60} value={by} placeholder="Anonymous" onChange={(e) => setBy(e.target.value)} /></label>
    <label className="field"><span>Where it belongs</span><select value={cat} onChange={(e) => setCat(e.target.value)}>{SHARED_CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
    {plays && <p className="sub">Music and video can’t be shared. Videos become still pictures.</p>}
    {own.length > 0 && <p className="err" role="alert">This design uses a font you uploaded ({own.join(', ')}). Other people won’t have it. Switch to a built-in font first.</p>}
    <details className="licence"><summary>Read the MIT licence</summary><pre>{mit}</pre></details>
    <label className="check"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>I made this, or have the right to share it, and I release it under the MIT licence. Anyone may use, change and sell it.</span></label>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="main-btn" disabled={!agreed || busy || own.length > 0}>{busy ? 'Preparing…' : 'Save the template file'}</button></form></Modal>;
}

const opened = new Map<string, Promise<Shared>>();
const fetchOne = (id: string) => { if (!opened.has(id)) { const p = fetch(`./community/${id}.json`).then((r) => { if (!r.ok) throw 0; return r.json() as Promise<Shared>; }); p.catch(() => opened.delete(id)); opened.set(id, p); } return opened.get(id)!; };
function Tile({ e }: { e: Entry }) {
  const r = useRef<HTMLButtonElement>(null), [s, setS] = useState<Shared | null>(null), [gone, setGone] = useState(false);
  useEffect(() => { const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { io.disconnect(); fetchOne(e.id).then(setS, () => setGone(true)); } }, { rootMargin: '300px' }); io.observe(r.current!); return () => io.disconnect(); }, [e.id]);
  const open = async () => { try { const d = await importProject(new File([JSON.stringify(await fetchOne(e.id))], e.name)); if (d) await openDoc(d, true); } catch { toast('Couldn’t load that template. Check your connection and try again.'); } };
  return <button ref={r} className="tile" data-shared={e.id} onClick={() => void open()}>{s ? <Thumb doc={s.doc} page={s.doc.pages[0]} pics={(id) => s.assets.find((a) => a.id === id)?.url} /> : <span className="await" style={{ aspectRatio: `${e.w} / ${e.h}` }}>{gone ? 'Needs a connection' : ''}</span>}<span>{e.name}</span><i>{e.cat}, by {e.by}</i></button>;
}
export function Community() {
  const [all, setAll] = useState<Entry[] | null>(null), [n, setN] = useState(20);
  useEffect(() => { void fetch('./community.json').then((r) => r.json()).then(setAll, () => setAll([])); }, []);
  if (!all) return null;
  return <section><div className="sec-head"><h2>Shared by people like you</h2>{REPO && <a className="text-btn" href={HUB} target="_blank" rel="noreferrer">Help improve Offcut</a>}</div>
    {all.length ? <div className="samples">{all.slice(0, n).map((e) => <Tile key={e.id} e={e} />)}</div> : <p className="sub">Nobody has shared a template yet. To be the first, open one of your designs, choose Export, then “Share as a template”.</p>}
    {all.length > n && <button className="line-btn" onClick={() => setN(n + 20)}>Show more</button>}</section>;
}
