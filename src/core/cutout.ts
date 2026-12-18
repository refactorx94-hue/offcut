/**
 * Background removal that runs on the device. It floods in from the picture's edges (and any
 * extra points the person clicks), eating pixels that are close in colour to where it started,
 * then softens the cut by a pixel. Best on plain or gently graded backgrounds; the brush does the rest.
 */
export type Mask = Uint8ClampedArray; // 255 = keep
export type Seed = { x: number; y: number };

export function floodMask(img: ImageData, tol: number, seeds: Seed[]): Mask {
  const { width: w, height: h, data: d } = img, N = w * h;
  const cut = new Uint8Array(N), stack: number[] = [];
  const edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  // Average the border so one odd corner can't decide what "background" means.
  const med = (o: number) => { const v = edge.map((i) => d[i * 4 + o]).sort((a, b) => a - b); return v[v.length >> 1]; };
  const bg = [med(0), med(1), med(2)];
  const dist = (i: number, r: number, g: number, b: number) => {
    const m = (d[i * 4] + r) / 2, x = d[i * 4] - r, y = d[i * 4 + 1] - g, z = d[i * 4 + 2] - b;
    return Math.sqrt((2 + m / 256) * x * x + 4 * y * y + (2 + (255 - m) / 256) * z * z) / 7.65; // 0–100
  };
  const flood = (r: number, g: number, b: number) => {
    while (stack.length) {
      const i = stack.pop()!, x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= N || cut[j]) continue;
        // Close to the background colour, or a smooth step from a pixel that already was.
        const a = dist(j, r, g, b), q = i * 4;
        if (a < tol || (a < tol * 1.8 && dist(j, d[q], d[q + 1], d[q + 2]) < tol * 0.12)) { cut[j] = 1; stack.push(j); }
      }
    }
  };
  for (const i of edge) if (!cut[i] && (d[i * 4 + 3] < 10 || dist(i, bg[0], bg[1], bg[2]) < tol)) { cut[i] = 1; stack.push(i); }
  flood(bg[0], bg[1], bg[2]);
  for (const s of seeds) {
    const i = Math.round(s.y) * w + Math.round(s.x);
    cut[i] = 1; stack.push(i);
    flood(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  }
  const m = new Uint8ClampedArray(N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, k = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const yy = y + a, xx = x + b;
      if (yy >= 0 && yy < h && xx >= 0 && xx < w) { k++; s += cut[yy * w + xx] ? 0 : 255; }
    }
    m[y * w + x] = cut[y * w + x] ? 0 : s / k;
  }
  return m;
}
export function applyMask(img: ImageData, mask: Mask): ImageData {
  const out = new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);
  for (let i = 0; i < mask.length; i++) out.data[i * 4 + 3] = (img.data[i * 4 + 3] * mask[i]) / 255;
  return out;
}
export const loadImage = async (url: string) => { const i = new Image(); i.src = url; await i.decode(); return i; };
export function pixels(img: HTMLImageElement, max = 2400): ImageData {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(img, 0, 0, c.width, c.height);
  return x.getImageData(0, 0, c.width, c.height);
}
