import type { Doc, El, Page } from './model';
import { gridBox, inGrid, scaleInner, uid } from './model';
import { measure, textHeight, wrap } from './render';

/**
 * Re-lay a page out for another size. Content keeps its proportions (one scale for both axes);
 * backgrounds stretch to cover; artwork cut by the page edge stays attached to that edge; and
 * stacks of neighbouring items move together, so a headline never separates from its second line.
 */
export function resizePage(page: Page, W: number, H: number, W2: number, H2: number): Page {
  const k = Math.min(W2 / W, H2 / H);
  const out = page.els.map((e) => structuredClone(e)) as El[];
  const axis = (p: 'x' | 'y', s: 'w' | 'h', A: number, B: number) => {
    const tol = A * 0.012, free: { i: number; a: number; b: number }[] = [];
    page.els.forEach((e, i) => {
      const lo = e[p], size = e[s], hi = lo + size, o = out[i], art = e.t !== 'text';
      o[s] = size * k;
      if (art && lo <= tol && hi >= A - tol) { o[p] = (lo / A) * B; o[s] = (size / A) * B; }
      else if (art && lo <= tol) o[p] = lo * k;
      else if (art && hi >= A - tol) o[p] = B - (A - lo) * k;
      else {
        // A text box is often wider than its words; lay out by the words.
        const ink = e.t === 'text' && s === 'w' && !e.curve ? Math.min(size, Math.max(...wrap(e).map((l) => measure(e, l)))) : size;
        const a = e.t === 'text' && e.align !== 'l' ? lo + (size - ink) * (e.align === 'r' ? 1 : 0.5) : lo;
        free.push({ i, a, b: a + ink });
      }
    });
    free.sort((m, q) => m.a - q.a);
    const groups: (typeof free)[] = [];
    let end = -Infinity;
    for (const f of free) {
      if (f.a > end + A * 0.05) groups.push([]);
      groups[groups.length - 1].push(f);
      end = Math.max(end, f.b);
    }
    for (const g of groups) {
      const before = Math.max(0, g[0].a), after = Math.max(0, A - Math.max(...g.map((f) => f.b)));
      // 0 hugs the start edge, 1 hugs the end edge, 0.5 is centred
      const t = before + after ? before / (before + after) : 0.5, snap = t < 0.4 ? 0 : t > 0.6 ? 1 : 0.5;
      for (const f of g) out[f.i][p] = page.els[f.i][p] * k + (B - A * k) * snap;
    }
  };
  axis('x', 'w', W, W2);
  axis('y', 'h', H, H2);
  for (const o of out) {
    if (o.t === 'text') { o.size *= k; o.h = textHeight(o); }
    else Object.assign(o, scaleInner(o, k));
  }
  // A photo grid is laid out again as one thing: edge to edge if it was, otherwise in the same spot.
  page.els.forEach((e, i) => {
    if (e.t !== 'img' || !e.cell) return;
    const b = gridBox(e), full = b.w >= W * 0.98 && b.h >= H * 0.98, w = b.w * k, h = b.h * k;
    const o = out[i]; if (o.t !== 'img') return;
    out[i] = inGrid(o, full ? { x: 0, y: 0, w: W2, h: H2 } : { x: ((b.x + b.w / 2) / W) * W2 - w / 2, y: ((b.y + b.h / 2) / H) * H2 - h / 2, w, h }, e.cell.gap * k);
  });
  return { ...page, id: uid(), els: out };
}
export const resizeDoc = (d: Doc, w: number, h: number, mm: number, name: string): Doc =>
  ({ ...d, id: uid(), name, w, h, mm, guides: undefined, updated: Date.now(), pages: d.pages.map((p) => resizePage(p, d.w, d.h, w, h)) });
