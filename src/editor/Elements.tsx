import { useEffect, useRef, useState } from 'react';
import { emptyFrame, mkGfx, mkGrid, mkIcon, mkShape, uid, type El, type ShapeKind } from '../core/model';
import { GFX } from '../core/graphics';
import { ART, artSvg } from '../core/art';
import { shapePath } from '../core/render';
import { S, add, set, toast, useStore } from './store';
import { Color, Slide } from './ui';

const SHAPES: ShapeKind[] = ['rect', 'ellipse', 'triangle', 'diamond', 'hexagon', 'star', 'burst', 'arch', 'heart', 'arrow', 'bubble', 'line'];
const SHAPE_NAME: Record<string, string> = { rect: 'Rectangle', ellipse: 'Circle' }, nameOf = (k: string) => SHAPE_NAME[k] ?? k;
type Box4 = [number, number, number, number];
const t = 1 / 3, nine: Box4[] = [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => [c * t, r * t, t, t] as Box4));
const GRIDS: [string, Box4[]][] = [
  ['Two side by side', [[0, 0, .5, 1], [.5, 0, .5, 1]]], ['Two stacked', [[0, 0, 1, .5], [0, .5, 1, .5]]],
  ['Three columns', [[0, 0, t, 1], [t, 0, t, 1], [t * 2, 0, t, 1]]], ['Three rows', [[0, 0, 1, t], [0, t, 1, t], [0, t * 2, 1, t]]],
  ['One tall, two small', [[0, 0, .6, 1], [.6, 0, .4, .5], [.6, .5, .4, .5]]], ['One wide, two small', [[0, 0, 1, .6], [0, .6, .5, .4], [.5, .6, .5, .4]]],
  ['Four', [[0, 0, .5, .5], [.5, 0, .5, .5], [0, .5, .5, .5], [.5, .5, .5, .5]]], ['One wide, three small', [[0, 0, 1, .64], [0, .64, t, .36], [t, .64, t, .36], [t * 2, .64, t, .36]]],
  ['Pinwheel', [[0, 0, .62, .38], [.62, 0, .38, .62], [.38, .62, .62, .38], [0, .38, .38, .62], [.38, .38, .24, .24]]],
  ['Brick', [[0, 0, .62, t], [.62, 0, .38, t], [0, t, .38, t], [.38, t, .62, t], [0, t * 2, .62, t], [.62, t * 2, .38, t]]],
  ['Six', [0, 1].flatMap((r) => [0, 1, 2].map((c) => [c * t, r / 2, t, .5] as Box4))], ['Nine', nine],
];
const FRAMES: (ShapeKind | 'polaroid')[] = ['ellipse', 'arch', 'heart', 'star', 'hexagon', 'burst', 'diamond', 'polaroid'];
type IconRow = [name: string, path: string, about: string];
const KINDS = ['All', 'Photo grids', 'Shapes', 'Icons', 'Artwork'] as const;

/** Drawn only when scrolled to: some of these pictures hold thousands of marks. */
function ArtCell({ k, onAdd }: { k: string; onAdd: () => void }) {
  const r = useRef<HTMLButtonElement>(null), [on, setOn] = useState(false), g = ART[k], s = 100 / Math.max(g.w, g.h);
  useEffect(() => { const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setOn(true); o.disconnect(); } }, { rootMargin: '200px' }); o.observe(r.current!); return () => o.disconnect(); }, []);
  return <button ref={r} className="cell" title={k} aria-label={`Add ${k}`} onClick={onAdd}><svg viewBox={`0 0 ${g.w * s} ${g.h * s}`} dangerouslySetInnerHTML={{ __html: on ? artSvg(k, g.c, g.w * s, g.h * s, `p${k.replace(/\W/g, '')}`) : '' }} /></button>;
}
/** Names first, then icons that only match by subject: "money" also finds the coins and the wallet. */
const findIcons = (all: IconRow[], ask: string) => (!ask ? all : [...all.filter((i) => i[0].startsWith(ask)), ...all.filter((i) => !i[0].startsWith(ask) && i[0].includes(ask)), ...all.filter((i) => !i[0].includes(ask) && i[2].includes(ask))]);

const put = (f: (s: number, x: number, y: number) => El) => { const d = S().doc!, s = Math.min(d.w, d.h) * 0.36; add(f(s, (d.w - s) / 2, (d.h - s) / 2)); };
function putGrid(cells: Box4[]) {
  const d = S().doc!, k = d.pages[S().page].els.length ? 0.8 : 1;
  add(...mkGrid(cells, { x: (d.w * (1 - k)) / 2, y: (d.h * (1 - k)) / 2, w: d.w * k, h: d.h * k }, Math.round(Math.min(d.w, d.h) * 0.018)));
  toast('Now add photos: each one drops into the next empty frame.');
}
function putFrame(k: (typeof FRAMES)[number]) {
  const d = S().doc!, s = Math.min(d.w, d.h) * 0.5, x = (d.w - s) / 2, y = (d.h - s) / 2;
  if (k !== 'polaroid') { add(emptyFrame(x, y, s, s, { mask: k })); return; }
  const gid = uid(), b = s * 0.07;
  add(mkShape('rect', x, y, s, s * 1.2, '#ffffff', { gid, shadow: true, name: 'Polaroid card' }), emptyFrame(x + b, y + b, s - 2 * b, s - 2 * b, { gid }));
}
export function Elements() {
  const [q, setQ] = useState(''), [kind, setKind] = useState<(typeof KINDS)[number]>('All'), [icons, setIcons] = useState<IconRow[]>([]), [more, setMore] = useState(1);
  useEffect(() => { void import('../core/icons.json').then((m) => setIcons(m.default as unknown as IconRow[])); }, []);
  const ask = q.trim().toLowerCase(), hit = (n: string) => n.toLowerCase().includes(ask), on = (k: (typeof KINDS)[number]) => kind === 'All' || kind === k;
  const shapes = on('Shapes') ? SHAPES.filter((k) => hit(nameOf(k))) : [], gfx = on('Artwork') ? Object.entries(GFX).filter(([k]) => hit(k)) : [], art = on('Artwork') ? Object.entries(ART).filter(([k]) => hit(k)) : [];
  const grids = on('Photo grids') ? GRIDS.filter(([k]) => hit(`${k} photo grid collage`)) : [], frames = on('Photo grids') ? FRAMES.filter((k) => hit(`${nameOf(k)} photo frame`)) : [];
  const named = on('Icons') ? findIcons(icons, ask) : [], room = (kind === 'Icons' ? 120 : 24) * more;
  return <><h2>Elements</h2><input className="search" type="search" placeholder="Search shapes, icons and artwork" aria-label="Search elements" value={q} onChange={(e) => { setQ(e.target.value); setMore(1); }} />
    <div className="chips" role="group" aria-label="Kind of element">{KINDS.map((k) => <button key={k} aria-pressed={k === kind} onClick={() => { setKind(k); setMore(1); }}>{k}</button>)}</div>
    {grids.length > 0 && <><h3>Photo grids</h3><div className="grid4">{grids.map(([k, cells]) => <button key={k} className="cell" title={k} aria-label={`Add photo grid: ${k}`} onClick={() => putGrid(cells)}><svg viewBox="0 0 100 100">{cells.map(([x, y, w, h], i) => <rect key={i} x={x * 100 + 2.5} y={y * 100 + 2.5} width={w * 100 - 5} height={h * 100 - 5} rx="3" fill="currentColor" opacity={i % 2 ? 0.55 : 0.85} />)}</svg></button>)}</div></>}
    {frames.length > 0 && <><h3>Photo frames</h3><div className="grid4">{frames.map((k) => <button key={k} className="cell" title={nameOf(k)} aria-label={`Add photo frame: ${nameOf(k)}`} onClick={() => putFrame(k)}><svg viewBox="-4 -4 108 108">{k === 'polaroid' ? <path fillRule="evenodd" d="M8 0H92V100H8ZM17 9V72H83V9Z" fill="currentColor" /> : <path d={shapePath(k, 100, 100)} fill="currentColor" opacity=".35" />}<path d="M30 60L45 44L56 55L63 48L73 60Z" fill="currentColor" /></svg></button>)}</div></>}
    {shapes.length > 0 && <><h3>Shapes</h3><div className="grid4">{shapes.map((k) => <button key={k} className="cell" title={nameOf(k)} aria-label={`Add ${nameOf(k)}`} onClick={() => put((s, x, y) => (k === 'line' ? mkShape('line', x, y + s / 2, s, Math.max(4, s * 0.02), '#14201c') : mkShape(k, x, y, s, s, '#f2542d')))}>
      <svg viewBox="-4 -4 108 108">{k === 'line' ? <path d="M0 50H100" stroke="currentColor" strokeWidth="6" /> : <path d={shapePath(k, 100, 100)} fill="currentColor" />}</svg></button>)}</div></>}
    {named.length > 0 && <><h3>Icons</h3><div className="grid6">{named.slice(0, room).map(([k, d]) => <button key={k} className="cell" title={k} aria-label={`Add ${k} icon`} onClick={() => put((s, x, y) => mkIcon(k, d, x + s * 0.15, y + s * 0.15, s * 0.7))}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg></button>)}</div>
      {named.length > room && <button className="line-btn" onClick={() => (kind === 'Icons' ? setMore(more + 1) : setKind('Icons'))}>{kind === 'Icons' ? 'Show more' : ask ? `All ${named.length} matches` : 'Browse all icons'}</button>}</>}
    {gfx.length > 0 && <><h3>Cut-outs</h3><div className="grid3">{gfx.map(([k, g]) => <button key={k} className="cell" title={k} aria-label={`Add ${k}`} onClick={() => put((s, x, y) => mkGfx(k, x, y, s, s, [...g.c]))}><svg viewBox="0 0 100 100" dangerouslySetInnerHTML={{ __html: g.d(g.c) }} /></button>)}</div></>}
    {art.length > 0 && <><h3>Drawn textures and pictures</h3><p className="sub">Engraved, stitched, inked, knitted. Stretch one and it draws more instead of distorting.</p><div className="grid3">{art.map(([k, g]) => <ArtCell key={k} k={k} onAdd={() => { const d = S().doc!, z = Math.min((d.w * 0.6) / g.w, (d.h * 0.6) / g.h), w = g.w * z, h = g.h * z; add(mkGfx(k, (d.w - w) / 2, (d.h - h) / 2, w, h, [...g.c])); }} />)}</div></>}
    {!shapes.length && !gfx.length && !art.length && !named.length && !grids.length && !frames.length && <p className="sub">Nothing called “{q}”. Draw your own with the pen tool, or upload an SVG under Media.</p>}</>;
}

export function Draw() {
  const brush = useStore((s) => s.brush), tool = useStore((s) => s.tool), up = (p: Partial<typeof brush>) => set({ brush: { ...brush, ...p }, tool: 'draw', sel: [], editing: null });
  useEffect(() => { set({ tool: 'draw', sel: [], editing: null }); return () => { if (S().tool === 'draw' && !matchMedia('(max-width: 860px)').matches) set({ tool: 'select' }); }; }, []);
  return <><h2>Draw</h2><p className="sub">Each stroke is its own layer. Select one later to move it, recolour it, or edit its points.</p>
    <div className="stack">{([['pen', 'Pen', 5, 1], ['marker', 'Marker', 12, 1], ['highlighter', 'Highlighter', 20, 0.4]] as const).map(([k, n, w, o]) => <button key={k} className="brush" aria-pressed={brush.kind === k && tool === 'draw'} onClick={() => up({ kind: k })}><svg viewBox="0 0 120 40" aria-hidden="true"><path d="M12 26C28 2 40 38 60 20S94 8 106 18" fill="none" stroke={brush.color} strokeWidth={w} strokeLinecap="round" opacity={o} /></svg><span>{n}</span></button>)}</div>
    <Slide label="Thickness" min={1} max={60} value={brush.size} onChange={(size) => up({ size })} /><Color label="Ink" value={brush.color} onChange={(color) => up({ color })} />
    {tool !== 'draw' && <button className="main-btn" onClick={() => up({})}>Keep drawing</button>}</>;
}
