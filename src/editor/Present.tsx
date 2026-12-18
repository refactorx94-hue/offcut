import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, NotebookText, X } from 'lucide-react';
import { pageSvg } from '../core/render';
import { mediaUrl } from '../core/media';
import { S, asset, toast } from './store';

const CSS = `*{box-sizing:border-box}body{margin:0;height:100vh;background:#0a3529;color:#f4f6f1;font:400 18px/1.5 'Schibsted Grotesk',system-ui,sans-serif;display:grid;grid-template:auto minmax(0,1fr) auto/minmax(0,1.7fr) minmax(0,1fr);gap:18px 24px;padding:20px 24px}
h2{font-size:14px;margin:0 0 8px;font-weight:700}.now svg,.next svg{display:block;max-width:100%;width:auto;background:#fff}.now svg{max-height:58vh}.next svg{max-height:30vh}.notes{white-space:pre-wrap;overflow:auto;font-size:22px;line-height:1.5;min-height:0;overflow-wrap:anywhere}.side{display:grid;grid-template-rows:auto minmax(0,1fr);gap:18px;min-height:0}
header{grid-column:1/-1;display:flex;gap:24px;align-items:baseline;font-variant-numeric:tabular-nums}header b{font-size:34px;line-height:1}footer{grid-column:1/-1;display:flex;gap:10px}button{font:inherit;font-weight:700;border:0;border-radius:99px;padding:9px 20px;background:#ffd21f;color:#12201a;cursor:pointer}button:disabled{opacity:.4}button.quiet{background:#1d5645;color:#fff}:focus-visible{outline:2px solid #fff;outline-offset:2px}`;

export function Present({ onClose }: { onClose: () => void }) {
  const doc = S().doc!, [i, setI] = useState(S().page), r = useRef<HTMLDivElement>(null), last = doc.pages.length - 1, side = useRef<Window | null>(null), since = useRef(Date.now()), opening = useRef(false);
  const go = (d: number) => setI((x) => Math.min(last, Math.max(0, x + d)));
  const keys = (e: { key: string; preventDefault(): void }) => { if (['ArrowRight', ' ', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); go(1); } if (['ArrowLeft', 'PageUp'].includes(e.key)) go(-1); if (e.key === 'Escape') onClose(); };
  useEffect(() => {
    const el = r.current!; el.focus(); void el.requestFullscreen?.().catch(() => {});
    const fs = () => { if (!document.fullscreenElement && !opening.current) onClose(); opening.current = false; };
    document.addEventListener('fullscreenchange', fs);
    const url = doc.music && mediaUrl(doc.music.id), a = url ? new Audio(url) : null;
    if (a && doc.music) { a.loop = true; a.volume = doc.music.vol; a.currentTime = doc.music.from; void a.play().catch(() => {}); }
    return () => { document.removeEventListener('fullscreenchange', fs); if (document.fullscreenElement) void document.exitFullscreen(); a?.pause(); side.current?.close(); };
  }, []);
  // Each clip plays only the part between its start and end.
  useEffect(() => {
    const vs = [...r.current!.querySelectorAll('video')], stop = vs.map((v) => {
      const a = Number(v.dataset.a) || 0, b = Number(v.dataset.b) || 1e9, start = () => { v.currentTime = a; void v.play().catch(() => { v.muted = true; void v.play().catch(() => {}); }); }, tick = () => { if (v.currentTime >= b || v.currentTime < a - 0.3) v.currentTime = a; };
      if (v.readyState) start(); else v.addEventListener('loadedmetadata', start, { once: true });
      v.addEventListener('timeupdate', tick); return () => { v.removeEventListener('timeupdate', tick); v.pause(); };
    });
    return () => stop.forEach((f) => f());
  }, [i]);
  const tell = () => {
    const w = side.current; if (!w || w.closed) return;
    const $ = (q: string) => w.document.querySelector<HTMLElement>(q)!, p = doc.pages[i], n = doc.pages[i + 1];
    $('.count').textContent = `Page ${i + 1} of ${last + 1}`; $('.now div').innerHTML = pageSvg(doc, p, asset, { pfx: 'pn' }); $('.next div').innerHTML = n ? pageSvg(doc, n, asset, { pfx: 'px' }) : ''; $('.next h2').textContent = n ? 'Next' : 'This is the last page';
    $('.notes').textContent = p.notes || 'No notes for this page. Add them in the editor, under Page.'; ($('.prev') as HTMLButtonElement).disabled = !i; ($('.fwd') as HTMLButtonElement).disabled = i === last;
  };
  useEffect(tell, [i]);
  useEffect(() => { const t = setInterval(() => { const w = side.current; if (!w || w.closed) return; const s = Math.floor((Date.now() - since.current) / 1000); w.document.querySelector('.time')!.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 500); return () => clearInterval(t); }, []);
  const notes = () => {
    if (side.current && !side.current.closed) { side.current.focus(); return; }
    opening.current = !!document.fullscreenElement;
    const w = window.open('', 'offcut-presenter', 'popup,width=1100,height=720');
    if (!w) { opening.current = false; toast('Your browser blocked the presenter window. Allow pop-ups for Offcut and try again.'); return; }
    w.document.title = 'Presenter notes';
    w.document.body.innerHTML = '<header><b class="time">0:00</b><span class="count"></span></header><section class="now"><h2>On screen</h2><div></div></section><section class="side"><div class="next"><h2>Next</h2><div></div></div><div class="notes" tabindex="0"></div></section><footer><button class="prev">Back</button><button class="fwd">Next page</button><button class="quiet reset">Restart the clock</button></footer>';
    const style = w.document.createElement('style'); style.textContent = CSS; w.document.head.replaceChildren(style);
    const on = (q: string, f: () => void) => w.document.querySelector(q)!.addEventListener('click', f);
    on('.prev', () => go(-1)); on('.fwd', () => go(1)); on('.reset', () => (since.current = Date.now()));
    w.addEventListener('keydown', (e) => { if (!((e.target as HTMLElement).tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter'))) keys(e); });
    side.current = w; since.current = Date.now(); tell();
  };
  return <div className="present" ref={r} tabIndex={-1} role="dialog" aria-label="Presentation" onKeyDown={(e) => { e.stopPropagation(); if ((e.target as HTMLElement).closest('button') && (e.key === ' ' || e.key === 'Enter')) return; keys(e); }}>
    <div key={i} className="present-page" style={{ aspectRatio: `${doc.w} / ${doc.h}`, width: `min(100vw, ${(100 * doc.w) / doc.h}dvh)` }} onClick={() => go(1)} dangerouslySetInnerHTML={{ __html: pageSvg(doc, doc.pages[i], asset, { anim: true, pfx: 'pr', clip: mediaUrl }) }} />
    <div className="present-bar"><button aria-label="Previous page" disabled={!i} onClick={() => go(-1)}><ChevronLeft size={20} /></button><span>{i + 1} / {last + 1}</span><button aria-label="Next page" disabled={i === last} onClick={() => go(1)}><ChevronRight size={20} /></button><button aria-label="Open presenter notes" title="Presenter notes" onClick={notes}><NotebookText size={18} /></button><button aria-label="Stop presenting" onClick={onClose}><X size={18} /></button></div>
  </div>;
}
