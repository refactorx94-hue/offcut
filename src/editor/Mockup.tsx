import { useEffect, useState } from 'react';
import { canvasBlob, download, toCanvas } from '../core/export';
import { loadImage } from '../core/cutout';
import { MOCKS, mockSvg, type Scene } from '../core/mockups';
import { addAsset, asset, toast, useStore } from './store';
import { Color, Modal } from './ui';

const WALLS: Record<string, string> = { frame: '#c9d6cf', phone: '#f0a58a', laptop: '#b9c7dd', street: '#5a4a8a', tote: '#8fb0a4', shirt: '#d8b46a', mug: '#d98a73', cards: '#39566b' };
export function MockupDialog({ onClose }: { onClose: () => void }) {
  const doc = useStore((s) => s.doc)!, cur = useStore((s) => s.page), page = doc.pages[cur], a = doc.w / doc.h;
  const [kind, setKind] = useState(doc.mm ? (Math.max(a, 1 / a) > 1.6 ? 'cards' : 'frame') : a > 1.5 ? 'laptop' : a < 0.7 ? 'phone' : 'frame'), [walls, setWalls] = useState(WALLS), [art, setArt] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => {
    let on = true;
    void toCanvas(doc, page, asset, Math.min(2, 1400 / Math.max(doc.w, doc.h)), { white: true }).then((c) => on && setArt(c.toDataURL('image/png'))).catch(() => toast('Couldn’t draw this page. Try again.'));
    return () => { on = false; };
  }, [doc, page]);
  const scene: Scene = { art, a, bg: /^#[0-9a-f]{6}$/i.test(page.bg) ? page.bg : '#ffffff', wall: walls[kind] }, name = doc.name.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'design';
  const make = async () => {
    const url = URL.createObjectURL(new Blob([mockSvg(kind, scene, 'width="2400" height="1800"')], { type: 'image/svg+xml' }));
    try { const i = await loadImage(url), c = document.createElement('canvas'); c.width = 2400; c.height = 1800; c.getContext('2d')!.drawImage(i, 0, 0, 2400, 1800); return c; } finally { URL.revokeObjectURL(url); }
  };
  const run = async (f: (c: HTMLCanvasElement) => Promise<void>) => { setBusy(true); try { await f(await make()); } catch { toast('The mockup didn’t come out. Try again.'); } setBusy(false); };
  return <Modal title="Mockup" onClose={onClose} wide><div className="export"><div className="mock-view" role="img" aria-label={`Your design as: ${MOCKS.find((m) => m[0] === kind)![1].toLowerCase()}`} dangerouslySetInnerHTML={{ __html: art && mockSvg(kind, scene) }} />
    <div className="export-opts"><p className="sub">See page {cur + 1} as a real thing. The scene shapes itself to your design, so nothing is cropped.</p>
      <div className="mocks" role="group" aria-label="Scene">{MOCKS.map(([id, n]) => <button key={id} aria-pressed={id === kind} onClick={() => setKind(id)}>{n}</button>)}</div>
      <Color label={kind === 'street' ? 'Evening tint' : 'Backdrop'} value={walls[kind]} onChange={(c) => setWalls({ ...walls, [kind]: c })} />
      <div className="row"><button className="main-btn" disabled={!art || busy} onClick={() => void run(async (c) => { const n = `${name} ${kind}.png`; download(await canvasBlob(c, 'image/png'), n); toast(`${n} downloaded.`); })}>{busy ? 'Drawing…' : 'Download'}</button><button className="line-btn" disabled={!art || busy} onClick={() => void run(async (c) => { await addAsset(c.toDataURL('image/jpeg', 0.92), `${name} ${kind}.jpg`); toast('Saved under Media, ready to use in a design.'); })}>Keep in Media</button></div></div></div></Modal>;
}
