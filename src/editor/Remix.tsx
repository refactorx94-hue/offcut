import { useEffect, useMemo, useRef, useState } from 'react';
import { FlipHorizontal2, Shuffle } from 'lucide-react';
import type { Doc } from '../core/model';
import { LOOK_FONTS, PALETTES, mirror, restyle } from '../core/remix';
import { loadFonts } from '../core/fonts';
import { S, commit, set, useStore, withPage } from './store';
import { Thumb } from './ui';

/** Many palette, type and layout combinations, so a template stops looking like everyone else's. */
export function RemixPanel() {
  const doc = useStore((s) => s.doc)!, cur = useStore((s) => s.page), [seed, setSeed] = useState(() => Math.floor(Math.random() * 1000)), [all, setAll] = useState(true), [ready, setReady] = useState(false);
  useEffect(() => { void loadFonts(LOOK_FONTS.flat()).then(() => setReady(true)); }, []);
  // Looks are always cut from the design as you last edited it, not from the previous look.
  const base = useRef<Doc>(doc), mine = useRef<Doc | null>(null);
  if (doc !== mine.current && doc !== base.current) { base.current = doc; mine.current = null; }
  const src = base.current, page = src.pages[Math.min(cur, src.pages.length - 1)];
  const looks = useMemo(() => Array.from({ length: 8 }, (_, i) => {
    const n = seed + i, [name, colors] = PALETTES[(n * 5) % PALETTES.length], [head, body] = LOOK_FONTS[(n * 3 + Math.floor(n / 12)) % LOOK_FONTS.length];
    return { key: n, name, colors, head, body, flip: i % 3 === 2 };
  }), [seed]);
  const shown = useMemo(() => (ready ? looks.map((l) => { const [p] = restyle([page], l.colors, l.head, l.body); return { ...l, page: l.flip ? mirror(src, p) : p }; }) : []), [looks, page, ready]);
  const use = (l: (typeof looks)[number]) => {
    const cut = restyle(all ? src.pages : [page], l.colors, l.head, l.body).map((p) => (l.flip ? mirror(src, p) : p));
    const next = { ...doc, pages: all ? cut : doc.pages.map((p, i) => (i === cur ? cut[0] : p)) };
    mine.current = next; commit(next); set({ fontsTick: S().fontsTick + 1, sel: [], editing: null });
  };
  return <><h2>Remix</h2><p className="sub">Same words, new look. Colours, type and sometimes the layout change together, and text stays readable.</p>
    <div className="row"><button className="main-btn" onClick={() => setSeed(seed + 8)}><Shuffle size={16} /> Shuffle</button><button className="line-btn" title="Swap left and right on this page" onClick={() => commit(withPage((p) => mirror(doc, p)))}><FlipHorizontal2 size={16} /> Mirror</button></div>
    {doc.pages.length > 1 && <label className="check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Change every page</label>}
    <div className="masonry">{shown.map((l) => <button key={l.key} className="tile" onClick={() => use(l)}><Thumb doc={src} page={l.page} /><span>{l.name}{l.flip ? ', mirrored' : ''}</span></button>)}</div></>;
}
