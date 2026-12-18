import { useEffect, useRef, useState } from 'react';
import { Eraser, FlipHorizontal2, Replace, Scissors, WandSparkles } from 'lucide-react';
import { gridBox, inGrid, type ImgEl, type ShapeKind } from '../core/model';
import { LOOKS, PLAIN, autoLook, sameLook } from '../core/looks';
import { loadImage, pixels } from '../core/cutout';
import { elSvg } from '../core/render';
import { useMedia } from './Media';
import { S, addAsset, asset, commit, intoFrame, patch, toast, useStore, withEls } from './store';
import { Color, Slide } from './ui';

export interface PhotoTools { onCutout: (e: ImgEl) => void; onErase: (e: ImgEl) => void }

export function GridProps({ els }: { els: ImgEl[] }) {
  const box = gridBox(els[0]);
  return <><h3>Photo grid</h3><p className="sub">Double-click a photo to work on just that one. Drop a new photo on any frame to swap it.</p>
    <Slide label="Space between" min={0} max={Math.round(Math.min(box.w, box.h) * 0.08)} value={els[0].cell!.gap} onChange={(gap) => commit(withEls(els.map((e) => e.id), (e) => (e.t === 'img' && e.cell ? inGrid(e, box, gap) : e)), 'gap')} />
    <Slide label="Round corners" min={0} max={Math.round(Math.min(...els.map((e) => Math.min(e.w, e.h))) / 2)} value={els[0].r} onChange={(r) => patch({ r }, 'gr')} /></>;
}
/** Every filter shown on the person's own photo, from one small copy of it. */
function Looks({ e }: { e: ImgEl }) {
  const url = asset(e.src), [small, setSmall] = useState('');
  useEffect(() => {
    let on = true; setSmall('');
    if (url) void loadImage(url).then((i) => {
      const d = pixels(i, 150), c = document.createElement('canvas'); c.width = d.width; c.height = d.height; c.getContext('2d')!.putImageData(d, 0, 0);
      if (on) setSmall(c.toDataURL());
    }).catch(() => {});
    return () => { on = false; };
  }, [url]);
  // Moving pictures only take the adjustments a browser can apply to live video.
  const list = e.clip ? LOOKS.filter(([, p]) => !p.t && !p.sh && !p.v && !p.n && !p.duo) : LOOKS;
  return <div className="looks">{list.map(([n, p], i) => <button key={n} aria-pressed={sameLook(p, e.f)} onClick={() => patch({ f: { ...PLAIN, ...p } })}>
    <svg viewBox="0 0 80 80" aria-hidden="true" dangerouslySetInnerHTML={{ __html: small && elSvg({ ...e, id: `look${i}`, x: 0, y: 0, w: 80, h: 80, rot: 0, op: 1, r: 0, mask: undefined, shadow: false, hidden: false, clip: undefined, f: { ...PLAIN, ...p } }, { asset: () => small, pfx: 'lk' }) }} /><span>{n}</span></button>)}</div>;
}
function ClipProps({ e }: { e: ImgEl }) {
  const c = e.clip!, url = useMedia(c.id), v = useRef<HTMLVideoElement>(null), assets = useStore((s) => s.assets), dur = assets.get(e.src)?.clip?.dur ?? c.b;
  const put = (p: Partial<typeof c>, k = '') => patch({ clip: { ...c, ...p } }, k), show = (t: number) => { if (v.current) v.current.currentTime = t; };
  return <><h3>Video</h3>{url ? <video ref={v} className="clip" src={url} controls muted={c.mute} aria-label="Video preview" /> : <p className="sub">This video isn’t on this device any more, so only its first picture shows. Replace it to play it again.</p>}
    <Slide label="Start" min={0} max={dur} step={0.1} value={c.a} show={`${c.a.toFixed(1)} s`} onChange={(t) => { const x = Math.max(0, Math.min(t, c.b - 0.2)); put({ a: x }, 'ca'); show(x); }} />
    <Slide label="End" min={0} max={dur} step={0.1} value={c.b} show={`${c.b.toFixed(1)} s`} onChange={(t) => { const x = Math.min(dur, Math.max(t, c.a + 0.2)); put({ b: x }, 'cb'); show(x); }} />
    <label className="check"><input type="checkbox" checked={!c.mute} onChange={(x) => put({ mute: !x.target.checked })} /> Play its sound</label><p className="sub">Plays in Present, and in video and GIF exports.</p></>;
}
export function ImgProps({ e, onCutout, onErase }: { e: ImgEl } & PhotoTools) {
  const v = e.f, f = (p: Partial<ImgEl['f']>, k: string) => patch({ f: { ...e.f, ...p } }, 'f' + k), file = useRef<HTMLInputElement>(null);
  const swap = (x: React.ChangeEvent<HTMLInputElement>) => {
    const g = x.target.files?.[0]; x.target.value = ''; if (!g) return;
    const r = new FileReader(); r.onload = () => void addAsset(r.result as string, g.name).then((a) => intoFrame(e.id, a)).catch(() => toast('Couldn’t read that image.')); r.readAsDataURL(g);
  };
  const auto = async () => { try { patch({ f: autoLook(pixels(await loadImage(asset(e.src)!), 120).data) }); } catch { toast('Couldn’t read that image.'); } };
  const choose = <><button className="line-btn" onClick={() => file.current!.click()}><Replace size={15} /> {e.src ? 'Replace picture' : 'Choose a picture'}</button><input ref={file} type="file" hidden accept="image/*" aria-label="Replacement picture" onChange={swap} /></>;
  const shapes = <div className="chips">{(['rect', 'ellipse', 'arch', 'heart', 'star', 'hexagon', 'burst'] as ShapeKind[]).map((m) => <button key={m} aria-pressed={(e.mask ?? 'rect') === m} onClick={() => patch({ mask: m })}>{m === 'rect' ? 'Full' : m[0].toUpperCase() + m.slice(1)}</button>)}{e.src && <button aria-pressed={!!e.flip} onClick={() => patch({ flip: !e.flip })}><FlipHorizontal2 size={14} /> Flip</button>}</div>;
  if (!e.src) return <><p className="sub">An empty frame. Choose a picture, click one under Media, or drop a file on it.</p>{choose}<h3>Shape</h3>{shapes}</>;
  return <>{e.clip ? <ClipProps e={e} /> : <><button className="main-btn" onClick={() => onCutout(e)}><Scissors size={16} /> Remove background</button><button className="line-btn" onClick={() => onErase(e)}><Eraser size={15} /> Erase something</button></>}{choose}
    <h3>Filters</h3><Looks e={e} />
    <h3>Adjust</h3>{!e.clip && <button className="line-btn" onClick={() => void auto()}><WandSparkles size={15} /> Fix light and colour</button>}
    <Slide label="Brightness" min={0.3} max={1.8} step={0.01} value={v.b} onChange={(b) => f({ b }, 'b')} /><Slide label="Contrast" min={0.3} max={2} step={0.01} value={v.c} onChange={(c) => f({ c }, 'c')} /><Slide label="Saturation" min={0} max={2.5} step={0.01} value={v.s} onChange={(s) => f({ s }, 's')} />
    {!e.clip && <><Slide label="Warmth" min={-1} max={1} step={0.01} value={v.t ?? 0} onChange={(t) => f({ t }, 't')} /><Slide label="Sharpness" min={0} max={2} step={0.05} value={v.sh ?? 0} onChange={(sh) => f({ sh }, 'sh')} /><Slide label="Dark corners" min={0} max={1} step={0.01} value={v.v ?? 0} onChange={(x) => f({ v: x }, 'v')} /><Slide label="Film grain" min={0} max={1} step={0.01} value={v.n ?? 0} onChange={(x) => f({ n: x }, 'n')} /></>}
    <Slide label="Hue" min={-180} max={180} value={v.h} onChange={(h) => f({ h }, 'h')} /><Slide label="Blur" min={0} max={40} step={0.5} value={v.blur} onChange={(blur) => f({ blur }, 'blur')} />
    {!e.clip && <label className="check"><input type="checkbox" checked={!!v.duo} onChange={(x) => f({ duo: x.target.checked ? ['#2546c7', '#ffe9d6'] : undefined }, 'duo')} /> Print in two colours</label>}
    {!e.clip && v.duo && <><Color label="Dark parts" value={v.duo[0]} onChange={(c) => f({ duo: [c, v.duo![1]] }, 'd0')} /><Color label="Light parts" value={v.duo[1]} onChange={(c) => f({ duo: [v.duo![0], c] }, 'd1')} /></>}
    <h3>Crop</h3><Slide label="Zoom" min={1} max={5} step={0.01} value={e.zoom} onChange={(zoom) => patch({ zoom }, 'zoom')} /><Slide label="Left to right" min={0} max={1} step={0.01} value={e.px} onChange={(px) => patch({ px }, 'px')} /><Slide label="Top to bottom" min={0} max={1} step={0.01} value={e.py} onChange={(py) => patch({ py }, 'py')} />
    {shapes}
    {(e.mask ?? 'rect') === 'rect' && <Slide label="Corner radius" min={0} max={Math.round(Math.min(e.w, e.h) / 2)} value={e.r} onChange={(r) => patch({ r }, 'r')} />}</>;
}
export const isGrid = (els: { t: string }[]) => els.length > 1 && els.every((e) => e.t === 'img' && !!(e as ImgEl).cell) && new Set(els.map((e) => (e as ImgEl).gid)).size === 1 && !!S().doc;
