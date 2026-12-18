import type { Doc, Page } from './model';
import { widthMm } from './model';
import { fontCss } from './fonts';
import { docFonts, imgRect, pageSvg, type Ctx } from './render';

type Asset = Ctx['asset'];
export async function svgFile(doc: Doc, page: Page, asset: Asset, o: { bleed?: number; transparent?: boolean } = {}) {
  const b = o.bleed ?? 0;
  return pageSvg(doc, page, asset, { ...o, css: await fontCss(docFonts([page])), width: doc.w + 2 * b, height: doc.h + 2 * b });
}
export async function toCanvas(doc: Doc, page: Page, asset: Asset, scale: number, o: { bleed?: number; transparent?: boolean; white?: boolean } = {}) {
  const url = URL.createObjectURL(new Blob([await svgFile(doc, page, asset, o)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const b = o.bleed ?? 0, c = document.createElement('canvas');
    c.width = Math.round((doc.w + 2 * b) * scale); c.height = Math.round((doc.h + 2 * b) * scale);
    const x = c.getContext('2d')!;
    if (o.white) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}
export const canvasBlob = (c: HTMLCanvasElement, type: string, q = 0.94) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('This design is too large for your browser to export. Try a smaller scale.'))), type, q));

/** RGB → CMYK with full grey replacement: neutrals print in black ink only, so small text stays crisp. */
export function toCmyk(px: Uint8ClampedArray) {
  const out = new Uint8Array(px.length);
  for (let i = 0; i < px.length; i += 4) {
    const m = Math.max(px[i], px[i + 1], px[i + 2]);
    if (m) { out[i] = 255 - (px[i] * 255) / m; out[i + 1] = 255 - (px[i + 1] * 255) / m; out[i + 2] = 255 - (px[i + 2] * 255) / m; }
    out[i + 3] = 255 - m;
  }
  return out;
}
const INK = [[0, 158, 224], [226, 0, 122], [255, 236, 0], [35, 31, 32]];
/** Estimates how those inks look on white paper by multiplying typical process-ink colours. */
export function softProof(c: HTMLCanvasElement) {
  const x = c.getContext('2d')!, d = x.getImageData(0, 0, c.width, c.height), k = toCmyk(d.data);
  for (let i = 0; i < k.length; i += 4) for (let ch = 0; ch < 3; ch++) {
    let v = 255;
    for (let q = 0; q < 4; q++) v *= 1 - (k[i + q] / 255) * (1 - INK[q][ch] / 255);
    d.data[i + ch] = v;
  }
  x.putImageData(d, 0, 0);
  return c;
}
const deflate = async (b: Uint8Array<ArrayBuffer>) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());

export interface PdfOpts { cmyk: boolean; bleedMm: number; marks: boolean; dpi: number }
/** The resolution a PDF will really use: 300 dpi unless the sheet would exceed 40 megapixels. */
export function pdfDpi(doc: Doc, want: number, bleedMm = 0) {
  const inW = (widthMm(doc) + 2 * bleedMm) / 25.4, inH = ((widthMm(doc) * doc.h) / doc.w + 2 * bleedMm) / 25.4;
  return Math.floor(Math.min(want, Math.sqrt(40e6 / (inW * inH))));
}
export async function pdfFile(doc: Doc, pages: Page[], asset: Asset, o: PdfOpts): Promise<Blob> {
  const parts: BlobPart[] = [], at: number[] = [], enc = new TextEncoder();
  let len = 0;
  const add = (p: string | Uint8Array<ArrayBuffer>) => { const b = typeof p === 'string' ? enc.encode(p) : p; parts.push(b); len += b.length; };
  const obj = (id: number, head: string, data?: Uint8Array<ArrayBuffer>) => {
    at[id] = len; add(`${id} 0 obj\n`);
    if (data) { add(head.replace('>>', `/Length ${data.length}>>`) + '\nstream\n'); add(data); add('\nendstream'); } else add(head);
    add('\nendobj\n');
  };
  add('%PDF-1.6\n%âãÏÓ\n');
  const mm = widthMm(doc), pt = 72 / 25.4, px = doc.w / mm, dpi = pdfDpi(doc, o.dpi, o.bleedMm);
  const w = mm * pt, h = (w * doc.h) / doc.w, bl = o.bleedMm * pt, mg = o.marks ? 24 : 0, off = bl + mg;
  const f = (v: number) => v.toFixed(3);
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  for (const [i, page] of pages.entries()) {
    const id = 3 + i * 3, c = await toCanvas(doc, page, asset, dpi / 25.4 / px, { bleed: o.bleedMm * px, white: true });
    const W = w + 2 * off, H = h + 2 * off;
    obj(id, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${f(W)} ${f(H)}]/BleedBox[${f(mg)} ${f(mg)} ${f(W - mg)} ${f(H - mg)}]/TrimBox[${f(off)} ${f(off)} ${f(W - off)} ${f(H - off)}]/Contents ${id + 1} 0 R/Resources<</XObject<</I ${id + 2} 0 R>>>>>>`);
    let s = `q ${f(w + 2 * bl)} 0 0 ${f(h + 2 * bl)} ${f(mg)} ${f(mg)} cm /I Do Q\n`;
    if (o.marks) {
      s += '0 0 0 1 K 0.25 w\n';
      for (const x of [off, W - off]) s += `${f(x)} 0 m ${f(x)} ${f(mg - 6)} l S ${f(x)} ${f(H)} m ${f(x)} ${f(H - mg + 6)} l S\n`;
      for (const y of [off, H - off]) s += `0 ${f(y)} m ${f(mg - 6)} ${f(y)} l S ${f(W)} ${f(y)} m ${f(W - mg + 6)} ${f(y)} l S\n`;
    }
    obj(id + 1, '<<>>', enc.encode(s));
    const dims = `/Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/BitsPerComponent 8`;
    if (o.cmyk) obj(id + 2, `<<${dims}/ColorSpace/DeviceCMYK/Filter/FlateDecode>>`, await deflate(toCmyk(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data)));
    else obj(id + 2, `<<${dims}/ColorSpace/DeviceRGB/Filter/DCTDecode>>`, new Uint8Array(await (await canvasBlob(c, 'image/jpeg', 0.95)).arrayBuffer()));
    c.width = c.height = 0;
  }
  const start = len, count = 3 + pages.length * 3;
  add(`xref\n0 ${count}\n0000000000 65535 f \n${Array.from({ length: count - 1 }, (_, i) => String(at[i + 1]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${count}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

export interface Check { ok: boolean; title: string; note: string; ids?: string[]; page?: number }
/** The questions a print shop asks, answered before the file leaves. */
export function preflight(doc: Doc): Check[] {
  const px = doc.w / widthMm(doc), out: Check[] = [], safe = 4 * px;
  doc.pages.forEach((p, page) => {
    const on = doc.pages.length > 1 ? ` on page ${page + 1}` : '', els = p.els.filter((e) => !e.hidden);
    const soft = els.filter((e) => e.t === 'img' && (e.iw / imgRect(e).w) * px * 25.4 < 200);
    if (soft.length) out.push({ ok: false, title: `${soft.length} soft image${soft.length > 1 ? 's' : ''}${on}`, note: 'Below 200 dpi at this print size. Use a larger original or make it smaller.', ids: soft.map((e) => e.id), page });
    const tight = els.filter((e) => e.t === 'text' && (e.x < safe || e.y < safe || e.x + e.w > doc.w - safe || e.y + e.h > doc.h - safe));
    if (tight.length) out.push({ ok: false, title: `Text close to the cut${on}`, note: 'Keep text at least 4 mm inside the edge so trimming can’t clip it.', ids: tight.map((e) => e.id), page });
    const flush = els.filter((e) => e.t !== 'text' && !e.rot && [e.x, e.y, doc.w - e.x - e.w, doc.h - e.y - e.h].some((v) => v > -2.5 * px && v < px));
    if (flush.length) out.push({ ok: false, title: `Artwork stops at the edge${on}`, note: 'Stretch it 3 mm past the edge, or a white sliver can show after cutting.', ids: flush.map((e) => e.id), page });
  });
  return out.length ? out : [{ ok: true, title: 'Ready for the printer', note: 'Images are sharp, text is clear of the cut, and artwork runs past the edge.' }];
}
/** Extends edge-flush artwork past the trim line. */
export function addBleed(doc: Doc, mm = 3): Doc {
  const px = doc.w / widthMm(doc), b = mm * px, near = (v: number) => v > -b && v < px;
  return { ...doc, pages: doc.pages.map((p) => ({ ...p, els: p.els.map((e) => {
    if (e.t === 'text' || e.rot) return e;
    const l = near(e.x) ? e.x + b : 0, t = near(e.y) ? e.y + b : 0, r = near(doc.w - e.x - e.w) ? b + doc.w - e.x - e.w : 0, d = near(doc.h - e.y - e.h) ? b + doc.h - e.y - e.h : 0;
    return l || t || r || d ? { ...e, x: e.x - l, y: e.y - t, w: e.w + l + r, h: e.h + t + d } : e;
  }) })) };
}
export function download(b: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
