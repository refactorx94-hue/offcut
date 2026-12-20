import { memo, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Pipette, X } from 'lucide-react';
import { elColors, type Doc, type Page, type Grad } from '../core/model';
import { loadFonts } from '../core/fonts';
import { docFonts, pageSvg } from '../core/render';
import { asset, curPage, useStore } from './store';

export const Thumb = memo(function Thumb({ doc, page, box, pics }: { doc: Pick<Doc, 'w' | 'h'>; page: Page; box?: number; pics?: (id: string) => string | undefined }) {
  const [html, setHtml] = useState(''), assets = useStore((s) => s.assets);
  const drawn = useRef(false), me = useRef<HTMLDivElement>(null), [near, setNear] = useState(false);
  useEffect(() => { const o = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setNear(true); o.disconnect(); } }, { rootMargin: '400px' }); o.observe(me.current!); return () => o.disconnect(); }, []);
  // Redraws wait for a pause, so dragging never pays for the thumbnail too.
  useEffect(() => {
    if (!near) return;
    let on = true;
    const draw = () => void loadFonts(docFonts([page])).then(() => { if (on) { drawn.current = true; setHtml(pageSvg(doc, page, pics ?? asset)); } });
    const t = setTimeout(draw, drawn.current ? 220 : 0);
    return () => { on = false; clearTimeout(t); };
  }, [doc.w, doc.h, page, assets, near]);
  return <div ref={me} className="thumb" aria-hidden="true" style={{ aspectRatio: `${doc.w} / ${doc.h}`, background: page.bg, width: box && Math.min(box, (box * doc.w) / doc.h) }} dangerouslySetInnerHTML={{ __html: html }} />;
});

export function Num({ label, value, onChange, min = -1e5, max = 1e5, step = 1, unit }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string }) {
  const show = String(Math.round(value * 100) / 100), [t, setT] = useState(show), focus = useRef(false);
  useEffect(() => { if (!focus.current) setT(show); }, [show]);
  return <label className="num"><span>{label}</span><input type="number" value={t} step={step} min={min} max={max} onFocus={() => (focus.current = true)} onBlur={() => { focus.current = false; setT(show); }}
    onChange={(e) => { setT(e.target.value); const v = parseFloat(e.target.value); if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v))); }} />{unit && <i>{unit}</i>}</label>;
}
export function Slide({ label, value, onChange, min, max, step = 1, show }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; show?: string }) {
  return <label className="slide"><span>{label}</span><output>{show ?? Math.round(value * 100) / 100}</output><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} /></label>;
}
const BASICS = ['#ffffff', '#14201c', '#f2542d', '#ffb21a', '#ffd21f', '#1f6b4a', '#7fb069', '#1c7a8c', '#2546c7', '#5a2a8a', '#f27ba5', '#ffd9c2'];
export function Color({ label, value, onChange, none }: { label: string; value: string; onChange: (c: string) => void; none?: boolean }) {
  const [open, setOpen] = useState(false), [hex, setHex] = useState(value), id = useId(), brands = useStore((s) => s.brands);
  useEffect(() => setHex(value), [value]);
  const used = open ? [...new Set([curPage().bg, ...curPage().els.flatMap(elColors)])].slice(0, 18) : [];
  const row = (name: string, cs: string[]) => cs.length > 0 && <div className="sw-row"><span>{name}</span><div>{cs.map((c) => <button key={c} className="sw" style={{ background: c }} aria-label={c} title={c} aria-pressed={c === value} onClick={() => onChange(c)} />)}</div></div>;
  const pickScreen = async () => { try { onChange((await new (window as unknown as { EyeDropper: new () => { open(): Promise<{ sRGBHex: string }> } }).EyeDropper().open()).sRGBHex); } catch { /* cancelled */ } };
  return <div className="color">
    <button className="color-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><span>{label}</span><b>{value === 'none' ? 'None' : value}</b><i className={value === 'none' ? 'sw none' : 'sw'} style={{ background: value === 'none' ? undefined : value }} /></button>
    {open && <div id={id} className="color-body">
      {row('In this page', used)}{brands.map((b) => <div key={b.id}>{row(b.name, b.colors)}</div>)}{row('Basics', BASICS)}
      <div className="color-edit"><input type="color" aria-label={`${label} picker`} value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} />
        <input className="hex" aria-label={`${label} hex`} value={hex} onChange={(e) => { setHex(e.target.value); const v = e.target.value.trim().replace(/^#?/, '#'); if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v.toLowerCase()); }} />
        {'EyeDropper' in window && <button className="icon" onClick={pickScreen} aria-label="Pick a colour from the screen"><Pipette size={16} /></button>}
        {none && <button className="text-btn" onClick={() => onChange('none')}>None</button>}</div>
    </div>}
  </div>;
}
/** Adds a second colour to fade into. Used for shapes, pen paths, words and the page itself. */
export function Blend({ from, g, onChange }: { from: string; g?: Grad; onChange: (g: Grad | undefined, key?: string) => void }) {
  if (from === 'none') return null;
  return <><label className="check"><input type="checkbox" checked={!!g} onChange={(e) => onChange(e.target.checked ? { to: from.toLowerCase() === '#ffb21a' ? '#f2542d' : '#ffb21a', a: 135 } : undefined)} /> Blend into a second colour</label>
    {g && <><Color label="Second colour" value={g.to} onChange={(to) => onChange({ ...g, to }, 'gto')} />
      <div className="chips"><button aria-pressed={!g.round} onClick={() => onChange({ ...g, round: undefined })}>Straight</button><button aria-pressed={!!g.round} onClick={() => onChange({ ...g, round: true })}>Round</button></div>
      {!g.round && <Slide label="Direction" min={0} max={360} step={5} value={g.a} show={`${g.a}°`} onChange={(a) => onChange({ ...g, a }, 'gang')} />}</>}</>;
}
export function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, ReactNode, string?][]; onChange: (v: T) => void }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, c, t]) => <button type="button" key={v} aria-pressed={v === value} aria-label={t} title={t} onClick={() => onChange(v)}>{c}</button>)}</div>;
}
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { r.current!.showModal(); }, []);
  return <dialog ref={r} className={wide ? 'modal wide' : 'modal'} aria-label={title} onClose={onClose} onKeyDown={(e) => e.stopPropagation()} onPointerDown={(e) => e.target === r.current && onClose()}>
    <div className="modal-in"><header><h2>{title}</h2><button className="icon" onClick={onClose} aria-label="Close"><X size={18} /></button></header>{children}</div>
  </dialog>;
}
export const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};
