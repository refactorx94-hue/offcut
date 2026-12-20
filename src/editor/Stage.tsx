import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import { clamp, scaleInner, uid, type Doc, type El, type Node, type PathEl, type TextEl } from '../core/model';
import { elSvg, indent, pageFill, penPath, refill } from '../core/render';
import { freehand } from '../core/freehand';
import { S, add, asset, commit, commitFrom, curPage, importImages, live, patch, pick, placeAsset, set, styleText, useStore, withEls, withPage } from './store';

const rad = (d: number) => (d * Math.PI) / 180;
const turn = (x: number, y: number, deg: number) => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)); return { x: x * c - y * s, y: x * s + y * c }; };
export function bounds(els: El[]) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const e of els) for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const q = turn((sx * e.w) / 2, (sy * e.h) / 2, e.rot), x = e.x + e.w / 2 + q.x, y = e.y + e.h / 2 + q.y;
    a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y);
  }
  return { x: a, y: b, w: c - a, h: d - b };
}
/** Re-fits a pen path's box around its real outline after nodes have moved. */
function refit(e: PathEl): PathEl {
  const xs: number[] = [], ys: number[] = [], P = e.pts, k = e.closed ? P.length : P.length - 1;
  P.forEach((p) => { xs.push(p.x); ys.push(p.y); });
  for (let i = 0; i < k; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    for (let t = 0.05; t < 1; t += 0.05) {
      const u = 1 - t, f = (p: number, q: number, r: number, s: number) => u ** 3 * p + 3 * u * u * t * q + 3 * u * t * t * r + t ** 3 * s;
      xs.push(f(a.x, a.x + a.ox, b.x + b.ix, b.x)); ys.push(f(a.y, a.y + a.oy, b.y + b.iy, b.y));
    }
  }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const w = Math.max(1, (x1 - x0) * e.w), h = Math.max(1, (y1 - y0) * e.h), kx = e.w / w, ky = e.h / h;
  const q = turn(((x0 + x1) / 2 - 0.5) * e.w, ((y0 + y1) / 2 - 0.5) * e.h, e.rot);
  return { ...e, x: e.x + e.w / 2 + q.x - w / 2, y: e.y + e.h / 2 + q.y - h / 2, w, h, pts: P.map((p) => ({ x: (p.x - x0) * kx, y: (p.y - y0) * ky, ix: p.ix * kx, iy: p.iy * ky, ox: p.ox * kx, oy: p.oy * ky })) };
}

const Item = memo(({ e, i, off }: { e: El; i: number; off: boolean; tick: unknown }) => (
  <g data-id={e.id} style={{ visibility: off ? 'hidden' : undefined, pointerEvents: e.locked ? 'none' : undefined }} dangerouslySetInnerHTML={{ __html: elSvg(e, { asset, pfx: 'st' }, i) }} />
));

/** True while two fingers are zooming, so a half-started drag stays put. */
let pinching = false;
function follow(ev: PE, move: (e: PointerEvent) => void, end: (e: PointerEvent) => void) {
  const id = ev.pointerId;
  const m = (e: PointerEvent) => { if (e.pointerId === id && !pinching) move(e); };
  const u = (e: PointerEvent) => { if (e.pointerId !== id) return; removeEventListener('pointermove', m); removeEventListener('pointerup', u); removeEventListener('pointercancel', u); end(e); };
  addEventListener('pointermove', m); addEventListener('pointerup', u); addEventListener('pointercancel', u);
}

type Guide = { v?: number; h?: number };
type Draft = { x: number; y: number; ox: number; oy: number }[];

export default function Stage() {
  const doc = useStore((s) => s.doc)!, pageI = useStore((s) => s.page), sel = useStore((s) => s.sel), tool = useStore((s) => s.tool), editing = useStore((s) => s.editing);
  const assets = useStore((s) => s.assets), tick = useStore((s) => s.fontsTick), rulers = useStore((s) => s.rulers);
  const page = doc.pages[pageI], box = useRef<HTMLDivElement>(null), paper = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.4), [guides, setGuides] = useState<Guide[]>([]), [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [draft, setDraft] = useState<Draft>([]), [cursor, setCursor] = useState<{ x: number; y: number } | null>(null), [hint, setHint] = useState('');
  const zr = useRef(zoom); zr.current = zoom;
  const manual = useRef(false);

  const fit = useCallback(() => {
    const b = box.current; if (!b) return;
    manual.current = false;
    setZoom(clamp(Math.min((b.clientWidth - 56) / doc.w, (b.clientHeight - 72) / doc.h), 0.03, 4));
  }, [doc.w, doc.h]);
  useLayoutEffect(() => { fit(); const r = new ResizeObserver(() => { if (!manual.current) fit(); }); r.observe(box.current!); return () => r.disconnect(); }, [fit]);
  const zoomTo = useCallback((z: number, cx?: number, cy?: number) => {
    const b = box.current!, r = paper.current!.getBoundingClientRect(), br = b.getBoundingClientRect();
    cx ??= br.left + b.clientWidth / 2; cy ??= br.top + b.clientHeight / 2;
    const px = (cx - r.left) / zr.current, py = (cy - r.top) / zr.current;
    z = clamp(z, 0.03, 8); manual.current = true; setZoom(z);
    requestAnimationFrame(() => { const q = paper.current!.getBoundingClientRect(); b.scrollLeft += q.left + px * z - cx!; b.scrollTop += q.top + py * z - cy!; });
  }, []);
  useEffect(() => {
    const b = box.current!;
    const w = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoomTo(zr.current * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY); };
    b.addEventListener('wheel', w, { passive: false });
    return () => b.removeEventListener('wheel', w);
  }, [zoomTo]);

  const at = (e: { clientX: number; clientY: number }) => { const r = paper.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / zr.current, y: (e.clientY - r.top) / zr.current }; };

  // ── Two fingers zoom and slide the page
  const touches = useRef(new Map<number, { x: number; y: number }>());
  const fingers = (ev: PE) => {
    if (ev.pointerType !== 'touch') return;
    const T = touches.current; T.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const off = (e: PointerEvent) => { if (e.pointerId !== ev.pointerId) return; T.delete(e.pointerId); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); if (!T.size) setTimeout(() => (pinching = false)); };
    addEventListener('pointerup', off); addEventListener('pointercancel', off);
    if (T.size < 2) return;
    ev.stopPropagation(); if (T.size > 2) return;
    pinching = true;
    const mid = () => { const [a, b] = [...T.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
    const m0 = mid(), z0 = zr.current, p0 = at({ clientX: m0.x, clientY: m0.y });
    const move = (e: PointerEvent) => {
      if (!T.has(e.pointerId)) return;
      T.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (T.size < 2) return;
      const m = mid(), z = clamp((z0 * m.d) / Math.max(1, m0.d), 0.03, 8); manual.current = true; setZoom(z);
      requestAnimationFrame(() => { const b = box.current, q = paper.current?.getBoundingClientRect(); if (!b || !q) return; b.scrollLeft += q.left + p0.x * z - m.x; b.scrollTop += q.top + p0.y * z - m.y; });
    };
    const end = () => { if (T.size > 1) return; removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); };
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  };

  // ── Pen
  const finish = useCallback((closed: boolean, pts: Draft) => {
    setDraft([]); setCursor(null);
    if (pts.length < 2) { set({ tool: 'select' }); return; }
    const raw: Node[] = pts.map((p) => ({ x: p.x, y: p.y, ox: p.ox, oy: p.oy, ix: -p.ox, iy: -p.oy }));
    add(refit({ id: uid(), t: 'path', x: 0, y: 0, w: 1, h: 1, rot: 0, op: 1, pts: raw, closed, fill: closed ? '#f2542d' : 'none', stroke: '#14201c', sw: closed ? 0 : Math.max(2, Math.round(S().doc!.w / 180)) }));
  }, []);
  useEffect(() => {
    if (tool !== 'pen') { setDraft([]); return; }
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false, draft); }
      if (e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); setDraft((d) => d.slice(0, -1)); }
    };
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true);
  }, [tool, draft, finish]);
  // ── Freehand: each stroke becomes a smooth path you can still edit, move and recolour
  const [ink, setInk] = useState<{ x: number; y: number }[]>([]), brush = useStore((s) => s.brush);
  const wide = brush.size * (brush.kind === 'marker' ? 2.4 : brush.kind === 'highlighter' ? 5 : 1) * (Math.min(doc.w, doc.h) / 1080), see = brush.kind === 'highlighter' ? 0.4 : 1;
  const drawDown = (ev: PE) => {
    let pts = [at(ev)]; setInk(pts);
    follow(ev, (e) => {
      const more = (e.getCoalescedEvents?.() ?? []).map(at);
      pts = e.shiftKey ? [pts[0], at(e)] : [...pts, ...(more.length ? more : [at(e)])]; setInk(pts);
    }, () => {
      setInk([]); if (pinching || S().tool !== 'draw') return;
      const path = refit({ id: uid(), t: 'path', name: brush.kind[0].toUpperCase() + brush.kind.slice(1) + ' stroke', x: 0, y: 0, w: 1, h: 1, rot: 0, op: see, pts: freehand(pts, 1.4 / zr.current), closed: false, fill: 'none', stroke: brush.color, sw: wide });
      commit(withPage((p) => ({ ...p, els: [...p.els, path] })));
    });
  };
  const penDown = (ev: PE) => {
    const p = at(ev);
    if (draft.length > 2 && Math.hypot(p.x - draft[0].x, p.y - draft[0].y) * zoom < 12) { finish(true, draft); return; }
    const next = [...draft, { ...p, ox: 0, oy: 0 }]; setDraft(next);
    follow(ev, (e) => { const q = at(e); if (Math.hypot(q.x - p.x, q.y - p.y) * zr.current > 4) setDraft([...draft, { ...p, ox: q.x - p.x, oy: q.y - p.y }]); }, () => {});
  };

  // ── Guides, the column grid, and everything else that layers snap to
  const gridLines = (): number[] => { const g = doc.grid; if (!g) return []; const w = (doc.w - 2 * g.margin - (g.cols - 1) * g.gutter) / g.cols; return w > 0 ? Array.from({ length: g.cols }, (_, i) => { const x = g.margin + i * (w + g.gutter); return [x, x + w]; }).flat() : []; };
  const snapLines = (els: El[], ids: string[]) => {
    const xs = [0, doc.w / 2, doc.w, ...(doc.guides?.v ?? []), ...gridLines()], ys = [0, doc.h / 2, doc.h, ...(doc.guides?.h ?? [])];
    for (const e of els) if (!ids.includes(e.id) && !e.hidden) { const q = bounds([e]); xs.push(q.x, q.x + q.w / 2, q.x + q.w); ys.push(q.y, q.y + q.h / 2, q.y + q.h); }
    return { xs, ys };
  };
  const dragGuide = (ev: PE, k: 'v' | 'h', i = -1) => {
    ev.stopPropagation(); ev.preventDefault();
    const before = S().doc!, g0 = before.guides ?? { v: [], h: [] }, list = i < 0 ? g0[k] : g0[k].filter((_, j) => j !== i), max = k === 'v' ? doc.w : doc.h; let moved = false;
    follow(ev, (e) => {
      moved = true; const p = at(e), v = Math.round(k === 'v' ? p.x : p.y), on = v >= 0 && v <= max;
      setHint(on ? `${v} px` : 'Let go to remove the guide'); live({ ...before, guides: { ...g0, [k]: on ? [...list, v] : list } });
    }, () => { setHint(''); if (moved) commitFrom(before); });
  };

  // ── Move, with snapping to the page and to other layers
  const snapMove = (before: Doc, ids: string[], ev: PE) => {
    const p0 = at(ev), els = before.pages[pageI].els, mine = els.filter((e) => ids.includes(e.id) && !e.locked), b = bounds(mine);
    if (!mine.length) return;
    const { xs, ys } = snapLines(els, ids);
    let moved = false;
    follow(ev, (e) => {
      const p = at(e); let dx = p.x - p0.x, dy = p.y - p0.y;
      if (!moved && Math.hypot(dx, dy) * zr.current < 4) return;
      moved = true;
      if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? (dy = 0) : (dx = 0);
      const g: Guide[] = [], tol = 6 / zr.current;
      const snap = (lo: number, size: number, lines: number[]) => {
        let best = tol, d = 0, line: number | undefined;
        for (const l of lines) for (const o of [0, size / 2, size]) { const q = l - (lo + o); if (Math.abs(q) < best) { best = Math.abs(q); d = q; line = l; } }
        return { d, line };
      };
      if (!e.altKey) {
        const sx = snap(b.x + dx, b.w, xs), sy = snap(b.y + dy, b.h, ys);
        dx += sx.d; dy += sy.d;
        if (sx.line !== undefined) g.push({ v: sx.line }); if (sy.line !== undefined) g.push({ h: sy.line });
      }
      setGuides(g);
      live(withEls(mine.map((m) => m.id), (q) => ({ ...q, x: q.x + dx, y: q.y + dy }), before));
    }, () => { setGuides([]); if (moved) commitFrom(before); });
  };

  const pan = (ev: PE, id: string) => {
    const b = box.current!, x0 = ev.clientX, y0 = ev.clientY, l = b.scrollLeft, t = b.scrollTop; let moved = false;
    follow(ev, (e) => { if (!moved && Math.hypot(e.clientX - x0, e.clientY - y0) < 7) return; moved = true; b.scrollLeft = l - (e.clientX - x0); b.scrollTop = t - (e.clientY - y0); },
      () => { if (moved || pinching) return; if (id) pick(id); else set({ sel: [] }); });
  };
  const down = (ev: PE) => {
    if (ev.button) return;
    if (editing) set({ editing: null });
    if (tool === 'pen') { penDown(ev); return; }
    if (tool === 'draw') { drawDown(ev); return; }
    const id = (ev.target as Element).closest?.('[data-id]')?.getAttribute('data-id');
    // A finger moves only what's already selected. Anywhere else it slides the page, and a tap selects.
    if (id && ev.pointerType === 'touch' && !S().sel.includes(id)) { pan(ev, id); return; }
    if (id) { pick(id, ev.shiftKey); if (S().sel.includes(id)) snapMove(S().doc!, S().sel, ev); return; }
    if (ev.pointerType === 'touch') { pan(ev, ''); return; }
    const p0 = at(ev), keep = ev.shiftKey ? S().sel : []; set({ sel: keep });
    follow(ev, (e) => {
      const p = at(e), m = { x: Math.min(p.x, p0.x), y: Math.min(p.y, p0.y), w: Math.abs(p.x - p0.x), h: Math.abs(p.y - p0.y) }; setMarquee(m);
      const hit = curPage().els.filter((q) => { const b = bounds([q]); return !q.locked && !q.hidden && b.x < m.x + m.w && b.x + b.w > m.x && b.y < m.y + m.h && b.y + b.h > m.y && !(b.x <= 0 && b.y <= 0 && b.w >= doc.w && b.h >= doc.h); });
      set({ sel: [...new Set([...keep, ...hit.map((q) => q.id)])] });
    }, () => setMarquee(null));
  };
  const dbl = (ev: React.MouseEvent) => {
    const id = (ev.target as Element).closest?.('[data-id]')?.getAttribute('data-id'), e = page.els.find((q) => q.id === (id ?? (sel.length === 1 ? sel[0] : '')));
    // Double-click reaches one picture inside a grid or group.
    if (e && !e.locked && e.t === 'img' && e.gid) set({ sel: [e.id] });
    if (e && !e.locked && (e.t === 'text' || e.t === 'path')) set({ sel: [e.id], editing: e.id });
  };

  // ── Resize and rotate
  const els = page.els.filter((e) => sel.includes(e.id) && !e.hidden), one = els.length === 1 ? els[0] : null, locked = els.some((e) => e.locked);
  const resize = (ev: PE, hx: number, hy: number) => {
    ev.stopPropagation();
    const before = S().doc!, p0 = at(ev), corner = !!(hx && hy);
    if (!one) {
      const b = bounds(els), ax = hx < 0 ? b.x + b.w : b.x, ay = hy < 0 ? b.y + b.h : b.y;
      follow(ev, (e) => {
        const p = at(e), k = Math.max(0.05, Math.max((b.w + hx * (p.x - p0.x)) / b.w, (b.h + hy * (p.y - p0.y)) / b.h));
        live(withEls(sel, (q) => {
          const w = q.w * k, h = q.h * k, cx = ax + (q.x + q.w / 2 - ax) * k, cy = ay + (q.y + q.h / 2 - ay) * k;
          return { ...scaleInner(q, k), w, h, x: cx - w / 2, y: cy - h / 2 };
        }, before));
      }, () => commitFrom(before));
      return;
    }
    const o = one, lines = snapLines(page.els, [o.id]);
    follow(ev, (e) => {
      const p = at(e), d = turn(p.x - p0.x, p.y - p0.y, -o.rot);
      let w = Math.max(4, o.w + hx * d.x), h = Math.max(4, o.h + hy * d.y);
      const g: Guide[] = [];
      if (!o.rot && !e.altKey) {
        const near = (ls: number[], v: number) => { let best = 6 / zr.current, hit: number | undefined; for (const l of ls) if (Math.abs(l - v) < best) { best = Math.abs(l - v); hit = l; } return hit; };
        const sx = hx ? near(lines.xs, hx > 0 ? o.x + w : o.x + o.w - w) : undefined, sy = hy && sx === undefined ? near(lines.ys, hy > 0 ? o.y + h : o.y + o.h - h) : undefined;
        if (sx !== undefined) { w = Math.max(4, hx > 0 ? sx - o.x : o.x + o.w - sx); g.push({ v: sx }); }
        if (sy !== undefined) { h = Math.max(4, hy > 0 ? sy - o.y : o.y + o.h - sy); g.push({ h: sy }); }
      }
      setGuides(g);
      const lock = corner && (o.t === 'shape' || o.t === 'path' || o.t === 'chart' || o.t === 'table' ? e.shiftKey : !e.shiftKey);
      if (lock || (o.t === 'text' && corner)) { const k = g[0]?.v !== undefined ? w / o.w : g[0]?.h !== undefined ? h / o.h : Math.max(w / o.w, h / o.h); w = o.w * k; h = o.h * k; }
      const next = withEls([o.id], (q) => ({ ...q, w, h, ...(q.t === 'text' && corner ? { size: (o as typeof q).size * (w / o.w) } : {}) }) as El, before);
      const r = next.pages[pageI].els.find((q) => q.id === o.id)!;
      const s = turn(((r.w - o.w) / 2) * hx, ((r.h - o.h) / 2) * (hy || (o.t === 'text' ? 1 : 0)), o.rot);
      const cx = o.x + o.w / 2 + s.x, cy = o.y + o.h / 2 + s.y;
      setHint(`${Math.round(r.w)} × ${Math.round(r.h)}`);
      live(withEls([o.id], (q) => ({ ...q, x: cx - r.w / 2, y: cy - r.h / 2 }), next));
    }, () => { setHint(''); setGuides([]); commitFrom(before); });
  };
  const rotate = (ev: PE) => {
    ev.stopPropagation();
    const before = S().doc!, b = one ? { x: one.x, y: one.y, w: one.w, h: one.h } : bounds(els), cx = b.x + b.w / 2, cy = b.y + b.h / 2, p0 = at(ev), a0 = Math.atan2(p0.y - cy, p0.x - cx);
    follow(ev, (e) => {
      const p = at(e); let d = ((Math.atan2(p.y - cy, p.x - cx) - a0) * 180) / Math.PI;
      const base = one?.rot ?? 0, near = Math.round((base + d) / 45) * 45;
      if (e.shiftKey) d = Math.round((base + d) / 15) * 15 - base; else if (Math.abs(near - base - d) < 3) d = near - base;
      setHint(`${Math.round((((base + d) % 360) + 360) % 360)}°`);
      live(withEls(sel, (q) => { const v = turn(q.x + q.w / 2 - cx, q.y + q.h / 2 - cy, d); return { ...q, rot: Math.round((q.rot + d) * 10) / 10, x: cx + v.x - q.w / 2, y: cy + v.y - q.h / 2 }; }, before));
    }, () => { setHint(''); commitFrom(before); });
  };

  // ── Node editing
  const nodes = editing && one?.t === 'path' && one.id === editing ? one : null;
  const dragNode = (ev: PE, i: number, part: 'p' | 'i' | 'o') => {
    ev.stopPropagation();
    const before = S().doc!, o = nodes!, p0 = at(ev);
    if (part === 'p' && ev.altKey && o.pts.length > 2) { commit(withEls([o.id], (q) => refit({ ...(q as PathEl), pts: o.pts.filter((_, k) => k !== i) }))); return; }
    follow(ev, (e) => {
      const p = at(e), d = turn(p.x - p0.x, p.y - p0.y, -o.rot), dx = d.x / o.w, dy = d.y / o.h;
      live(withEls([o.id], (q) => ({ ...(q as PathEl), pts: o.pts.map((n, k) => {
        if (k !== i) return n;
        if (part === 'p') return { ...n, x: n.x + dx, y: n.y + dy };
        const s = part === 'o' ? 1 : -1, hx = (part === 'o' ? n.ox : n.ix) + dx, hy = (part === 'o' ? n.oy : n.iy) + dy;
        if (e.altKey) return part === 'o' ? { ...n, ox: hx, oy: hy } : { ...n, ix: hx, iy: hy };
        return { ...n, ox: hx * s, oy: hy * s, ix: -hx * s, iy: -hy * s };
      }) }), before));
    }, () => { live(withEls([o.id], (q) => refit(q as PathEl))); commitFrom(before); });
  };
  const smooth = (i: number) => {
    const P = nodes!.pts, n = P[i], a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length], flat = n.ox || n.oy || n.ix || n.iy;
    const v = flat ? { x: 0, y: 0 } : { x: (b.x - a.x) / 5, y: (b.y - a.y) / 5 };
    commit(withEls([nodes!.id], (q) => refit({ ...(q as PathEl), pts: P.map((m, k) => (k === i ? { ...n, ox: v.x, oy: v.y, ix: -v.x, iy: -v.y } : m)) })));
  };

  const drop = (e: React.DragEvent) => {
    e.preventDefault(); const id = e.dataTransfer.getData('offcut/asset'), a = assets.get(id);
    if (a) placeAsset(a, at(e)); else if (e.dataTransfer.files.length) void importImages([...e.dataTransfer.files], true, at(e));
  };
  const items = useMemo(() => page.els.map((e, i) => <Item key={e.id} e={e} i={i} off={editing === e.id && e.t === 'text'} tick={e.t === 'img' ? assets.get(e.src) : tick} />), [page.els, editing, assets, tick]);
  const text = editing && one?.t === 'text' && one.id === editing ? one : null;
  const frame = one ? one : els.length ? { ...bounds(els), rot: 0 } : null;
  const z = zoom, HS: [number, number][] = one?.t === 'text' ? [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, 0], [1, 0]] : one ? [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const cols = gridLines();
  const pen = draft.map((p) => ({ x: p.x, y: p.y, ox: p.ox, oy: p.oy, ix: -p.ox, iy: -p.oy }));

  return (
    <div className="stage-wrap">
      <div className="stage" ref={box} onPointerDownCapture={fingers} onPointerDown={down} onDoubleClick={dbl} onDragOver={(e) => e.preventDefault()} onDrop={drop} onPointerMove={(e) => tool === 'pen' && draft.length && setCursor(at(e))} data-tool={tool}>
        <div className="stage-pad">
          <div className="paper" ref={paper} style={{ width: doc.w * z, height: doc.h * z }}>
            <svg className="art" viewBox={`0 0 ${doc.w} ${doc.h}`} style={{ background: pageFill(page) }} role="img" aria-label={`Page ${pageI + 1} of ${doc.name}`}>{items}</svg>
            <svg className="over" viewBox={`0 0 ${doc.w * z} ${doc.h * z}`}>
              {cols.map((x, i) => i % 2 === 0 && <rect key={i} className="col" x={x * z} y={0} width={(cols[i + 1] - x) * z} height={doc.h * z} />)}
              {(['v', 'h'] as const).flatMap((k) => (doc.guides?.[k] ?? []).map((v, i) => { const d = k === 'v' ? `M${v * z} 0V${doc.h * z}` : `M0 ${v * z}H${doc.w * z}`; return <g key={k + i}><path className="set-guide" d={d} /><path className="grab" style={{ cursor: k === 'v' ? 'ew-resize' : 'ns-resize' }} d={d} onPointerDown={(e) => dragGuide(e, k, i)} /></g>; }))}
              {guides.map((g, i) => <path key={i} className="guide" d={g.v !== undefined ? `M${g.v * z} -20V${doc.h * z + 20}` : `M-20 ${g.h! * z}H${doc.w * z + 20}`} />)}
              {els.length > 1 && els.map((e) => <rect key={e.id} className="thin" x={e.x * z} y={e.y * z} width={e.w * z} height={e.h * z} transform={`rotate(${e.rot} ${(e.x + e.w / 2) * z} ${(e.y + e.h / 2) * z})`} />)}
              {marquee && <rect className="marquee" x={marquee.x * z} y={marquee.y * z} width={marquee.w * z} height={marquee.h * z} />}
              {frame && !text && !nodes && (
                <g transform={`translate(${frame.x * z} ${frame.y * z}) rotate(${frame.rot} ${(frame.w * z) / 2} ${(frame.h * z) / 2})`}>
                  <rect className="frame" width={frame.w * z} height={frame.h * z} strokeDasharray={locked ? '5 4' : undefined} />
                  {!locked && tool === 'select' && <>
                    <path className="frame" d={`M${(frame.w * z) / 2} 0V-22`} />
                    <circle className="knob rot" cx={(frame.w * z) / 2} cy={-26} r={7} onPointerDown={rotate} />
                    {HS.map(([x, y]) => <rect key={`${x}${y}`} className="knob" style={{ cursor: cursorFor(x, y, frame.rot) }} x={((x + 1) / 2) * frame.w * z - (x && y ? 6 : y ? 9 : 4)} y={((y + 1) / 2) * frame.h * z - (x && y ? 6 : x ? 9 : 4)} width={x && y ? 12 : y ? 18 : 8} height={x && y ? 12 : x ? 18 : 8} rx={4} onPointerDown={(e) => resize(e, x, y)} />)}
                  </>}
                </g>
              )}
              {nodes && (
                <g transform={`translate(${nodes.x * z} ${nodes.y * z}) rotate(${nodes.rot} ${(nodes.w * z) / 2} ${(nodes.h * z) / 2})`}>
                  <path className="frame" d={penPath(nodes.pts, nodes.closed, nodes.w * z, nodes.h * z)} />
                  {nodes.pts.map((p, i) => { const X = p.x * nodes.w * z, Y = p.y * nodes.h * z, hs = (['i', 'o'] as const).map((k) => [k, X + p[`${k}x`] * nodes.w * z, Y + p[`${k}y`] * nodes.h * z] as const);
                    return <g key={i}>{hs.map(([k, a, b]) => (a !== X || b !== Y) && <g key={k}><path className="frame" d={`M${X} ${Y}L${a} ${b}`} /><circle className="knob dot" cx={a} cy={b} r={5} onPointerDown={(e) => dragNode(e, i, k)} /></g>)}<rect className="knob" x={X - 5} y={Y - 5} width={10} height={10} onPointerDown={(e) => dragNode(e, i, 'p')} onDoubleClick={(e) => { e.stopPropagation(); smooth(i); }} /></g>; })}
                </g>
              )}
              {ink.length > 0 && <path fill="none" stroke={brush.color} strokeWidth={wide * z} strokeLinecap="round" strokeLinejoin="round" opacity={see} d={'M' + ink.map((p) => `${p.x * z} ${p.y * z}`).join('L') + (ink.length < 2 ? 'h.1' : '')} />}
              {draft.length > 0 && <g>
                <path className="penline" d={penPath(pen, false, z, z) + (cursor ? `L${cursor.x * z} ${cursor.y * z}` : '')} />
                {draft.map((p, i) => <g key={i}>{(p.ox || p.oy) && <path className="frame" d={`M${(p.x - p.ox) * z} ${(p.y - p.oy) * z}L${(p.x + p.ox) * z} ${(p.y + p.oy) * z}`} />}<rect className="knob" x={p.x * z - 5} y={p.y * z - 5} width={10} height={10} /></g>)}
              </g>}
            </svg>
            {text && <textarea className="type-in" autoFocus value={text.text} aria-label="Edit text" onFocus={(e) => e.target.select()} onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}
              onChange={(e) => { const v = e.target.value; commit(withEls([text.id], (q) => refill(q as TextEl, v)), 'type' + text.id); }}
              onSelect={(e) => { const { selectionStart: a, selectionEnd: b, value } = e.currentTarget; set({ range: b > a && b - a < value.length ? { id: text.id, a, b } : null }); }}
              onKeyDown={(e) => {
                const k = e.key.toLowerCase(); if (!(e.ctrlKey || e.metaKey) || (k !== 'b' && k !== 'i')) return;
                e.preventDefault(); const r = S().range, p = k === 'b' ? 'bold' : 'ital', now = text.runs?.filter((q) => r && q.a <= r.a && q.b >= r.b && q[p] !== undefined).at(-1)?.[p] ?? text[p]; styleText({ [p]: !now });
              }} onBlur={() => S().editing === text.id && set({ editing: null })}
              style={{ left: text.x * z, top: text.y * z, width: text.w * z + 1, paddingLeft: indent(text) * z, height: (text.h + text.size * 0.2) * z + 2, transform: `rotate(${text.rot}deg)`, font: `${text.ital ? 'italic ' : ''}${text.bold ? 700 : 400} ${text.size * z}px/${text.lh} "${text.font}", sans-serif`, letterSpacing: `${text.ls}em`, color: text.fill, textAlign: ({ l: 'left', c: 'center', r: 'right' } as const)[text.align], textTransform: text.upper ? 'uppercase' : 'none' }} />}
          </div>
        </div>
      </div>
      {rulers && <><Ruler side="h" size={doc.w} zoom={z} box={box} paper={paper} onDown={(e) => dragGuide(e, 'h')} /><Ruler side="v" size={doc.h} zoom={z} box={box} paper={paper} onDown={(e) => dragGuide(e, 'v')} /></>}
      {(hint || tool !== 'select' || nodes) && <p className="hint" role="status">{hint || (nodes ? 'Drag points and handles. Double-click a point to smooth it, Alt-click to remove it.' : tool === 'draw' ? <>Draw on the page.<span className="keys"> Hold Shift for a straight line. Press Esc when you’re done.</span></> : 'Click for corners, drag for curves. Click the first point to close, or press Enter to finish.')}</p>}
      <div className="zoom">
        <button onClick={() => zoomTo(zoom / 1.25)} aria-label="Zoom out"><Minus size={16} /></button>
        <button className="pct" onClick={() => zoomTo(1)} title="Show at 100%">{Math.round(zoom * 100)}%</button>
        <button onClick={() => zoomTo(zoom * 1.25)} aria-label="Zoom in"><Plus size={16} /></button>
        <button onClick={fit} aria-label="Fit page to window"><Maximize size={15} /></button>
      </div>
    </div>
  );
}
/** The ruler along the top pulls out level guides; the one down the side pulls out upright ones. */
function Ruler({ side, size, zoom, box, paper, onDown }: { side: 'h' | 'v'; size: number; zoom: number; box: React.RefObject<HTMLDivElement | null>; paper: React.RefObject<HTMLDivElement | null>; onDown: (e: PE) => void }) {
  const [off, setOff] = useState(0);
  useLayoutEffect(() => {
    const b = box.current!, f = () => { const p = paper.current!.getBoundingClientRect(), r = b.getBoundingClientRect(); setOff(side === 'h' ? p.left - r.left : p.top - r.top - 20); };
    f(); const t = requestAnimationFrame(f), o = new ResizeObserver(f); o.observe(b); b.addEventListener('scroll', f, { passive: true });
    return () => { cancelAnimationFrame(t); o.disconnect(); b.removeEventListener('scroll', f); };
  }, [zoom, size, side, box, paper]);
  const step = [5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((s) => s * zoom >= 56) ?? 5000, n = Math.floor(size / step);
  return <svg className={`rule ${side}`} onPointerDown={onDown} role="img" aria-label={side === 'h' ? 'Top ruler' : 'Side ruler'}>
    <g transform={side === 'h' ? `translate(${off} 0)` : `translate(0 ${off})`}>{Array.from({ length: n + 1 }, (_, i) => { const p = i * step * zoom; return side === 'h' ? <g key={i}><path d={`M${p} 0V20`} /><text x={p + 3} y={11}>{i * step}</text></g> : <g key={i}><path d={`M0 ${p}H20`} /><text transform={`translate(8 ${p + 3}) rotate(90)`}>{i * step}</text></g>; })}</g></svg>;
}
function cursorFor(x: number, y: number, rot: number) {
  const a = (((Math.atan2(y, x) * 180) / Math.PI + rot) % 180 + 180) % 180;
  return a < 22.5 || a >= 157.5 ? 'ew-resize' : a < 67.5 ? 'nwse-resize' : a < 112.5 ? 'ns-resize' : 'nesw-resize';
}
export { withPage };
