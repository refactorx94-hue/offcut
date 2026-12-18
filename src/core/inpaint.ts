/**
 * Removes something from a photo, on the device. The hole is filled by looking for patches elsewhere in
 * the picture that match its surroundings (the PatchMatch idea), first very small, then at finer and finer
 * sizes. It copies real texture, so grass, sky, walls and water work well; it can't invent a missing face.
 */
interface Level { w: number; h: number; c: Float32Array; hole: Uint8Array }
const R = 3;
const rest = () => new Promise<void>((r) => setTimeout(r));

function shrink(a: Level): Level {
  const w = Math.max(1, a.w >> 1), h = Math.max(1, a.h >> 1), c = new Float32Array(w * h * 3), hole = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let k = 0, r = 0, g = 0, b = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const q = Math.min(a.h - 1, y * 2 + j) * a.w + Math.min(a.w - 1, x * 2 + i);
      if (a.hole[q]) continue;
      k++; r += a.c[q * 3]; g += a.c[q * 3 + 1]; b += a.c[q * 3 + 2];
    }
    const o = y * w + x;
    if (k < 2) hole[o] = 1;
    if (k) { c[o * 3] = r / k; c[o * 3 + 1] = g / k; c[o * 3 + 2] = b / k; }
  }
  return { w, h, c, hole };
}
/** Spreads the colours at the rim inward, as a first guess. */
function soak(l: Level) {
  const { w, h, c } = l, open = l.hole.slice();
  for (let left = true; left;) {
    left = false;
    const done: number[] = [];
    let found = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = y * w + x; if (!open[o]) continue;
      left = true;
      let k = 0, r = 0, g = 0, b = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j, q = Y * w + X; if (X < 0 || Y < 0 || X >= w || Y >= h || open[q]) continue; k++; r += c[q * 3]; g += c[q * 3 + 1]; b += c[q * 3 + 2]; }
      if (k) { found = true; c[o * 3] = r / k; c[o * 3 + 1] = g / k; c[o * 3 + 2] = b / k; done.push(o); }
    }
    for (const o of done) open[o] = 0;
    if (!found) break;
  }
}
/** Places whose patch touches the hole need a match; places whose patch is whole can be copied from. */
function spots(l: Level) {
  const { w, h, hole } = l, sum = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sum[(y + 1) * (w + 1) + x + 1] = hole[y * w + x] + sum[y * (w + 1) + x + 1] + sum[(y + 1) * (w + 1) + x] - sum[y * (w + 1) + x];
  const want: number[] = [], from: number[] = [], good = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(w, x + R + 1), y1 = Math.min(h, y + R + 1);
    const k = sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
    if (k) want.push(y * w + x); else if (x >= R && y >= R && x < w - R && y < h - R) { from.push(y * w + x); good[y * w + x] = 1; }
  }
  return { want, from, good };
}
export async function inpaint(src: ImageData, mask: Uint8Array, tell: (p: number) => void = () => {}): Promise<ImageData> {
  const W = src.width, H = src.height;
  let x0 = W, y0 = H, x1 = -1, y1 = -1, area = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) { const x = i % W, y = (i / W) | 0; area++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const out = new ImageData(new Uint8ClampedArray(src.data), W, H);
  if (x1 < 0) return out;
  // Work on the neighbourhood of the hole, at a size that finishes in a second or two.
  const pad = Math.max(48, Math.round(Math.max(x1 - x0, y1 - y0) * 0.9));
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W, x1 + pad + 1); y1 = Math.min(H, y1 + pad + 1);
  const cw = x1 - x0, ch = y1 - y0, k = Math.min(1, 720 / Math.max(cw, ch), Math.sqrt(36_000 / area)), w = Math.max(8, Math.round(cw * k)), h = Math.max(8, Math.round(ch * k));
  const top: Level = { w, h, c: new Float32Array(w * h * 3), hole: new Uint8Array(w * h) }, n = new Float32Array(w * h);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const q = (y0 + y) * W + x0 + x, o = Math.min(h - 1, (y * h / ch) | 0) * w + Math.min(w - 1, (x * w / cw) | 0);
    if (mask[q]) { top.hole[o] = 1; continue; }
    n[o]++; for (let j = 0; j < 3; j++) top.c[o * 3 + j] += src.data[q * 4 + j];
  }
  for (let o = 0; o < n.length; o++) if (n[o]) for (let j = 0; j < 3; j++) top.c[o * 3 + j] /= n[o];
  const tower = [top];
  while (tower.length < 7) { const l = tower[tower.length - 1]; if (Math.min(l.w, l.h) < 40) break; const s = shrink(l); if (!spots(s).from.length) break; tower.push(s); }
  soak(tower[tower.length - 1]);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let near: Int32Array | null = null, pw = 0, ph = 0;
  for (let lv = tower.length - 1; lv >= 0; lv--) {
    const l = tower[lv], { w, h, c, hole } = l, { want, from, good } = spots(l);
    if (!from.length) { soak(l); continue; }
    const match = new Int32Array(w * h).fill(-1), cost = new Float32Array(w * h);
    const score = (a: number, b: number, stop: number) => {
      const ax = a % w, ay = (a / w) | 0; let s = 0, m = 0;
      for (let j = -R; j <= R; j++) {
        const y = ay + j; if (y < 0 || y >= h) continue;
        for (let i = -R; i <= R; i++) { const x = ax + i; if (x < 0 || x >= w) continue; const p = (y * w + x) * 3, q = (b + j * w + i) * 3, d0 = c[p] - c[q], d1 = c[p + 1] - c[q + 1], d2 = c[p + 2] - c[q + 2]; s += d0 * d0 + d1 * d1 + d2 * d2; m++; }
        if (s > stop * 49) return Infinity;
      }
      return s / m;
    };
    /** Each missing pixel becomes the average of what its overlapping matches say, the closest counting most. */
    const vote = () => {
      const all = want.map((t) => cost[t]).sort((a, b) => a - b), soft = 2 * (all[(all.length * 0.6) | 0] + 4);
      for (let o = 0; o < hole.length; o++) {
        if (!hole[o]) continue;
        const x = o % w, y = (o / w) | 0; let r = 0, g = 0, b = 0, s = 0;
        for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
          const X = x - i, Y = y - j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
          const t = Y * w + X, q = (match[t] + j * w + i) * 3, v = Math.exp(-cost[t] / soft) + 1e-6;
          r += c[q] * v; g += c[q + 1] * v; b += c[q + 2] * v; s += v;
        }
        c[o * 3] = r / s; c[o * 3 + 1] = g / s; c[o * 3 + 2] = b / s;
      }
    };
    for (const t of want) {
      let m = -1;
      if (near) { const X = t % w, Y = (t / w) | 0, p = near[Math.min(ph - 1, Y >> 1) * pw + Math.min(pw - 1, X >> 1)]; if (p >= 0) { const q = (((p / pw) | 0) * 2 + (Y & 1)) * w + (p % pw) * 2 + (X & 1); if (good[q]) m = q; } }
      match[t] = m < 0 ? from[(rnd() * from.length) | 0] : m;
    }
    if (near) vote();
    const rounds = lv === 0 ? 3 : lv === tower.length - 1 ? 10 : 5;
    for (let e = 0; e < rounds; e++) {
      for (const t of want) cost[t] = score(t, match[t], Infinity);
      for (let sweep = 0; sweep < 4; sweep++) {
        const back = sweep % 2, d = back ? 1 : -1;
        for (let z = 0; z < want.length; z++) {
          const t = want[back ? want.length - 1 - z : z], x = t % w, y = (t / w) | 0;
          const attempt = (q: number) => { if (q < 0 || q >= good.length || !good[q] || q === match[t]) return; const s = score(t, q, cost[t]); if (s < cost[t]) { cost[t] = s; match[t] = q; } };
          if (x + d >= 0 && x + d < w && match[t + d] >= 0) attempt(match[t + d] - d);
          if (y + d >= 0 && y + d < h && match[t + d * w] >= 0) attempt(match[t + d * w] - d * w);
          for (let reach = Math.max(w, h); reach > 1; reach /= 2) { const X = (match[t] % w) + ((rnd() * 2 - 1) * reach | 0), Y = ((match[t] / w) | 0) + ((rnd() * 2 - 1) * reach | 0); if (X >= 0 && Y >= 0 && X < w && Y < h) attempt(Y * w + X); }
        }
      }
      vote();
      tell((tower.length - 1 - lv + (e + 1) / rounds) / tower.length);
      await rest();
    }
    near = match; pw = w; ph = h;
  }
  // Back to full size, with the seam feathered over a few pixels.
  const small = document.createElement('canvas'), big = document.createElement('canvas'), pix = new ImageData(w, h);
  small.width = w; small.height = h; big.width = cw; big.height = ch;
  for (let o = 0; o < w * h; o++) { for (let j = 0; j < 3; j++) pix.data[o * 4 + j] = top.c[o * 3 + j]; pix.data[o * 4 + 3] = 255; }
  small.getContext('2d')!.putImageData(pix, 0, 0);
  const x = big.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(small, 0, 0, cw, ch);
  const fill = x.getImageData(0, 0, cw, ch).data;
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    let s = 0, m = 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const X = x0 + i + a, Y = y0 + j + b; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; m++; if (mask[Y * W + X]) s++; }
    if (!s) continue;
    const q = ((y0 + j) * W + x0 + i) * 4, o = (j * cw + i) * 4, v = mask[q / 4] ? 1 : s / m;
    for (let z = 0; z < 3; z++) out.data[q + z] = src.data[q + z] * (1 - v) + fill[o + z] * v;
  }
  return out;
}
