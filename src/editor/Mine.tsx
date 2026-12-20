import { useEffect, useRef, useState } from 'react';
import { ArchiveRestore, ChartColumn, Download, FolderPen, History, ImageUp, LockOpen, Trash2 } from 'lucide-react';
import * as db from '../core/db';
import { download } from '../core/export';
import { canSlot, elName, foldersOf, words, type Doc, type El, type TextEl } from '../core/model';
import { FIT_FLOOR, refill } from '../core/render';
import { S, addAsset, asset, commit, freeLayout, importTemplates, intoFrame, readFile, saveTemplate, set, swapTemplate, templatesFile, toast, useStore, useTemplate, withEls } from './store';
import { Modal, Seg, Thumb, ago } from './ui';

const KIND: Partial<Record<El['t'], string>> = { text: 'Text', img: 'Photo', chart: 'Chart' };
const safe = (s: string) => s.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'template';

/** Keeps the open design as a private template, and asks which parts change every time. */
export function SaveTemplateDialog({ onClose }: { onClose: () => void }) {
  const doc = useStore((s) => s.doc)!, many = doc.pages.length > 1;
  const parts = doc.pages.flatMap((p, i) => p.els.filter((e) => canSlot(e) && !e.hidden).map((e) => ({ e, i })));
  const [old, setOld] = useState<Doc | null>(null), [how, setHow] = useState<'new' | 'update'>('new'), [name, setName] = useState(doc.name), [on, setOn] = useState(() => new Set(parts.filter(({ e }) => e.slot).map(({ e }) => e.id))), [hold, setHold] = useState(true), [busy, setBusy] = useState(false);
  useEffect(() => { if (doc.from) void db.get('docs', doc.from).then((t) => setOld(t?.tpl && !t.trashed ? t : null)); }, []);
  const flip = (id: string) => setOn((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const save = async () => {
    setBusy(true);
    try { await saveTemplate(name.trim() || 'Untitled', on, hold, how === 'update' ? old!.id : undefined); toast(how === 'update' ? 'Template updated. New copies will use this version.' : 'Saved. Find it on the home screen, under “My templates”.'); onClose(); }
    catch { toast('Couldn’t save the template. Free up some space on this device and try again.'); setBusy(false); }
  };
  return <Modal title="Save as template" onClose={onClose}><form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
    <p className="sub">Kept in this browser, where only you can see it. Each use opens a fresh copy.</p>
    {old && <Seg label="What to save" value={how} onChange={(v) => { setHow(v); setName(v === 'update' ? old.name : doc.name); setHold(v !== 'update' || !!old.hold); }} options={[['new', 'A new template'], ['update', 'Update the original']]} />}
    {how === 'update' && <p className="sub">This replaces “{old!.name}”. Designs you already made from it stay as they are, and you can bring the old version back from “My templates”.</p>}
    <label className="field"><span>Template name</span><input required maxLength={80} value={name} placeholder="BTC thumbnail" onChange={(e) => setName(e.target.value)} /></label>
    {parts.length > 0 && <fieldset className="slots"><legend>What changes each time? (optional)</legend>
      <div>{parts.map(({ e, i }) => <label className="check" key={e.id}><input type="checkbox" checked={on.has(e.id)} onChange={() => flip(e.id)} /><span>{elName(e)}</span><i>{KIND[e.t]}{many ? `, page ${i + 1}` : ''}</i></label>)}</div></fieldset>}
    {on.size > 0 && <label className="check"><input type="checkbox" checked={hold} onChange={(e) => setHold(e.target.checked)} /> Lock everything else in each copy</label>}
    <button className="main-btn" disabled={busy}>{busy ? 'Saving…' : how === 'update' ? 'Update template' : 'Save template'}</button></form></Modal>;
}

/** The short list of things to swap in a fresh copy. */
export function FillPanel() {
  const doc = useStore((s) => s.doc)!, page = useStore((s) => s.page), sel = useStore((s) => s.sel), many = doc.pages.length > 1, file = useRef<HTMLInputElement>(null), target = useRef({ id: '', i: 0 });
  useStore((s) => s.assets);
  const show = (id: string, i: number) => set({ page: i, sel: [id], editing: null, tool: 'select' });
  const swap = async (f: File) => { const { id, i } = target.current; try { const a = await addAsset(await readFile(f), f.name); if (S().doc?.id !== doc.id) return; show(id, i); intoFrame(id, a); } catch { toast(`Couldn’t open ${f.name}.`); } };
  return <><h2>Fill in</h2><p className="sub">Swap these and you’re done. Everything else stays as you designed it.</p>
    {doc.pages.some((p) => p.els.some((e) => e.held)) && <div className="held"><p className="sub">The rest is locked so it can’t move by accident.</p><button className="line-btn" onClick={() => { freeLayout(); toast('Unlocked. You can move everything now.'); }}><LockOpen size={15} /> Unlock the rest</button></div>}
    <input ref={file} type="file" hidden accept="image/*" aria-label="Photo for this placeholder" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void swap(f); }} />
    {doc.pages.map((p, i) => p.els.filter((e) => e.slot && !e.hidden).map((e) => <div className="slot" key={p.id + e.id} data-on={i === page && sel.includes(e.id)}>
      <b>{e.name || KIND[e.t]}{many ? `, page ${i + 1}` : ''}</b>
      {e.t === 'text' ? <><textarea rows={2} aria-label={e.name || 'Text'} value={e.text} onFocus={(x) => { show(e.id, i); x.target.select(); }} onChange={(x) => commit(withEls([e.id], (q) => refill(q as TextEl, x.target.value)), 'fill' + e.id)} />{e.fit && e.fit.now === e.size && e.size < e.fit.size && <span className="sub" role="status">{e.size <= e.fit.size * (FIT_FLOOR + 0.011) && e.h > e.fit.h + 1 ? 'Too long for its space, even at half size. Try fewer words.' : `Shrunk to ${Math.round((e.size / e.fit.size) * 100)}% so it fits.`}</span>}</>
        : e.t === 'img' ? <>{e.src && <img src={asset(e.src)} alt="" />}<button className="line-btn" onClick={() => { target.current = { id: e.id, i }; show(e.id, i); file.current!.click(); }}><ImageUp size={15} /> Choose a photo</button></>
        : <button className="line-btn" onClick={() => show(e.id, i)}><ChartColumn size={15} /> Change the numbers</button>}</div>))}</>;
}

export function MyTemplates({ list, reload, onRename }: { list: Doc[]; reload: () => void; onRename: (d: Doc) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [find, setFind] = useState(''), [folder, setFolder] = useState(''), [sort, setSort] = useState<'new' | 'name'>('new');
  const folders = foldersOf(list), here = folders.includes(folder) ? folder : '', asked = find.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = list.filter((d) => (!here || d.folder === here) && asked.every((w) => words(d).includes(w))).sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b.updated - a.updated));
  const keep = async (l: Doc[], n: string) => { try { download(await templatesFile(l), `${n}.offcut`); toast(`${n}.offcut downloaded.`); } catch { toast('Couldn’t make that file. Try one template at a time.'); } };
  return <><div className="mine-bar"><button className="line-btn" onClick={() => file.current!.click()}><ArchiveRestore size={15} /> Add from a file</button>{list.length > 0 && <button className="line-btn" onClick={() => void keep(list, `My templates ${new Date().toISOString().slice(0, 10)}`)}><Download size={15} /> Back up all</button>}
    <input ref={file} type="file" hidden accept=".offcut,application/json" aria-label="Template file" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f && (await importTemplates(f)) !== undefined) reload(); }} /></div>
    {list.length > 0 && <div className="find"><input type="search" aria-label="Search my templates" placeholder="Search names, or words inside" value={find} onChange={(e) => setFind(e.target.value)} /><select aria-label="Sort templates" value={sort} onChange={(e) => setSort(e.target.value as 'new' | 'name')}><option value="new">Newest first</option><option value="name">A to Z</option></select>
      {folders.length > 0 && <div className="chips" role="group" aria-label="Template folders">{['', ...folders].map((f) => <button key={f} aria-pressed={here === f} onClick={() => setFolder(f)}>{f || 'All folders'}</button>)}</div>}</div>}
    {list.length ? <>{!shown.length && <p className="sub">{find ? `Nothing matches “${find}”.` : 'Nothing in this folder.'}</p>}<ul className="docs mine">{shown.map((d) => <li key={d.id} data-mine={d.name}><button className="doc" aria-label={`Use ${d.name}`} onClick={() => void useTemplate(d).catch(() => toast('Couldn’t open a copy. Free up some space on this device and try again.'))}><span className="doc-box"><Thumb doc={d} page={d.pages[0]} box={148} /></span><b>{d.name}</b><i>{d.folder ? `${d.folder}, ` : ''}{d.w} × {d.h}, {ago(d.updated).toLowerCase()}</i></button>
      <div className="doc-acts"><button className="icon" aria-label={`Rename template ${d.name}`} title="Name and folder" onClick={() => onRename(d)}><FolderPen size={15} /></button>{d.prev && <button className="icon" aria-label={`Bring back the previous version of ${d.name}`} title="Bring back the previous version" onClick={async () => { try { await swapTemplate(d.id); reload(); toast('The previous version is back. Use the same button to undo that.'); } catch { toast('Couldn’t bring that version back.'); } }}><History size={15} /></button>}<button className="icon" aria-label={`Download template ${d.name}`} title="Download as a file" onClick={() => void keep([d], safe(d.name))}><Download size={15} /></button><button className="icon" aria-label={`Move template ${d.name} to the bin`} title="Move to the bin" onClick={async () => { await db.put('docs', { ...d, trashed: Date.now() }); reload(); toast('Moved to the bin. You can put it back from there.'); }}><Trash2 size={15} /></button></div></li>)}</ul>
      <p className="sub">Click one to open a fresh copy. To change a template, open it, edit, choose “Save as template”, then “Update the original”.</p></>
      : <p className="sub">No templates of your own yet. Open a design you’d like to reuse and choose “Save as template”.</p>}</>;
}
