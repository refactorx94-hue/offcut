import { useEffect, useRef, useState } from 'react';
import { Check as Ok, TriangleAlert } from 'lucide-react';
import { SIZES, type ImgEl } from '../core/model';
import { resizeDoc, resizePage } from '../core/resize';
import { addBleed, canvasBlob, download, pdfDpi, pdfFile, preflight, softProof, svgFile, toCanvas } from '../core/export';
import { applyMask, floodMask, loadImage, pixels, type Mask, type Seed } from '../core/cutout';
import { gifFile, hasSound, pageSecs, videoFile, videoType } from '../core/motion';
import * as db from '../core/db';
import { S, addAsset, asset, commit, openDoc, projectFile, saveNow, set, toast, useStore, withEls } from './store';
import { Modal, Seg, Slide, Thumb } from './ui';

type Fmt = 'png' | 'jpg' | 'svg' | 'pdf' | 'video' | 'gif' | 'project';
export function ExportDialog({ onClose, onShare }: { onClose: () => void; onShare: () => void }) {
  const doc = useStore((s) => s.doc)!, cur = useStore((s) => s.page), [fmt, setFmt] = useState<Fmt>(doc.music || doc.pages.some((p) => p.els.some((e) => e.t === 'img' && e.clip)) ? 'video' : doc.mm ? 'pdf' : 'png'), [scale, setScale] = useState(2), [clear, setClear] = useState(false), [every, setEvery] = useState(false);
  const [secs, setSecs] = useState(4), [prog, setProg] = useState(0), moves = fmt === 'video' || fmt === 'gif', still = !doc.pages.some((p) => p.els.some((e) => (e.anim && e.anim !== 'none') || (e.t === 'img' && e.clip))), loud = hasSound(doc), length = Math.round(doc.pages.reduce((t, p) => t + pageSecs(p, secs), 0));
  const [print, setPrint] = useState(!!doc.mm), [proof, setProof] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), img = useRef<HTMLDivElement>(null);
  const checks = fmt === 'pdf' && print ? preflight(doc) : [], bleed = print ? 3 : 0, dpi = pdfDpi(doc, 300, bleed), name = doc.name.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'design', many = doc.pages.length > 1;
  useEffect(() => {
    if (!proof) { img.current?.replaceChildren(); return; }
    let on = true; void toCanvas(doc, doc.pages[cur], asset, Math.min(1, 700 / Math.max(doc.w, doc.h)), { white: true }).then((c) => on && img.current?.replaceChildren(softProof(c)));
    return () => { on = false; };
  }, [proof, doc, cur]);
  const build = async (): Promise<[Blob, string][]> => {
    if (fmt === 'project') return [[await projectFile(doc), `${name}.offcut`]];
    if (fmt === 'pdf') return [[await pdfFile(doc, doc.pages, asset, { cmyk: print, bleedMm: bleed, marks: print, dpi: 300 }), `${name}${print ? ' print' : ''}.pdf`]];
    if (fmt === 'gif') return [[await gifFile(doc, asset, secs, setProg), `${name}.gif`]];
    if (fmt === 'video') { const v = await videoFile(doc, asset, secs, setProg); return [[v.blob, `${name}.${v.ext}`]]; }
    const out: [Blob, string][] = [];
    for (const i of every ? doc.pages.keys() : [cur]) {
      const p = doc.pages[i], n = `${name}${every ? ` ${i + 1}` : ''}`;
      if (fmt === 'svg') out.push([new Blob([await svgFile(doc, p, asset, { transparent: clear })], { type: 'image/svg+xml' }), `${n}.svg`]);
      else out.push([await canvasBlob(await toCanvas(doc, p, asset, scale, { transparent: fmt === 'png' && clear, white: fmt === 'jpg' }), fmt === 'png' ? 'image/png' : 'image/jpeg'), `${n}.${fmt}`]);
    }
    return out;
  };
  const go = async (share = false) => {
    setBusy(true); setErr(''); setProg(0);
    try {
      const files = await build();
      if (share) await navigator.share({ files: files.map(([b, n]) => new File([b], n, { type: b.type })), title: doc.name });
      else { files.forEach(([b, n]) => download(b, n)); toast(files.length > 1 ? `${files.length} files downloaded.` : `${files[0][1]} downloaded.`); onClose(); }
    } catch (e) { if ((e as Error).name !== 'AbortError') setErr((e as Error).message || 'The export failed. Try a smaller size.'); }
    setBusy(false);
  };
  const what: Record<Fmt, string> = { png: 'Sharp edges, good for screens. Can have a clear background.', jpg: 'Small files, good for photos.', svg: 'True vector: scales to any size and opens in other drawing apps.', pdf: 'One file with every page.', video: 'Plays your animations, one page after another. Recording takes as long as the video.', gif: 'A short loop that plays anywhere, without sound. Smaller and softer than video.', project: 'The whole editable design with its images, to back up or pass on.' };
  return <Modal title="Export" onClose={onClose} wide>
    <div className="export"><div className="export-view"><Thumb doc={doc} page={doc.pages[cur]} /><div className="proof" ref={img} /></div><div className="export-opts">
      <div className="chips" role="group" aria-label="Format">{([['png', 'PNG'], ['jpg', 'JPG'], ['svg', 'SVG'], ['pdf', 'PDF'], ['video', 'Video'], ['gif', 'GIF'], ['project', 'Project']] as [Fmt, string][]).map(([f, n]) => <button key={f} aria-pressed={f === fmt} disabled={busy} onClick={() => { setFmt(f); setProof(false); }}>{n}</button>)}</div>
      <p className="sub">{what[fmt]}</p>
      {(fmt === 'png' || fmt === 'jpg') && <Slide label="Size" min={0.5} max={4} step={0.5} value={scale} show={`${Math.round(doc.w * scale)} × ${Math.round(doc.h * scale)}`} onChange={setScale} />}
      {(fmt === 'png' || fmt === 'svg') && <label className="check"><input type="checkbox" checked={clear} onChange={(e) => setClear(e.target.checked)} /> Clear background</label>}
      {moves && <><Slide label="Seconds on each page" min={1} max={15} value={secs} show={`${secs} s`} onChange={setSecs} /><p className="sub">{length} seconds in all{length > secs * doc.pages.length ? ', because video clips play to their end' : ''}. {fmt === 'gif' ? (loud ? 'A GIF can’t hold sound, so music and voices are left out.' : '') : loud ? 'Includes sound.' : 'No sound.'}</p>{still && <p className="sub">Nothing moves yet, so this will be a still picture. <button className="text-btn" onClick={() => commit({ ...doc, pages: doc.pages.map((p) => ({ ...p, els: p.els.map((e) => ({ ...e, anim: 'rise' as const })) })) })}>Make the layers rise in</button></p>}
        {fmt === 'video' && !videoType(loud) && <p className="err" role="alert">This browser can’t record video. Try GIF instead.</p>}{fmt === 'video' && busy && <p className="sub">Keep this tab in front while it records.</p>}</>}
      {many && !moves && fmt !== 'pdf' && fmt !== 'project' && <label className="check"><input type="checkbox" checked={every} onChange={(e) => setEvery(e.target.checked)} /> All {doc.pages.length} pages</label>}
      {fmt === 'pdf' && <><Seg label="PDF type" value={print ? 'print' : 'screen'} onChange={(v) => { setPrint(v === 'print'); setProof(false); }} options={[['screen', 'For screens'], ['print', 'For a print shop']]} />
        {print && <><p className="sub">CMYK inks, {dpi} dpi, 3 mm bleed and crop marks.</p>
          <ul className="checks">{checks.map((c, i) => <li key={i} className={c.ok ? 'ok' : ''}>{c.ok ? <Ok size={16} /> : <TriangleAlert size={16} />}<div><b>{c.title}</b><span>{c.note}</span>
            {c.ids && (c.title.startsWith('Artwork') ? <button className="text-btn" onClick={() => commit(addBleed(doc))}>Stretch it for me</button> : <button className="text-btn" onClick={() => { set({ page: c.page!, sel: c.ids! }); onClose(); }}>Show me</button>)}</div></li>)}</ul>
          <label className="check"><input type="checkbox" checked={proof} onChange={(e) => setProof(e.target.checked)} /> Preview how the inks may look</label>{proof && <p className="sub">An estimate. Bright blues, greens and pinks lose the most. Your printer’s own proof is the final word.</p>}</>}</>}
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="main-btn" disabled={busy} onClick={() => void go()}>{busy ? (moves ? `Recording ${Math.round(prog * 100)}%` : 'Cutting…') : 'Download'}</button>{'share' in navigator && 'canShare' in navigator && fmt !== 'project' && <button className="line-btn" disabled={busy} onClick={() => void go(true)}>Share</button>}</div>
      <p className="sub">Happy for others to build on this design? <button className="text-btn" disabled={busy} onClick={onShare}>Share as a template</button></p>
    </div></div></Modal>;
}

export function ResizeDialog({ onClose }: { onClose: () => void }) {
  const doc = useStore((s) => s.doc)!, cur = useStore((s) => s.page), [on, setOn] = useState<string[]>([]), page = doc.pages[cur];
  const [own, setOwn] = useState({ w: 1200, h: 628 }), list = [...SIZES.filter((s) => s.w !== doc.w || s.h !== doc.h), { id: 'own', name: 'Your size', ...own, mm: 0, group: '' }];
  const [prev] = useState(() => new Map(SIZES.map((s) => [s.id, resizePage(page, doc.w, doc.h, s.w, s.h)])));
  const ownPage = own.w > 0 && own.h > 0 ? resizePage(page, doc.w, doc.h, own.w, own.h) : page;
  const go = async (here: boolean) => {
    const picks = list.filter((s) => on.includes(s.id));
    if (here) { const s = picks[0], r = resizeDoc(doc, s.w, s.h, s.mm, doc.name); commit({ ...r, id: doc.id }); set({ sel: [] }); onClose(); return; }
    await saveNow();
    const made = picks.map((s) => resizeDoc(doc, s.w, s.h, s.mm, `${doc.name}, ${s.name.toLowerCase()}`));
    for (const d of made) await db.put('docs', d);
    onClose();
    if (made.length === 1) await openDoc(made[0]); else toast(`${made.length} new designs are waiting on your home screen.`);
  };
  return <Modal title="Cut to other sizes" onClose={onClose} wide><p className="sub">Pick one or several. These previews are your design, already laid out again.</p>
    <div className="sizes">{list.map((s) => <button key={s.id} aria-pressed={on.includes(s.id)} onClick={() => setOn(on.includes(s.id) ? on.filter((x) => x !== s.id) : [...on, s.id])}><span className="size-box"><Thumb doc={s} page={s.id === 'own' ? ownPage : prev.get(s.id)!} box={104} /></span><b>{s.name}</b><i>{s.w} × {s.h}</i></button>)}</div>
    <div className="row own"><label className="field"><span>Your width</span><input type="number" min={16} max={8000} value={own.w} onChange={(e) => setOwn({ ...own, w: Math.min(8000, +e.target.value) })} /></label><label className="field"><span>Your height</span><input type="number" min={16} max={8000} value={own.h} onChange={(e) => setOwn({ ...own, h: Math.min(8000, +e.target.value) })} /></label></div>
    <div className="row end"><button className="line-btn" disabled={on.length !== 1} onClick={() => void go(true)}>Change this design</button><button className="main-btn" disabled={!on.length} onClick={() => void go(false)}>{on.length > 1 ? `Make ${on.length} copies` : 'Make a copy'}</button></div></Modal>;
}

export function CutoutDialog({ el, onClose }: { el: ImgEl; onClose: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), src = useRef<ImageData | null>(null), mask = useRef<Mask | null>(null), strokes = useRef<Map<number, number>>(new Map());
  const [tol, setTol] = useState(14), [seeds, setSeeds] = useState<Seed[]>([]), [mode, setMode] = useState<'click' | 'erase' | 'keep'>('click'), [size, setSize] = useState(40), [ready, setReady] = useState(false), [busy, setBusy] = useState(false);
  const paint = () => { const s = src.current, c = cv.current; if (!s || !c || !mask.current) return; c.width = s.width; c.height = s.height; c.getContext('2d')!.putImageData(applyMask(s, mask.current), 0, 0); };
  useEffect(() => { void loadImage(asset(el.src)!).then((i) => { src.current = pixels(i); setReady(true); }).catch(() => { toast('Couldn’t read that image.'); onClose(); }); }, []);
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => { const m = floodMask(src.current!, tol, seeds); strokes.current.forEach((v, i) => (m[i] = v)); mask.current = m; paint(); }, 60);
    return () => clearTimeout(t);
  }, [ready, tol, seeds]);
  const at = (e: { clientX: number; clientY: number }) => { const r = cv.current!.getBoundingClientRect(), s = src.current!; return { x: Math.min(s.width - 1, Math.max(0, ((e.clientX - r.left) / r.width) * s.width)), y: Math.min(s.height - 1, Math.max(0, ((e.clientY - r.top) / r.height) * s.height)), k: s.width / r.width }; };
  const brush = (e: React.PointerEvent) => {
    const s = src.current!, p = at(e), R = (size / 2) * p.k, v = mode === 'keep' ? 255 : 0;
    for (let y = Math.max(0, Math.floor(p.y - R)); y < Math.min(s.height, p.y + R); y++) for (let x = Math.max(0, Math.floor(p.x - R)); x < Math.min(s.width, p.x + R); x++) if ((x - p.x) ** 2 + (y - p.y) ** 2 < R * R) { const i = y * s.width + x; mask.current![i] = v; strokes.current.set(i, v); }
    paint();
  };
  const done = async () => {
    setBusy(true);
    const a = await addAsset(cv.current!.toDataURL('image/png'), 'cut-out.png');
    commit(withEls([el.id], (q) => ({ ...q, src: a.id, iw: a.w, ih: a.h }) as ImgEl)); onClose();
  };
  return <Modal title="Remove background" onClose={onClose} wide><div className="cutout"><div className="checker">{!ready && <p>Opening image…</p>}<canvas ref={cv} data-mode={mode} onPointerDown={(e) => { if (!mask.current) return; if (mode === 'click') { const p = at(e); setSeeds([...seeds, p]); } else { e.currentTarget.setPointerCapture(e.pointerId); brush(e); } }} onPointerMove={(e) => mode !== 'click' && e.buttons && mask.current && brush(e)} /></div>
    <div className="stack"><Slide label="Reach" min={2} max={50} value={tol} onChange={setTol} /><p className="sub">Raise it if background is left behind, lower it if the subject gets eaten. Plain backgrounds work best.</p>
      <Seg label="Tool" value={mode} onChange={setMode} options={[['click', 'Click to cut'], ['erase', 'Erase'], ['keep', 'Bring back']]} />{mode === 'click' ? <p className="sub">Click any patch that should go, like the gap inside a handle.</p> : <Slide label="Brush" min={6} max={160} value={size} onChange={setSize} />}
      <button className="line-btn" onClick={() => { strokes.current.clear(); setTol(14); setSeeds([]); }}>Start again</button><button className="main-btn" disabled={!ready || busy} onClick={() => void done()}>{busy ? 'Saving…' : 'Use this cut-out'}</button></div></div></Modal>;
}

