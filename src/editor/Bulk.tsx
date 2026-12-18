import { useMemo, useState } from 'react';
import { FileUp } from 'lucide-react';
import { cloneEl, elName, uid, type El, type Page, type TextEl } from '../core/model';
import { parseTable } from '../core/data';
import { settle } from '../core/remix';
import { textHeight } from '../core/render';
import { openDoc, saveNow, useStore } from './store';
import { Modal, Thumb } from './ui';

const MAX = 300, hole = /\{\{\s*([^}]+?)\s*\}\}/g, same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Guesses which layer each column fills: by layer name, then by its current words, then biggest text first. */
function guess(head: string[], els: El[]) {
  const used = new Set<string>(), text = els.filter((e): e is TextEl => e.t === 'text').sort((a, b) => b.size - a.size), holes = new Set(text.flatMap((e) => [...e.text.matchAll(hole)].map((m) => m[1].toLowerCase())));
  const first = head.map((h) => {
    if (holes.has(h.trim().toLowerCase())) return '';
    const e = els.find((x) => !used.has(x.id) && (same(elName(x), h) || (x.t === 'text' && same(x.text, h)) || (x.t === 'qr' && /^(link|url|qr)/i.test(h))));
    if (e) used.add(e.id);
    return e?.id ?? '';
  });
  return first.some(Boolean) || holes.size ? first : head.map((_, i) => text[i]?.id ?? '');
}
function fill(p: Page, head: string[], row: string[], map: string[]): Page {
  return { ...p, id: uid(), els: p.els.map((e) => {
    const c = cloneEl(e), i = map.indexOf(e.id), v = i < 0 ? undefined : row[i] ?? '';
    if (c.t === 'qr') return v ? { ...c, data: v } : c;
    if (c.t !== 'text') return c;
    const text = v ?? c.text.replace(hole, (m, k: string) => { const j = head.findIndex((h) => same(h, k)); return j < 0 ? m : row[j] ?? ''; });
    return text === c.text ? c : settle({ ...c, text, runs: undefined }, textHeight(c));
  }) };
}
export function BulkDialog({ onClose }: { onClose: () => void }) {
  const doc = useStore((s) => s.doc)!, page = doc.pages[useStore((s) => s.page)], els = page.els.filter((e) => e.t === 'text' || e.t === 'qr');
  const [src, setSrc] = useState(''), [own, setOwn] = useState<{ head: string; map: string[] }>({ head: '', map: [] }), [busy, setBusy] = useState(false);
  const rows = useMemo(() => parseTable(src), [src]), head = rows[0] ?? [], body = rows.slice(1, MAX + 1), key = head.join('\n');
  const map = own.head === key ? own.map : guess(head, els), holes = els.some((e) => e.t === 'text' && e.text.match(hole)), able = body.length > 0 && (map.some(Boolean) || holes);
  const sig = map.join(), preview = useMemo(() => (able ? body.slice(0, 4).map((r) => fill(page, head, r, map)) : []), [rows, page, sig, able]);
  const go = async () => {
    setBusy(true); await saveNow();
    await openDoc({ ...doc, id: uid(), name: `${doc.name}, ${body.length} pages`, updated: Date.now(), pages: body.map((r) => fill(page, head, r, map)) }, true);
    onClose();
  };
  return <Modal title="Make many from a list" onClose={onClose} wide><div className="cutout"><div className="stack">
    <label className="field"><span>Paste rows from a spreadsheet. The first row names the columns.</span><textarea className="bulk-in" rows={8} value={src} placeholder={'Name, Role\nAisha Khan, Speaker\nLeo Marsh, Volunteer'} onChange={(e) => setSrc(e.target.value)} /></label>
    <label className="line-btn file-btn"><FileUp size={15} /> Open a CSV file<input type="file" accept=".csv,.tsv,.txt,text/csv" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setSrc(await f.text()); }} /></label>
    {preview.length > 0 && <div className="bulk-prev">{preview.map((p) => <Thumb key={p.id} doc={doc} page={p} box={150} />)}</div>}
  </div><div className="stack">
    {head.length > 0 && <><b>Where each column goes</b>{head.map((h, i) => <label className="field" key={i}><span>{h || `Column ${i + 1}`}</span><select value={map[i] ?? ''} onChange={(e) => setOwn({ head: key, map: head.map((_, k) => (k === i ? e.target.value : map[k] === e.target.value ? '' : map[k] ?? '')) })}><option value="">Nowhere</option>{els.map((e) => <option key={e.id} value={e.id}>{elName(e)}</option>)}</select></label>)}</>}
    <p className="sub">{els.length ? 'You can also type {{Name}} inside any text box, and it fills in from the column called Name. Long entries shrink to fit.' : 'This page has no text or QR code to fill. Add one first.'}</p>
    {rows.length > MAX + 1 && <p className="err" role="alert">Only the first {MAX} rows are used.</p>}
    <button className="main-btn" disabled={!able || busy} onClick={() => void go()}>{busy ? 'Making pages…' : body.length ? `Make ${body.length} ${body.length === 1 ? 'page' : 'pages'}` : 'Make pages'}</button>
    <p className="sub">They open as a new design. This one stays as it is.</p>
  </div></div></Modal>;
}
