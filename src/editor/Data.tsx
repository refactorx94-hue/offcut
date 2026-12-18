import { useRef, type ClipboardEvent } from 'react';
import { Minus, Plus, Rows3, Table2 } from 'lucide-react';
import { mkChart, mkQr, mkTable, type ChartEl, type ChartKind, type QrEl, type TableEl } from '../core/model';
import { FONTS, customFonts, loadFont } from '../core/fonts';
import { parseTable, qrPath } from '../core/data';
import { elSvg } from '../core/render';
import { contrast } from '../core/remix';
import { S, add, asset, curPage, patch, useStore } from './store';
import { Color, Num } from './ui';

const KINDS: [ChartKind, string][] = [['bar', 'Columns'], ['row', 'Bars'], ['line', 'Line'], ['pie', 'Pie'], ['donut', 'Ring']];
const SAMPLE: [string, number][] = [['Mon', 12], ['Tue', 19], ['Wed', 9], ['Thu', 24]];
const CELLS = [['Item', 'Size', 'Price'], ['Small print', 'A5', '8.00'], ['Large print', 'A3', '18.00'], ['Postcards', 'Pack of 6', '5.00']];
/** New charts and tables pick a text colour that shows up on the page they land on. */
const ink = () => (contrast('#14201c', curPage().bg) > 4.5 ? '#14201c' : '#ffffff');
/** Leaves out any chart colour that would disappear into the page. */
const paints = () => ['#f2542d', '#2546c7', '#ffb21a', '#1f6b4a', '#f27ba5', '#7cc4d4', '#14201c', '#ffffff'].filter((c) => contrast(c, curPage().bg) > 1.5).slice(0, 6);
const spot = (kw: number, kh: number) => { const d = S().doc!, w = d.w * kw, h = Math.min(d.h * 0.7, d.w * kh); return [(d.w - w) / 2, (d.h - h) / 2, w, h, Math.min(d.w, d.h) * 0.036] as const; };

export function DataPanel({ onBulk }: { onBulk: () => void }) {
  return <><h2>Data</h2><h3>Charts</h3>
    <div className="grid3">{KINDS.map(([k, n]) => <button key={k} className="cell label" aria-label={`Add ${n.toLowerCase()} chart`} onClick={() => add(mkChart(k, SAMPLE, ...spot(0.7, 0.5), { ink: ink(), colors: paints() }))}>
      <svg viewBox="0 0 100 80" dangerouslySetInnerHTML={{ __html: elSvg(mkChart(k, SAMPLE.map(([, v]) => ['', v]), 0, 0, 100, k === 'pie' || k === 'donut' ? 120 : 80, k === 'line' ? 14 : 4, { vals: false, colors: ['#0f4a3a', '#d6006c', '#ffb21a', '#2546c7'] }), { asset, pfx: 'ck' }, 0) }} /><span>{n}</span></button>)}</div>
    <h3>Table</h3><button className="line-btn" onClick={() => { const [x, y, w, h, s] = spot(0.8, 0.45), c = ink(); add(mkTable(CELLS, x, y, w, h, s, { ink: c, hfill: c, hink: c === '#ffffff' ? '#14201c' : '#ffffff' })); }}><Table2 size={16} /> Add a table</button>
    <h3>QR code</h3><form className="row" onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('link')).trim(); if (!v) return; const d = S().doc!, s = Math.min(d.w, d.h) * 0.34; add(mkQr(v, (d.w - s) / 2, (d.h - s) / 2, s)); }}><input name="link" aria-label="Link or text for the QR code" placeholder="https://" required /><button className="line-btn">Add</button></form>
    <p className="sub">Made on your device. It never expires and tracks no one, because it holds the link itself.</p>
    <h3>From a spreadsheet</h3><p className="sub">Turn a list into many pages: name badges, certificates, price tags.</p><button className="main-btn" onClick={onBulk}><Rows3 size={16} /> Make many from a list</button></>;
}

function Grid({ rows, onChange, fixed }: { rows: string[][]; onChange: (r: string[][]) => void; fixed?: boolean }) {
  const cols = Math.max(1, ...rows.map((r) => r.length)), full = rows.map((r) => Array.from({ length: cols }, (_, c) => r[c] ?? ''));
  const paste = (e: ClipboardEvent, r: number, c: number) => {
    const s = e.clipboardData.getData('text/plain'); if (!/[\t\n]/.test(s.trim())) return;
    e.preventDefault(); const next = full.map((x) => [...x]);
    parseTable(s).slice(0, 60 - r).forEach((line, i) => { next[r + i] ??= Array<string>(cols).fill(''); line.slice(0, (fixed ? cols : 12) - c).forEach((v, k) => (next[r + i][c + k] = v)); });
    const w = Math.max(...next.map((x) => x.length)); onChange(next.map((x) => Array.from({ length: w }, (_, k) => x[k] ?? '')));
  };
  return <><div className="sheet-edit" style={{ gridTemplateColumns: `repeat(${cols}, minmax(64px, 1fr)) 30px` }}>
    {full.map((r, i) => [...r.map((v, c) => <input key={`${i}-${c}`} aria-label={`Row ${i + 1}, column ${c + 1}`} value={v} onPaste={(e) => paste(e, i, c)} onChange={(e) => onChange(full.map((x, k) => (k === i ? x.map((y, q) => (q === c ? e.target.value : y)) : x)))} />),
      <button key={`${i}-x`} className="icon" aria-label={`Remove row ${i + 1}`} disabled={full.length < 2} onClick={() => onChange(full.filter((_, k) => k !== i))}><Minus size={14} /></button>])}</div>
    <div className="chips"><button disabled={full.length >= 60} onClick={() => onChange([...full, Array<string>(cols).fill('')])}><Plus size={13} /> Row</button>{!fixed && <><button disabled={cols >= 12} onClick={() => onChange(full.map((r) => [...r, '']))}><Plus size={13} /> Column</button><button disabled={cols < 2} onClick={() => onChange(full.map((r) => r.slice(0, -1)))}><Minus size={13} /> Column</button></>}</div>
    <p className="sub">You can paste cells straight from a spreadsheet.</p></>;
}
function FontPick({ value }: { value: string }) {
  useStore((s) => s.fontsTick);
  return <label className="field"><span>Font</span><select value={value} onChange={async (v) => { const font = v.target.value; await loadFont(font); patch({ font }); }}>{[...customFonts, ...FONTS].map((f) => <option key={f}>{f}</option>)}</select></label>;
}
/** Reads "1,200", "£4.50" and "4,5" the way people mean them. */
export const toNum = (s: string) => { const v = parseFloat(s.replace(/[^\d.,-]/g, '').replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.')); return Number.isFinite(v) ? v : 0; };
export function ChartProps({ e }: { e: ChartEl }) {
  // Keeps half-typed numbers ("3.", "-") on screen instead of snapping them to 0.
  const typed = useRef(new Map<string, string>());
  const shown = e.rows.map(([l, v], i) => { const t = typed.current.get(`${e.id}${i}`); return [l, t !== undefined && toNum(t) === v ? t : String(v)]; });
  return <><label className="field"><span>Chart type</span><select value={e.kind} onChange={(v) => patch({ kind: v.target.value })}>{KINDS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
    <h3>Numbers</h3><Grid fixed rows={shown} onChange={(r) => { typed.current.clear(); r.forEach((x, i) => typed.current.set(`${e.id}${i}`, x[1])); patch({ rows: r.map((x) => [x[0], toNum(x[1])]) }, 'rows'); }} />
    <div className="chips"><button aria-pressed={e.vals} onClick={() => patch({ vals: !e.vals })}>Show values</button></div>
    {e.colors.slice(0, e.kind === 'line' ? 2 : Math.max(1, e.rows.length)).map((c, i) => <Color key={i} label={e.kind === 'line' ? ['Line', 'Points'][i] : e.rows[i]?.[0] || `Colour ${i + 1}`} value={c} onChange={(v) => patch({ colors: e.colors.map((x, k) => (k === i ? v : x)) }, 'cc' + i)} />)}
    <Color label="Text" value={e.ink} onChange={(v) => patch({ ink: v }, 'ink')} /><FontPick value={e.font} /><Num label="Text size" min={4} max={400} value={e.size} onChange={(size) => patch({ size }, 'size')} /></>;
}
export function TableProps({ e }: { e: TableEl }) {
  return <><h3>Cells</h3><Grid rows={e.cells} onChange={(cells) => patch({ cells }, 'cells')} />
    <div className="chips"><button aria-pressed={e.head} onClick={() => patch({ head: !e.head })}>Heading row</button></div>
    <FontPick value={e.font} /><Num label="Text size" min={4} max={400} value={e.size} onChange={(size) => patch({ size }, 'size')} />
    <Color label="Text" value={e.ink} onChange={(v) => patch({ ink: v }, 'ink')} />{e.head && <><Color label="Heading row" value={e.hfill} none onChange={(v) => patch({ hfill: v }, 'hfill')} /><Color label="Heading text" value={e.hink} onChange={(v) => patch({ hink: v }, 'hink')} /></>}
    <Color label="Every other row" value={e.alt} none onChange={(v) => patch({ alt: v }, 'alt')} /><Color label="Lines" value={e.line} none onChange={(v) => patch({ line: v }, 'line')} /></>;
}
export function QrProps({ e }: { e: QrEl }) {
  return <><label className="field"><span>Link or text</span><textarea rows={3} value={e.data} onChange={(v) => patch({ data: v.target.value }, 'qr')} /></label>
    {!qrPath(e.data) && <p className="err" role="alert">That’s too long for a QR code. Try a shorter link.</p>}
    <Color label="Squares" value={e.dark} onChange={(v) => patch({ dark: v }, 'dark')} /><Color label="Background" value={e.light} onChange={(v) => patch({ light: v }, 'light')} />
    {contrast(e.dark, e.light) < 4.5 && <p className="err" role="alert">Phones may not be able to read these two colours. Use a darker and a lighter one.</p>}</>;
}
