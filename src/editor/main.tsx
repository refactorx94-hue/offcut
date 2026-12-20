import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, BookmarkPlus, Brush, ListChecks, ChartColumn, Frame, FolderPen, Minus, Pencil, Sparkles, Copy, Download, FileUp, History as HistoryIcon, House, Image as ImageIcon, LayoutTemplate, MonitorDown, Palette, PenTool, Play, Plus, Redo2, Scaling, Shapes, SlidersHorizontal, Trash2, Type, Undo2, X } from 'lucide-react';
import { SIZES, mkDoc, scaleInner, uid, type Doc, type El, type ImgEl } from '../core/model';
import { loadFont } from '../core/fonts';
import { TEMPLATES, findTemplates, sample } from '../core/templates';
import * as db from '../core/db';
import { S, add, addPage, asset, boot, closeDoc, commit, copies, curPage, group, importImages, holdsTemplates, importProject, importTemplates, openDoc, order, patch, redo, remove, saveNow, selected, set, toast, undo, useStore, withEls } from './store';
import { CutoutDialog, ExportDialog, ResizeDialog } from './Dialogs';
import { Present } from './Present';
import { Community, ShareDialog } from './Community';
import { EraseDialog } from './Erase';
import { MyTemplates, SaveTemplateDialog } from './Mine';
import { MockupDialog } from './Mockup';
import Inspector from './Inspector';
import { Finder, Panel, type Tab } from './Panels';
import { BulkDialog } from './Bulk';
import Stage from './Stage';
import { Modal, Thumb, ago } from './ui';
import './editor.css';

const RAIL: [Tab, typeof Type, string][] = [['templates', LayoutTemplate, 'Templates'], ['remix', Sparkles, 'Remix'], ['elements', Shapes, 'Elements'], ['draw', Brush, 'Draw'], ['text', Type, 'Text'], ['images', ImageIcon, 'Media'], ['data', ChartColumn, 'Data'], ['brand', Palette, 'Brand'], ['history', HistoryIcon, 'Versions']];
let clip: El[] = [];
type Dlg = 'bulk' | 'export' | 'resize' | 'present' | 'mockup' | 'share' | 'template' | { cut: ImgEl } | { erase: ImgEl } | null;

function Editor() {
  const doc = useStore((s) => s.doc)!, page = useStore((s) => s.page), saved = useStore((s) => s.saved), past = useStore((s) => s.past.length), future = useStore((s) => s.future.length), tool = useStore((s) => s.tool), sel = useStore((s) => s.sel);
  const slots = doc.pages.some((p) => p.els.some((e) => e.slot && !e.hidden));
  const phone = () => matchMedia('(max-width: 860px)').matches;
  const [tab, setTab] = useState<Tab | null>(() => (doc.from && slots ? 'fill' : phone() ? null : 'templates')), [dlg, setDlg] = useState<Dlg>(null), [props, setProps] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (t.closest('input:not([type=range]):not([type=checkbox]), textarea, select, dialog, .present')) return;
      const m = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), els = selected(); let hit = true;
      if (m && k === 'z') e.shiftKey ? redo() : undo();
      else if (m && k === 'y') redo();
      else if (m && k === 's') void saveNow().then(() => db.snapshot(S().doc!, 'Saved version')).then(() => toast('Saved, with a version you can come back to.'));
      else if (m && k === 'a') set({ sel: curPage().els.filter((q) => !q.locked && !q.hidden).map((q) => q.id) });
      else if (m && k === 'c' && els.length) clip = structuredClone(els);
      else if (m && k === 'x' && els.length) { clip = structuredClone(els); remove(); }
      else if (m && k === 'd' && els.length) add(...copies(els, doc.w * 0.02));
      else if (m && k === 'g' && els.length) group(!e.shiftKey);
      else if (m && k === 'b' && els.some((q) => q.t === 'text')) patch({ bold: !(els.find((q) => q.t === 'text') as { bold?: boolean }).bold });
      else if (m && k === 'i' && els.some((q) => q.t === 'text')) patch({ ital: !(els.find((q) => q.t === 'text') as { ital?: boolean }).ital });
      else if (m) hit = false;
      else if ((k === 'delete' || k === 'backspace') && els.length) remove();
      else if (k.startsWith('arrow') && els.length) { const d = e.shiftKey ? 10 : 1, x = k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0, y = k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0; commit(withEls(els.filter((q) => !q.locked).map((q) => q.id), (q) => ({ ...q, x: q.x + x, y: q.y + y })), 'nudge'); }
      else if (k === ']') order('up'); else if (k === '[') order('down');
      else if (k === 'p') set({ tool: 'pen', sel: [], editing: null }); else if (k === 'v') set({ tool: 'select' });
      else if (k === 'b') setTab('draw');
      else if (k === 'escape') { if (S().tool === 'draw') { set({ tool: 'select' }); setTab((t) => (t === 'draw' ? null : t)); } else set(S().editing ? { editing: null } : { sel: [] }); }
      else if (k === 'enter' && els.length === 1 && (els[0].t === 'text' || els[0].t === 'path') && !t.closest('button')) set({ editing: els[0].id });
      else hit = false;
      if (hit) e.preventDefault();
    };
    const paste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, textarea')) return;
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.length) void importImages(files, true); else if (clip.length) add(...copies(clip, doc.w * 0.02));
    };
    addEventListener('keydown', key); addEventListener('paste', paste);
    return () => { removeEventListener('keydown', key); removeEventListener('paste', paste); };
  }, [doc.w]);
  return <div className="editor" data-panel={!!tab} data-props={props}>
    <header className="top">
      <button className="icon" onClick={() => void closeDoc()} aria-label="All designs" title="All designs"><House size={18} /></button>
      <input className="doc-name" aria-label="Design name" value={doc.name} onChange={(e) => commit({ ...doc, name: e.target.value }, 'name')} />
      <span className={`saved ${saved}`} role="status">{saved === 'saved' ? 'Saved on this device' : saved === 'saving' ? 'Saving…' : 'Not saved'}</span>
      <span className="gap" />
      <button className="icon" onClick={undo} disabled={!past} aria-label="Undo" title="Undo (Ctrl Z)"><Undo2 size={18} /></button><button className="icon" onClick={redo} disabled={!future} aria-label="Redo" title="Redo (Ctrl Y)"><Redo2 size={18} /></button>
      <button className="top-btn not-phone" aria-label="Save as template" onClick={() => setDlg('template')}><BookmarkPlus size={17} /><span>Save as template</span></button><button className="top-btn" aria-label="Resize" onClick={() => setDlg('resize')}><Scaling size={17} /><span>Resize</span></button><button className="top-btn" aria-label="Mockup" onClick={() => setDlg('mockup')}><Frame size={17} /><span>Mockup</span></button><button className="top-btn" aria-label="Present" onClick={() => setDlg('present')}><Play size={17} /><span>Present</span></button>
      <button className="go" aria-label="Export" onClick={() => setDlg('export')}><Download size={17} /><span>Export</span></button>
    </header>
    <nav className="rail" aria-label="Tools">
      {(doc.from && slots ? [['fill', ListChecks, 'Fill in'] as (typeof RAIL)[number], ...RAIL] : RAIL).map(([t, I, n]) => <button key={t} aria-pressed={tab === t} onClick={() => { setProps(false); setTab(tab === t ? null : t); }}><I size={20} /><span>{n}</span></button>)}
      <button aria-pressed={tool === 'pen'} onClick={() => { set({ tool: tool === 'pen' ? 'select' : 'pen', sel: [], editing: null }); if (phone()) setTab(null); }}><PenTool size={20} /><span>Pen</span></button>
      <button className="only-phone" aria-pressed={props} onClick={() => { setTab(null); setProps(!props); }}><SlidersHorizontal size={20} /><span>{sel.length ? 'Edit' : 'Page'}</span></button>
    </nav>
    {tab && <section className="panel" aria-label={tab}><button className="icon close" aria-label="Close panel" onClick={() => setTab(null)}><X size={17} /></button><Panel tab={tab} onBulk={() => setDlg('bulk')} /></section>}
    <main className="work"><Stage key={doc.id} />
      <div className="pages" aria-label="Pages">{doc.pages.map((p, i) => <button key={p.id} className="page-tab" aria-current={i === page} aria-label={`Page ${i + 1}`} onClick={() => set({ page: i, sel: [], editing: null })}><Thumb doc={doc} page={p} /><span>{i + 1}</span></button>)}
        <button className="icon" onClick={() => addPage()} aria-label="Add page" title="Add page"><Plus size={18} /></button><button className="icon" onClick={() => addPage(true)} aria-label="Duplicate page" title="Duplicate page"><Copy size={16} /></button>
        {doc.pages.length > 1 && <><button className="icon" disabled={!page} onClick={() => movePage(-1)} aria-label="Move page left" title="Move page left"><ArrowLeft size={16} /></button><button className="icon" disabled={page === doc.pages.length - 1} onClick={() => movePage(1)} aria-label="Move page right" title="Move page right"><ArrowRight size={16} /></button>
          <button className="icon" onClick={() => { set({ sel: [], editing: null, page: Math.max(0, page - 1) }); commit({ ...doc, pages: doc.pages.filter((_, i) => i !== page) }); }} aria-label="Delete page" title="Delete page"><Trash2 size={16} /></button></>}</div></main>
    {sel.length > 0 && !props && !tab && <QuickBar onMore={() => setProps(true)} />}
    <Inspector onTemplate={() => setDlg('template')} onCutout={(cut) => setDlg({ cut })} onErase={(erase) => setDlg({ erase })} />
    {dlg === 'bulk' ? <BulkDialog onClose={() => setDlg(null)} /> : dlg === 'export' ? <ExportDialog onClose={() => setDlg(null)} onShare={() => setDlg('share')} /> : dlg === 'template' ? <SaveTemplateDialog onClose={() => setDlg(null)} /> : dlg === 'share' ? <ShareDialog onClose={() => setDlg(null)} /> : dlg === 'resize' ? <ResizeDialog onClose={() => setDlg(null)} /> : dlg === 'present' ? <Present onClose={() => setDlg(null)} /> : dlg === 'mockup' ? <MockupDialog onClose={() => setDlg(null)} /> : dlg && 'cut' in dlg ? <CutoutDialog el={dlg.cut} onClose={() => setDlg(null)} /> : dlg ? <EraseDialog el={dlg.erase} onClose={() => setDlg(null)} /> : null}
  </div>;
}
/** On phones the things people do most sit under the thumb, without opening a panel. */
function QuickBar({ onMore }: { onMore: () => void }) {
  const doc = useStore((s) => s.doc)!, page = useStore((s) => s.page), sel = useStore((s) => s.sel), editing = useStore((s) => s.editing), els = doc.pages[page].els.filter((e) => sel.includes(e.id)), one = els.length === 1 ? els[0] : null;
  if (!els.length) return null;
  const grow = (k: number) => commit(withEls(sel, (e) => (e.locked ? e : { ...scaleInner(e, k), w: e.w * k, h: e.h * k, x: e.x - (e.w * (k - 1)) / 2, y: e.y - (e.h * (k - 1)) / 2 })), 'grow');
  return <div className="quick" role="toolbar" aria-label="Quick edit">
    {one?.t === 'text' && <button aria-pressed={editing === one.id} onPointerDown={(e) => e.preventDefault()} onClick={() => set({ editing: editing === one.id ? null : one.id })}><Pencil size={18} /><span>Text</span></button>}
    <button onClick={() => grow(1 / 1.1)}><Minus size={18} /><span>Smaller</span></button><button onClick={() => grow(1.1)}><Plus size={18} /><span>Bigger</span></button>
    <button onClick={() => add(...copies(els, doc.w * 0.03))}><Copy size={18} /><span>Copy</span></button><button onClick={remove}><Trash2 size={18} /><span>Delete</span></button><button onClick={onMore}><SlidersHorizontal size={18} /><span>More</span></button></div>;
}
function movePage(d: number) { const { doc, page } = S(), l = [...doc!.pages], [p] = l.splice(page, 1); l.splice(page + d, 0, p); commit({ ...doc!, pages: l }); set({ page: page + d }); }

const words = (d: Doc) => [d.name, d.folder, ...d.pages.flatMap((p) => p.els.map((e) => (e.t === 'text' ? e.text : e.t === 'table' ? e.cells.flat().join(' ') : e.t === 'chart' ? e.rows.map((r) => r[0]).join(' ') : e.name ?? '')))].join(' ').toLowerCase();
function FileDialog({ doc, folders, onClose, onSave }: { doc: Doc; folders: string[]; onClose: () => void; onSave: (d: Doc) => void }) {
  const [name, setName] = useState(doc.name), [folder, setFolder] = useState(doc.folder ?? '');
  return <Modal title={doc.tpl ? 'Rename template' : 'Name and folder'} onClose={onClose}><form className="stack" onSubmit={(e) => { e.preventDefault(); onSave({ ...doc, name: name.trim() || 'Untitled', folder: folder.trim() || undefined }); }}>
    <label className="field"><span>Name</span><input value={name} onChange={(e) => setName(e.target.value)} /></label>
    {!doc.tpl && <><label className="field"><span>Folder</span><input value={folder} list="folders" placeholder="Type a new one, or pick one you have" onChange={(e) => setFolder(e.target.value)} /></label><datalist id="folders">{folders.map((f) => <option key={f} value={f} />)}</datalist></>}
    <button className="main-btn">Save</button></form></Modal>;
}
function Home() {
  const [docs, setDocs] = useState<Doc[] | null>(null), [own, setOwn] = useState({ w: 1200, h: 1200 }), [bin, setBin] = useState(false), [install, setInstall] = useState<{ prompt(): void } | null>(null), file = useRef<HTMLInputElement>(null);
  const [find, setFind] = useState(''), [folder, setFolder] = useState(''), [sort, setSort] = useState<'new' | 'name'>('new'), [edit, setEdit] = useState<Doc | null>(null), [[cat, tq], setT] = useState(['All', '']), templates = findTemplates(cat, tq);
  const load = () => void db.all('docs').then((d) => setDocs(d.sort((a, b) => b.updated - a.updated)));
  useEffect(() => { load(); const f = (e: Event) => { e.preventDefault(); setInstall(e as unknown as { prompt(): void }); }; addEventListener('beforeinstallprompt', f); return () => removeEventListener('beforeinstallprompt', f); }, []);
  const start = (name: string, w: number, h: number, mm = 0) => void openDoc(mkDoc(name, w, h, mm), true);
  const live = docs?.filter((d) => !d.trashed && !d.tpl) ?? [], mine = docs?.filter((d) => d.tpl && !d.trashed) ?? [], [view, setView] = useState<'designs' | 'mine'>(() => (localStorage.getItem('home') === 'mine' ? 'mine' : 'designs')), look = (v: 'designs' | 'mine') => { setView(v); setBin(false); localStorage.setItem('home', v); }, gone = docs?.filter((d) => d.trashed) ?? [], folders = [...new Set(live.flatMap((d) => (d.folder ? [d.folder] : [])))].sort((a, b) => a.localeCompare(b)), here = folders.includes(folder) ? folder : '';
  const asked = find.toLowerCase().split(/\s+/).filter(Boolean), list = (bin ? gone : live).filter((d) => (bin || !here || d.folder === here) && (!asked.length || asked.every((w) => words(d).includes(w)))).sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b.updated - a.updated));
  return <div className="home">
    <header className="home-top"><a className="mark" href="./">Offcut</a><span className="gap" />{install && <button className="line-btn dark" onClick={() => install.prompt()}><MonitorDown size={16} /> Install the app</button>}<button className="line-btn dark" onClick={() => file.current!.click()}><FileUp size={16} /> Open a project file</button>
      <input ref={file} type="file" hidden accept=".offcut,application/json" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f && (await holdsTemplates(f))) { if ((await importTemplates(f)) !== undefined) { load(); look('mine'); } } else if (f) { const d = await importProject(f); if (d) await openDoc(d, true); } }} /></header>
    <section className="start"><h1>What are you cutting today?</h1>
      <div className="start-sizes">{SIZES.map((s) => { const k = 62 / Math.max(s.w, s.h); return <button key={s.id} onClick={() => start(s.name, s.w, s.h, s.mm)}><i><b style={{ width: s.w * k, height: s.h * k }} /></i><span>{s.name}</span></button>; })}
        <form onSubmit={(e) => { e.preventDefault(); start('Untitled', own.w, own.h); }}><div><input type="number" aria-label="Width in pixels" min={16} max={8000} required value={own.w || ''} onChange={(e) => setOwn({ ...own, w: +e.target.value })} /><span>×</span><input type="number" aria-label="Height in pixels" min={16} max={8000} required value={own.h || ''} onChange={(e) => setOwn({ ...own, h: +e.target.value })} /></div><button>Use my size</button></form></div></section>
    {edit && <FileDialog doc={edit} folders={folders} onClose={() => setEdit(null)} onSave={async (d) => { await db.put('docs', d); setEdit(null); load(); }} />}
    {docs && <section><div className="sec-head">{bin ? <h2>Bin</h2> : <div className="home-tabs" role="tablist" aria-label="Your work">{([['designs', 'Your designs'], ['mine', 'My templates']] as const).map(([v, n]) => <button key={v} role="tab" aria-selected={view === v} onClick={() => look(v)}>{n}</button>)}</div>}{(gone.length > 0 || bin) && <button className="text-btn" onClick={() => setBin(!bin)}>{bin ? 'Back' : `Bin (${gone.length})`}</button>}</div>
      {view === 'mine' && !bin ? <MyTemplates list={mine} reload={load} onRename={setEdit} /> : !bin && !live.length ? <p className="sub">Nothing here yet. Pick a size above, or a template below.</p> : <>
      <div className="find"><input type="search" aria-label="Search your designs" placeholder="Search names, or words inside a design" value={find} onChange={(e) => setFind(e.target.value)} /><select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as 'new' | 'name')}><option value="new">Newest first</option><option value="name">A to Z</option></select>
        {!bin && folders.length > 0 && <div className="chips" role="group" aria-label="Folders">{['', ...folders].map((f) => <button key={f} aria-pressed={here === f} onClick={() => setFolder(f)}>{f || 'All folders'}</button>)}</div>}</div>
      {list.length ? <ul className="docs">{list.map((d) => <li key={d.id}><button className="doc" disabled={bin} onClick={() => void openDoc(d)}><span className="doc-box"><Thumb doc={d} page={d.pages[0]} box={148} /></span><b>{d.name || 'Untitled'}</b><i>{d.tpl ? 'Template' : d.folder ? `${d.folder}, ${ago(d.updated).toLowerCase()}` : ago(d.updated)}</i></button>
        <div className="doc-acts">{bin ? <><button className="text-btn" onClick={async () => { await db.put('docs', { ...d, trashed: undefined }); load(); }}>Put back</button><button className="text-btn" onClick={async () => { if (confirm(`Delete “${d.name}” and its saved versions for good? This can’t be undone.`)) { await db.destroyDoc(d.id); load(); } }}>Delete for good</button></>
          : <><button className="icon" aria-label={`Rename or move ${d.name}`} title="Name and folder" onClick={() => setEdit(d)}><FolderPen size={15} /></button><button className="icon" aria-label={`Duplicate ${d.name}`} onClick={async () => { await db.put('docs', { ...d, id: uid(), name: `${d.name} copy`, updated: Date.now() }); load(); }}><Copy size={15} /></button><button className="icon" aria-label={`Move ${d.name} to the bin`} onClick={async () => { await db.put('docs', { ...d, trashed: Date.now() }); load(); }}><Trash2 size={15} /></button></>}</div></li>)}</ul> : <p className="sub">{find ? `Nothing matches “${find}”.` : bin ? 'The bin is empty.' : 'Nothing in this folder.'}</p>}</>}</section>}
    <section><div className="sec-head"><h2>Start from a template</h2></div><Finder cat={cat} q={tq} set={(c, v) => setT([c, v])} />{!templates.length && <p className="sub">Nothing matches that. Try a plainer word, like “menu”, or the “All” button.</p>}<div className="samples">{templates.map((t) => <button key={t.id} className="tile" data-template={t.id} onClick={() => void openDoc(t.make(), true)}><Thumb doc={sample(t)} page={sample(t).pages[0]} /><span>{t.name}</span><i>{t.kind}</i></button>)}</div></section>
    <Community />
    <p className="foot">Designs are stored in this browser on this device. To move one, or keep a spare, export it as a project file.</p>
  </div>;
}
function App() {
  const open = useStore((s) => !!s.doc), msg = useStore((s) => s.toast);
  return <>{open ? <Editor /> : <Home />}<div className="toast" role="status" data-on={!!msg}>{msg}</div></>;
}
async function main() {
  const root = createRoot(document.getElementById('root')!);
  await Promise.all([loadFont('Schibsted Grotesk'), loadFont('Dela Gothic One')]).catch(() => {});
  try {
    await boot();
    const want = new URLSearchParams(location.search).get('template'), id = location.hash.slice(1);
    const t = TEMPLATES.find((x) => x.id === want), d = id ? await db.get('docs', id) : undefined;
    if (d && !d.tpl) await openDoc(d); else if (t) { await openDoc(t.make(), true); history.replaceState(null, '', location.pathname + location.hash); }
  } catch { root.render(<p className="fatal">Offcut needs this browser’s storage to keep your designs, and it’s switched off. Leave private browsing or allow site data, then reload.</p>); return; }
  root.render(<App />);
  if (import.meta.env.PROD) void navigator.serviceWorker?.register('./sw.js').catch(() => {});
  if (import.meta.env.DEV) Object.assign(window, { offcut: { S, set, asset, importImages } });
}
void main();
