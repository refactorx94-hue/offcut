import type { Node } from './model';
type P = { x: number; y: number };

/** Drops the points a steady hand wouldn't have made, then joins the rest with smooth curves. */
export function freehand(raw: P[], slack: number): Node[] {
  const pts = raw.filter((p, i) => !i || Math.hypot(p.x - raw[i - 1].x, p.y - raw[i - 1].y) > 0.01);
  if (pts.length < 2) pts.push({ x: pts[0].x + 0.5, y: pts[0].y });
  const keep = new Uint8Array(pts.length), todo: [number, number][] = [[0, pts.length - 1]];
  keep[0] = keep[pts.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop()!, A = pts[a], dx = pts[b].x - A.x, dy = pts[b].y - A.y, l = Math.hypot(dx, dy);
    let far = slack, at = -1;
    for (let i = a + 1; i < b; i++) {
      const x = pts[i].x - A.x, y = pts[i].y - A.y, d = l < 1e-6 ? Math.hypot(x, y) : Math.abs(x * dy - y * dx) / l;
      if (d > far) { far = d; at = i; }
    }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  const q = pts.filter((_, i) => keep[i]);
  return q.map((p, i) => {
    const a = q[i - 1] ?? p, b = q[i + 1] ?? p, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    const la = Math.hypot(p.x - a.x, p.y - a.y) / 3, lb = Math.hypot(b.x - p.x, b.y - p.y) / 3;
    return { x: p.x, y: p.y, ix: (-dx / l) * la, iy: (-dy / l) * la, ox: (dx / l) * lb, oy: (dy / l) * lb };
  });
}
