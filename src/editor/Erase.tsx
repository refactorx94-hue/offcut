import { useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';
import type { ImgEl } from '../core/model';
import { loadImage, pixels } from '../core/cutout';
import { inpaint } from '../core/inpaint';
import { addAsset, asset, commit, toast, withEls } from './store';
import { Modal, Slide } from './ui';

export function EraseDialog({ el, onClose }: { el: ImgEl; onClose: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null), img = useRef<ImageData | null>(null), mask = useRef(new Uint8Array(0)), last = useRef<{ x: number; y: number } | null>(null), alive = useRef(true);
  const [size, setSize] = useState(46), [marked, setMarked] = useState(false), [past, setPast] = useState<ImageData[]>([]), [busy, setBusy] = useState<number | null>(null), [ready, setReady] = useState(false), [saving, setSaving] = useState(false);
  const paint = () => {
    const c = cv.current, s = img.current; if (!c || !s) return;
    if (c.width !== s.width || c.height !== s.height) { c.width = s.width; c.height = s.height; }
    const v = new ImageData(new Uint8ClampedArray(s.data), s.width, s.height), d = v.data, m = mask.current;
    for (let i = 0; i < m.length; i++) if (m[i]) { d[i * 4] = d[i * 4] * 0.4 + 128; d[i * 4 + 1] *= 0.4; d[i * 4 + 2] = d[i * 4 + 2] * 0.4 + 65; d[i * 4 + 3] = 255; }
    c.getContext('2d')!.putImageData(v, 0, 0);
  };
  useEffect(() => {
    alive.current = true;
    void loadImage(asset(el.src)!).then((i) => { if (!alive.current) return; img.current = pixels(i); mask.current = new Uint8Array(img.current.width * img.current.height); setReady(true); paint(); }).catch(() => { toast('Couldn’t read that image.'); onClose(); });
    return () => { alive.current = false; };
  }, []);
  const brush = (e: React.PointerEvent) => {
    const s = img.current!, r = cv.current!.getBoundingClientRect(), k = s.width / r.width, p = { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k }, rad = (size / 2) * k, a = last.current ?? p, steps = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / (rad / 2)));
    for (let t = 1; t <= steps; t++) {
      const cx = a.x + ((p.x - a.x) * t) / steps, cy = a.y + ((p.y - a.y) * t) / steps;
      for (let y = Math.max(0, Math.floor(cy - rad)); y < Math.min(s.height, cy + rad); y++) for (let x = Math.max(0, Math.floor(cx - rad)); x < Math.min(s.width, cx + rad); x++) if ((x - cx) ** 2 + (y - cy) ** 2 < rad * rad) mask.current[y * s.width + x] = 1;
    }
    last.current = p; setMarked(true); paint();
  };
  const clear = () => { mask.current.fill(0); setMarked(false); paint(); };
  const go = async () => {
    const was = img.current!, { width: W, height: H } = was, m = mask.current, wide = new Uint8Array(m.length), rim = Math.max(2, Math.round(Math.max(W, H) * 0.005)); setBusy(0);
    // Reach a little past the paint: soft edges just outside it would otherwise stay behind as a fringe.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x] && !(x && x < W - 1 && y && y < H - 1 && m[y * W + x - 1] && m[y * W + x + 1] && m[y * W + x - W] && m[y * W + x + W])) for (let j = Math.max(0, y - rim); j <= Math.min(H - 1, y + rim); j++) for (let i = Math.max(0, x - rim); i <= Math.min(W - 1, x + rim); i++) wide[j * W + i] = 1;
    for (let i = 0; i < m.length; i++) if (m[i]) wide[i] = 1;
    try { const next = await inpaint(was, wide, (p) => alive.current && setBusy(p)); if (!alive.current) return; img.current = next; setPast((l) => [...l.slice(-7), was]); clear(); }
    catch { toast('That didn’t work on this picture. Try a smaller area.'); }
    setBusy(null);
  };
  const done = async () => {
    setSaving(true); clear();
    const c = cv.current!, d = img.current!.data; let clearBits = false;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { clearBits = true; break; }
    try { const a = await addAsset(clearBits ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.93), 'retouched.jpg'); commit(withEls([el.id], (q) => ({ ...q, src: a.id, iw: a.w, ih: a.h }) as ImgEl)); onClose(); }
    catch { toast('Couldn’t save that picture. Free up some space on this device and try again.'); setSaving(false); }
  };
  return <Modal title="Erase something" onClose={onClose} wide><div className="cutout"><div className="checker">{!ready && <p>Opening image…</p>}
    <canvas ref={cv} data-mode="erase" aria-label="Photo to paint on" onPointerDown={(e) => { if (!ready || busy !== null) return; e.currentTarget.setPointerCapture(e.pointerId); last.current = null; brush(e); }} onPointerMove={(e) => e.buttons && ready && busy === null && brush(e)} onPointerUp={() => (last.current = null)} /></div>
    <div className="stack"><p className="sub">Paint over what should go, including its shadow. Offcut fills the gap with texture from around it.</p><Slide label="Brush" min={8} max={160} value={size} onChange={setSize} />
      <div className="row"><button className="main-btn" disabled={!marked || busy !== null} onClick={() => void go()}>{busy !== null ? `Filling in ${Math.round(busy * 100)}%` : 'Erase it'}</button><button className="line-btn" disabled={!marked || busy !== null} onClick={clear}>Clear paint</button></div>
      <p className="sub">Works best on grass, sky, walls, water and other even backgrounds. Do large things in a few smaller goes.</p>
      <button className="line-btn" disabled={!past.length || busy !== null} onClick={() => { img.current = past[past.length - 1]; setPast(past.slice(0, -1)); clear(); }}><Undo2 size={15} /> Undo last erase</button>
      <button className={past.length ? 'main-btn' : 'line-btn'} disabled={!past.length || busy !== null || saving} onClick={() => void done()}>{saving ? 'Saving…' : 'Use this picture'}</button></div></div></Modal>;
}
