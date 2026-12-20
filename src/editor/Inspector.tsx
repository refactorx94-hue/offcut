import { useState } from 'react';
import { AlignCenter, AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalSpaceAround, AlignLeft, AlignRight, AlignStartHorizontal, AlignStartVertical, AlignVerticalSpaceAround, ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, Bold, BookmarkPlus, CaseUpper, Copy, Eye, EyeOff, Group, Italic, List, ListOrdered, Lock, LockOpen, Spline, Trash2, Ungroup, X } from 'lucide-react';
import { canSlot, elName, type Anim, type El, type ImgEl, type TextEl, type TextFx } from '../core/model';
import { FONTS, customFonts, loadFont } from '../core/fonts';
import { papers } from '../core/graphics';
import { S, add, commit, copies, group, order, patch, pick, remove, selected, set, setRulers, styleText, useStore, withEls, withPage } from './store';
import { bounds } from './Stage';
import { ChartProps, QrProps, TableProps } from './Data';
import { GridProps, ImgProps, isGrid, type PhotoTools } from './Photo';
import { Blend, Color, Num, Seg, Slide } from './ui';

export function align(how: 'l' | 'cx' | 'r' | 't' | 'cy' | 'b' | 'dx' | 'dy') {
  const els = selected().filter((e) => !e.locked), d = S().doc!; if (!els.length) return;
  const bs = new Map(els.map((e) => [e.id, bounds([e])])), all = els.length > 1 ? bounds(els) : { x: 0, y: 0, w: d.w, h: d.h };
  const move = new Map<string, [number, number]>();
  if (how === 'dx' || how === 'dy') {
    const p = how === 'dx' ? 'x' : 'y', s = how === 'dx' ? 'w' : 'h', list = [...els].sort((a, b) => bs.get(a.id)![p] - bs.get(b.id)![p]);
    const gap = (all[s] - list.reduce((t, e) => t + bs.get(e.id)![s], 0)) / Math.max(1, list.length - 1); let at = all[p];
    for (const e of list) { const b = bs.get(e.id)!, k = at - b[p]; move.set(e.id, how === 'dx' ? [k, 0] : [0, k]); at += b[s] + gap; }
  } else for (const e of els) {
    const b = bs.get(e.id)!;
    move.set(e.id, how === 'l' ? [all.x - b.x, 0] : how === 'r' ? [all.x + all.w - b.x - b.w, 0] : how === 'cx' ? [all.x + all.w / 2 - b.x - b.w / 2, 0] : how === 't' ? [0, all.y - b.y] : how === 'b' ? [0, all.y + all.h - b.y - b.h] : [0, all.y + all.h / 2 - b.y - b.h / 2]);
  }
  commit(withEls([...move.keys()], (e) => ({ ...e, x: e.x + move.get(e.id)![0], y: e.y + move.get(e.id)![1] })));
}
const ANIMS: [Anim, string][] = [['none', 'None'], ['fade', 'Fade'], ['rise', 'Rise'], ['drop', 'Drop'], ['pop', 'Pop'], ['wipe', 'Wipe']];

export default function Inspector({ onTemplate, ...tools }: PhotoTools & { onTemplate: () => void }) {
  const [tab, setTab] = useState<'design' | 'layers'>('design'), doc = useStore((s) => s.doc)!, sel = useStore((s) => s.sel), pageI = useStore((s) => s.page);
  const els = doc.pages[pageI].els.filter((e) => sel.includes(e.id)), one = els.length === 1 ? els[0] : null;
  return <aside className="inspector" aria-label="Properties">
    <div className="tabs" role="tablist"><button role="tab" aria-selected={tab === 'design'} onClick={() => setTab('design')}>{els.length ? 'Selection' : 'Page'}</button><button role="tab" aria-selected={tab === 'layers'} onClick={() => setTab('layers')}>Layers</button></div>
    <div className="insp-body">{tab === 'layers' ? <Layers /> : els.length ? <Props els={els} one={one} tools={tools} /> : <PageProps onTemplate={onTemplate} />}</div>
  </aside>;
}
function PageProps({ onTemplate }: { onTemplate: () => void }) {
  const doc = useStore((s) => s.doc)!, i = useStore((s) => s.page), p = doc.pages[i], rulers = useStore((s) => s.rulers), g = doc.guides ?? { v: [], h: [] };
  const putGuides = (guides: { v: number[]; h: number[] }, key = '') => commit({ ...doc, guides }, key);
  return <><Color label="Background" value={p.bg} onChange={(bg) => commit(withPage((q) => ({ ...q, bg })), 'bg')} /><Blend from={p.bg} g={p.g} onChange={(g, k) => commit(withPage((q) => ({ ...q, g })), k)} />
    <h3>Animation</h3><p className="sub">Plays in Present. Applies to everything on this page.</p>
    <div className="chips">{ANIMS.map(([a, n]) => <button key={a} onClick={() => commit(withPage((q) => ({ ...q, els: q.els.map((e) => ({ ...e, anim: a })) })))} aria-pressed={p.els.length > 0 && p.els.every((e) => (e.anim ?? 'none') === a)}>{n}</button>)}</div>
    <h3>Page</h3><p className="sub">{doc.w} × {doc.h} px{doc.mm ? `, prints ${Math.round(doc.mm)} × ${Math.round((doc.mm * doc.h) / doc.w)} mm` : ''}</p>
    <button className="line-btn" onClick={onTemplate}><BookmarkPlus size={15} /> Save as template</button>
    <h3>Speaker notes</h3><textarea rows={3} aria-label="Speaker notes" placeholder="Only you see these, in the presenter window" value={p.notes ?? ''} onChange={(e) => commit(withPage((q) => ({ ...q, notes: e.target.value || undefined })), 'notes')} />
    <h3>Rulers and guides</h3><label className="check"><input type="checkbox" checked={rulers} onChange={(e) => setRulers(e.target.checked)} /> Show rulers</label>
    <p className="sub">{rulers ? 'Drag a guide out of either ruler, or add one at an exact place. Layers snap to it.' : 'Rulers let you pull out guides that layers snap to.'}</p>
    <div className="row"><button className="line-btn" onClick={() => putGuides({ ...g, v: [...g.v, Math.round(doc.w / 2)] })}>Upright guide</button><button className="line-btn" onClick={() => putGuides({ ...g, h: [...g.h, Math.round(doc.h / 2)] })}>Level guide</button></div>
    {(['v', 'h'] as const).flatMap((k) => g[k].map((at, i) => <div className="row" key={k + i}><Num label={k === 'v' ? 'From left' : 'From top'} unit="px" min={0} max={k === 'v' ? doc.w : doc.h} value={at} onChange={(v) => putGuides({ ...g, [k]: g[k].map((x, j) => (j === i ? v : x)) }, 'guide')} /><button className="icon" aria-label="Remove guide" onClick={() => putGuides({ ...g, [k]: g[k].filter((_, j) => j !== i) })}><X size={15} /></button></div>))}
    <label className="check"><input type="checkbox" checked={!!doc.grid} onChange={(e) => commit({ ...doc, grid: e.target.checked ? { cols: 6, margin: Math.round(doc.w * 0.06), gutter: Math.round(doc.w * 0.02) } : undefined })} /> Column grid</label>
    {doc.grid && <div className="stack">{([['cols', 'Columns', 1, 24], ['margin', 'Margin', 0, Math.round(doc.w / 3)], ['gutter', 'Gap', 0, Math.round(doc.w / 10)]] as const).map(([k, n, lo, hi]) => <Num key={k} label={n} min={lo} max={hi} value={doc.grid![k]} onChange={(v) => commit({ ...doc, grid: { ...doc.grid!, [k]: Math.round(v) } }, 'grid' + k)} />)}</div>}</>;
}
function Props({ els, one, tools }: { els: El[]; one: El | null; tools: PhotoTools }) {
  const ids = els.map((e) => e.id), e0 = els[0], allText = els.every((e) => e.t === 'text'), locked = els.every((e) => e.locked), grouped = !!e0.gid && els.every((e) => e.gid === e0.gid);
  return <>
    <div className="actions">
      <button className="icon" title="Duplicate (Ctrl D)" aria-label="Duplicate" onClick={() => add(...copies(els, S().doc!.w * 0.02))}><Copy size={16} /></button>
      <button className="icon" title={locked ? 'Unlock' : 'Lock'} aria-label={locked ? 'Unlock' : 'Lock'} aria-pressed={locked} onClick={() => patch({ locked: !locked })}>{locked ? <Lock size={16} /> : <LockOpen size={16} />}</button>
      {els.length > 1 && <button className="icon" title={grouped ? 'Ungroup' : 'Group (Ctrl G)'} aria-label={grouped ? 'Ungroup' : 'Group'} onClick={() => group(!grouped)}>{grouped ? <Ungroup size={16} /> : <Group size={16} />}</button>}
      <button className="icon" title="Forward ( ] )" aria-label="Bring forward" onClick={() => order('up')}><ArrowUp size={16} /></button><button className="icon" title="Backward ( [ )" aria-label="Send backward" onClick={() => order('down')}><ArrowDown size={16} /></button>
      <button className="icon" title="To front" aria-label="Bring to front" onClick={() => order('top')}><ArrowUpToLine size={16} /></button><button className="icon" title="To back" aria-label="Send to back" onClick={() => order('bottom')}><ArrowDownToLine size={16} /></button>
      <button className="icon" title="Delete" aria-label="Delete" onClick={remove}><Trash2 size={16} /></button>
    </div>
    {allText && <TextProps e={e0 as TextEl} />}
    {one?.t === 'shape' && <><Color label="Fill" value={one.fill} none={one.kind !== 'line'} onChange={(fill) => patch({ fill }, 'fill')} /><Blend from={one.fill} g={one.g} onChange={(g, k) => patch({ g }, k)} />
      {one.kind !== 'line' && <><Color label="Outline" value={one.sw ? one.stroke : 'none'} none onChange={(c) => patch(c === 'none' ? { sw: 0, stroke: 'none' } : { stroke: c, sw: one.sw || Math.max(2, Math.round(S().doc!.w / 200)) }, 'stroke')} />{one.sw > 0 && <Slide label="Outline width" min={1} max={80} value={one.sw} onChange={(sw) => patch({ sw }, 'sw')} />}</>}
      {one.kind === 'rect' && <Slide label="Corner radius" min={0} max={Math.round(Math.min(one.w, one.h) / 2)} value={one.r} onChange={(r) => patch({ r }, 'r')} />}</>}
    {one?.t === 'path' && <><button className="line-btn" onClick={() => set({ editing: one.id })}><Spline size={15} /> Edit points</button><Color label="Fill" value={one.fill} none onChange={(fill) => patch({ fill }, 'fill')} /><Blend from={one.fill} g={one.g} onChange={(g, k) => patch({ g }, k)} /><Color label="Line" value={one.sw ? one.stroke : 'none'} none onChange={(c) => patch(c === 'none' ? { sw: 0 } : { stroke: c, sw: one.sw || 6 }, 'stroke')} />{one.sw > 0 && <Slide label="Line width" min={1} max={120} value={one.sw} onChange={(sw) => patch({ sw }, 'sw')} />}
      <div className="chips"><button aria-pressed={one.closed} onClick={() => patch({ closed: !one.closed })}>Closed shape</button></div></>}
    {one?.t === 'gfx' && papers(one.key)?.map((d, i) => <Color key={i} label={papers(one.key)!.length > 1 ? `Paper ${i + 1}` : 'Paper'} value={one.c[i] ?? d} onChange={(c) => patch({ c: papers(one.key)!.map((x, k) => (k === i ? c : one.c[k] ?? x)) }, 'gc' + i)} />)}
    {one?.t === 'icon' && <><Color label="Line" value={one.c} onChange={(c) => patch({ c }, 'ic')} /><Slide label="Line thickness" min={0.5} max={4} step={0.1} value={one.sw} onChange={(sw) => patch({ sw }, 'isw')} /><Color label="Fill" value={one.fill} none onChange={(fill) => patch({ fill }, 'ifill')} /></>}
    {isGrid(els) && <GridProps els={els as ImgEl[]} />}
    {one?.t === 'chart' && <ChartProps key={one.id} e={one} />}{one?.t === 'table' && <TableProps e={one} />}{one?.t === 'qr' && <QrProps e={one} />}
    {one?.t === 'img' && <ImgProps key={one.id} e={one} {...tools} />}
    <h3>Position</h3>
    {one && <div className="quad"><Num label="X" value={one.x} onChange={(x) => patch({ x }, 'x')} /><Num label="Y" value={one.y} onChange={(y) => patch({ y }, 'y')} /><Num label="W" min={1} value={one.w} onChange={(w) => patch({ w }, 'w')} />{one.t !== 'text' && <Num label="H" min={1} value={one.h} onChange={(h) => patch({ h }, 'h')} />}<Num label="Angle" unit="°" value={one.rot} onChange={(rot) => patch({ rot }, 'rot')} /></div>}
    <div className="aligns" role="group" aria-label={one ? 'Align to page' : 'Align selection'}>
      {([['l', AlignStartVertical, 'Left'], ['cx', AlignCenterVertical, 'Centre'], ['r', AlignEndVertical, 'Right'], ['t', AlignStartHorizontal, 'Top'], ['cy', AlignCenterHorizontal, 'Middle'], ['b', AlignEndHorizontal, 'Bottom']] as const).map(([k, I, n]) => <button key={k} className="icon" title={n} aria-label={`Align ${n.toLowerCase()}`} onClick={() => align(k)}><I size={16} /></button>)}
      {els.length > 2 && <><button className="icon" title="Space out across" aria-label="Space out across" onClick={() => align('dx')}><AlignHorizontalSpaceAround size={16} /></button><button className="icon" title="Space out down" aria-label="Space out down" onClick={() => align('dy')}><AlignVerticalSpaceAround size={16} /></button></>}
    </div>
    <h3>Finish</h3>
    <Slide label="Opacity" min={0} max={1} step={0.01} value={e0.op} show={`${Math.round(e0.op * 100)}%`} onChange={(op) => patch({ op }, 'op' + ids.length)} />
    <div className="chips"><button aria-pressed={!!e0.shadow} onClick={() => patch({ shadow: !e0.shadow })}>Paper shadow</button></div>
    {one && canSlot(one) && <><h3>My template</h3><label className="check"><input type="checkbox" checked={!!one.slot} onChange={(x) => patch({ slot: x.target.checked || undefined, ...(one.held ? { held: undefined, locked: undefined } : {}) })} /> Placeholder to swap in each copy</label></>}
    <h3>Animation</h3><div className="chips">{ANIMS.map(([a, n]) => <button key={a} aria-pressed={els.every((e) => (e.anim ?? 'none') === a)} onClick={() => patch({ anim: a })}>{n}</button>)}</div>
  </>;
}
function TextProps({ e }: { e: TextEl }) {
  useStore((s) => s.fontsTick);
  const range = useStore((s) => s.range), part = range?.id === e.id && range.b <= e.text.length ? range : null;
  // What the highlighted letters look like now, falling back to the whole box.
  const own = part && Object.assign({}, ...(e.runs ?? []).filter((r) => r.a <= part.a && r.b >= part.b)) as Partial<TextEl> | null;
  const st = { bold: own?.bold ?? e.bold, ital: own?.ital ?? e.ital, fill: own?.fill ?? e.fill, ls: own?.ls ?? e.ls };
  return <>
    {part ? <p className="part"><span>Styling “{e.text.slice(part.a, part.b)}”</span><button className="icon" aria-label="Style the whole text box instead" onClick={() => set({ range: null })}><X size={15} /></button></p> : <p className="sub">Double-click the text and highlight a few letters to style just those.</p>}
    <label className="field"><span>Font</span><select value={e.font} onChange={async (v) => { const font = v.target.value; await loadFont(font); patch({ font }); }}>{[...customFonts, ...FONTS].map((f) => <option key={f} style={{ fontFamily: `"${f}"` }}>{f}</option>)}</select></label>
    <div className="row"><Num label="Size" min={1} max={2000} value={e.size} onChange={(size) => patch({ size }, 'size')} />
      <div className="seg"><button aria-pressed={!!st.bold} aria-label="Bold" title="Bold (Ctrl B)" onClick={() => styleText({ bold: !st.bold })}><Bold size={15} /></button><button aria-pressed={!!st.ital} aria-label="Italic" title="Italic (Ctrl I)" onClick={() => styleText({ ital: !st.ital })}><Italic size={15} /></button><button aria-pressed={!!e.upper} aria-label="Capitals" title="Capitals" onClick={() => patch({ upper: !e.upper })}><CaseUpper size={16} /></button></div></div>
    <Seg label="Alignment" value={e.align} onChange={(align) => patch({ align })} options={[['l', <AlignLeft size={16} />, 'Left'], ['c', <AlignCenter size={16} />, 'Centre'], ['r', <AlignRight size={16} />, 'Right']]} />
    <Color label="Colour" value={st.fill} onChange={(fill) => styleText({ fill }, 'fill')} />{!part && <Blend from={e.fill} g={e.g} onChange={(g, k) => patch({ g }, k)} />}
    <Slide label="Letter spacing" min={-0.2} max={0.6} step={0.005} value={st.ls} show={`${Math.round(st.ls * 1000) / 10}%`} onChange={(ls) => styleText({ ls }, 'ls')} />
    <Slide label="Line spacing" min={0.7} max={2.5} step={0.01} value={e.lh} onChange={(lh) => patch({ lh }, 'lh')} /><Slide label="Paragraph spacing" min={0} max={3} step={0.05} value={e.ps ?? 0} onChange={(ps) => patch({ ps }, 'ps')} />
    <Seg label="List" value={e.list ?? 'none'} onChange={(v) => patch({ list: v === 'none' ? undefined : v })} options={[['none', 'No list'], ['dot', <List size={16} />, 'Bulleted list'], ['num', <ListOrdered size={16} />, 'Numbered list']]} />
    {(e.runs?.length ?? 0) > 0 && <button className="text-btn" onClick={() => patch({ runs: undefined })}>Clear part styling</button>}
    <Slide label="Curve" min={-100} max={100} value={e.curve} onChange={(curve) => patch({ curve: Math.abs(curve) < 4 ? 0 : curve }, 'curve')} />
    <h3>Effect</h3><div className="chips">{([['none', 'None'], ['shadow', 'Shadow'], ['outline', 'Outline'], ['echo', 'Echo'], ['block', 'Block'], ['extrude', '3D'], ['misprint', 'Misprint'], ['hollow', 'Hollow'], ['neon', 'Neon'], ['slice', 'Slices']] as [TextFx, string][]).map(([f, n]) => <button key={f} aria-pressed={e.fx === f} onClick={() => patch({ fx: f })}>{n}</button>)}</div>
    {e.fx !== 'none' && <Color label="Effect colour" value={e.fxc} onChange={(fxc) => patch({ fxc }, 'fxc')} />}
  </>;
}
function Layers() {
  const doc = useStore((s) => s.doc)!, i = useStore((s) => s.page), sel = useStore((s) => s.sel), els = doc.pages[i].els, [drag, setDrag] = useState<string | null>(null), [over, setOver] = useState<string | null>(null), [naming, setNaming] = useState<string | null>(null);
  const drop = (to: string) => {
    setOver(null); if (!drag || drag === to) return;
    commit(withPage((p) => { const a = p.els.findIndex((e) => e.id === drag), b = p.els.findIndex((e) => e.id === to), l = [...p.els], [m] = l.splice(a, 1); l.splice(b, 0, m); return { ...p, els: l }; }));
  };
  const flag = (e: El, p: Partial<El>) => commit(withEls([e.id], (q) => ({ ...q, ...p }) as El));
  if (!els.length) return <p className="sub">This page is empty. Everything you add shows up here, top layer first.</p>;
  return <ul className="layers">{[...els].reverse().map((e) => <li key={e.id} draggable={naming !== e.id} aria-current={sel.includes(e.id)} className={(over === e.id ? 'over ' : '') + (e.gid ? 'in-group ' : '') + (e.hidden ? 'off' : '')}
    onDragStart={(v) => { setDrag(e.id); v.dataTransfer.effectAllowed = 'move'; }} onDragOver={(v) => { v.preventDefault(); setOver(e.id); }} onDragEnd={() => { setDrag(null); setOver(null); }} onDrop={() => drop(e.id)}>
    {naming === e.id ? <input autoFocus defaultValue={elName(e)} aria-label="Layer name" onKeyDown={(k) => { k.stopPropagation(); if (k.key === 'Enter' || k.key === 'Escape') k.currentTarget.blur(); }} onBlur={(v) => { flag(e, { name: v.target.value.trim() || undefined }); setNaming(null); }} />
      : <button className="layer-name" onClick={(v) => (v.shiftKey || v.ctrlKey ? pick(e.id, true) : set({ sel: [e.id], editing: null }))} onDoubleClick={() => setNaming(e.id)} title="Double-click to rename">{elName(e)}</button>}
    <button className="icon" aria-label={e.hidden ? 'Show layer' : 'Hide layer'} onClick={() => flag(e, { hidden: !e.hidden })}>{e.hidden ? <EyeOff size={15} /> : <Eye size={15} />}</button>
    <button className="icon" aria-label={e.locked ? 'Unlock layer' : 'Lock layer'} onClick={() => flag(e, { locked: !e.locked })}>{e.locked ? <Lock size={14} /> : <LockOpen size={14} />}</button>
  </li>)}</ul>;
}
