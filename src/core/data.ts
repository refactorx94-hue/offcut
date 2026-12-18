import { encode } from 'uqr';
import type { ChartEl, QrEl, TableEl } from './model';

type Esc = (s: unknown) => string;
type Num = (v: unknown) => number;
type Width = (font: string, size: number, s: string, bold?: boolean) => number;
export interface Kit { esc: Esc; n: Num; width: Width }

const nice = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString('en-GB', { maximumFractionDigits: 0 }) : String(Math.round(v * 100) / 100));

export function chartSvg(e: ChartEl, { esc, n, width }: Kit): string {
  const rows = e.rows.map(([l, v]) => [String(l), Number(v) || 0] as const), { w, h } = e;
  if (!rows.length) return '';
  const col = (i: number) => esc(e.colors[i % e.colors.length] ?? '#f2542d'), vals = rows.map((r) => r[1]);
  const text = (s: string, x: number, y: number, size: number, anchor = 'middle', bold = false) =>
    `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" text-anchor="${anchor}"${bold ? ' font-weight="700"' : ''}>${esc(s)}</text>`;
  const fitTo = (strings: string[], room: number) => Math.min(e.size, (e.size * room) / Math.max(1, ...strings.map((s) => width(e.font, e.size, s, true))));
  const wrap = (s: string) => `<g font-family="'${esc(e.font.replace(/['\\]/g, ''))}', sans-serif" fill="${esc(e.ink)}">${s}</g>`;

  if (e.kind === 'pie' || e.kind === 'donut') {
    const total = vals.reduce((a, v) => a + Math.max(0, v), 0) || 1, labels = rows.map(([l, v]) => `${l}${e.vals ? `  ${Math.round((Math.max(0, v) / total) * 100)}%` : ''}`);
    const side = w > h * 1.25, R = (side ? Math.min(h, w * 0.55) : Math.min(w, h * 0.66)) / 2, cx = side ? R : w / 2, cy = side ? h / 2 : R;
    let a = -Math.PI / 2, s = '';
    rows.forEach(([, v], i) => {
      const t = (Math.max(0, v) / total) * Math.PI * 2; if (!t) return;
      const b = a + Math.min(t, Math.PI * 2 - 1e-4), p = (r: number, q: number) => `${n(cx + Math.cos(q) * r)} ${n(cy + Math.sin(q) * r)}`, big = t > Math.PI ? 1 : 0, r = e.kind === 'donut' ? R * 0.56 : 0;
      s += `<path d="M${p(R, a)}A${n(R)} ${n(R)} 0 ${big} 1 ${p(R, b)}${r ? `L${p(r, b)}A${n(r)} ${n(r)} 0 ${big} 0 ${p(r, a)}` : `L${n(cx)} ${n(cy)}`}Z" fill="${col(i)}"/>`;
      a += t;
    });
    const x0 = side ? R * 2 + e.size * 1.2 : 0, top = side ? h / 2 - (rows.length * e.size * 1.5) / 2 : R * 2 + e.size * 0.8, lh = Math.min(e.size * 1.5, (h - Math.max(0, top)) / rows.length), fs = Math.min(fitTo(labels, w - x0 - e.size * 1.4), lh / 1.2);
    labels.forEach((l, i) => { const y = Math.max(0, top) + lh * (i + 0.5); s += `<rect x="${n(x0)}" y="${n(y - fs * 0.4)}" width="${n(fs * 0.8)}" height="${n(fs * 0.8)}" fill="${col(i)}"/>` + text(l, x0 + fs * 1.3, y + fs * 0.35, fs, 'start'); });
    return wrap(s);
  }
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), span = hi - lo || 1;
  if (e.kind === 'row') {
    const step = h / rows.length, lw = Math.min(w * 0.4, Math.max(...rows.map(([l]) => width(e.font, e.size, l))) + e.size * 0.6), vw = e.vals ? Math.max(...vals.map((v) => width(e.font, e.size, nice(v), true))) + e.size * 0.5 : 0;
    const fs = Math.min(fitTo(rows.map((r) => r[0]), lw - e.size * 0.5), step * 0.7), W = w - lw - vw, zero = lw + (-lo / span) * W;
    return wrap(rows.map(([l, v], i) => { const x = lw + ((Math.min(0, v) - lo) / span) * W, bw = (Math.abs(v) / span) * W, y = i * step; return `<rect x="${n(x)}" y="${n(y + step * 0.16)}" width="${n(bw)}" height="${n(step * 0.68)}" fill="${col(e.colors.length > 1 ? i : 0)}"/>` + text(l, 0, y + step / 2 + fs * 0.35, fs, 'start') + (e.vals ? text(nice(v), Math.max(zero, x + bw) + e.size * 0.3, y + step / 2 + fs * 0.35, fs, 'start', true) : ''); }).join(''));
  }
  const step = w / rows.length, fs = fitTo(rows.map((r) => r[0]), step * 0.92), top = e.vals ? e.size * 1.5 : e.size * 0.3, H = h - top - fs * 1.7, Y = (v: number) => top + ((hi - v) / span) * H;
  let s = `<path d="M0 ${n(Y(0))}H${n(w)}" stroke="${esc(e.ink)}" stroke-width="${n(Math.max(1, e.size * 0.07))}"/>`;
  if (e.kind === 'line') {
    const pts = vals.map((v, i) => [step * (i + 0.5), Y(v)]);
    s += `<path d="M${pts.map((p) => p.map(n).join(' ')).join('L')}" fill="none" stroke="${col(0)}" stroke-width="${n(e.size * 0.28)}" stroke-linejoin="round" stroke-linecap="round"/>` + pts.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(e.size * 0.32)}" fill="${col(1)}"/>`).join('');
  } else s += vals.map((v, i) => `<rect x="${n(step * (i + 0.14))}" y="${n(Y(Math.max(0, v)))}" width="${n(step * 0.72)}" height="${n((Math.abs(v) / span) * H)}" fill="${col(i)}"/>`).join('');
  const vs = fitTo(vals.map(nice), step * 0.9);
  return wrap(s + rows.map(([l, v], i) => text(l, step * (i + 0.5), h - fs * 0.35, fs) + (e.vals ? text(nice(v), step * (i + 0.5), Y(Math.max(0, v)) - e.size * 0.5, vs, 'middle', true) : '')).join(''));
}

export function tableSvg(e: TableEl, { esc, n, width }: Kit): string {
  const rows = e.cells, cols = Math.max(1, ...rows.map((r) => r.length)), rh = e.h / Math.max(1, rows.length), pad = e.size * 0.5;
  const want = Array.from({ length: cols }, (_, c) => Math.max(e.size * 2, ...rows.map((r, i) => width(e.font, e.size, r[c] ?? '', e.head && !i) + pad * 2))), sum = want.reduce((a, b) => a + b, 0);
  // Every column gets an even share, then wordier ones take what the others don't need.
  const cw = want.map((v) => (e.w * (v / sum + 1 / cols)) / 2), x = cw.map((_, i) => cw.slice(0, i).reduce((a, b) => a + b, 0));
  let s = rows.map((_, i) => { const f = e.head && !i ? e.hfill : i % 2 === (e.head ? 0 : 1) ? e.alt : 'none'; return f === 'none' ? '' : `<rect y="${n(i * rh)}" width="${n(e.w)}" height="${n(rh)}" fill="${esc(f)}"/>`; }).join('');
  s += rows.map((r, i) => r.map((t, c) => {
    const head = e.head && !i, room = cw[c] - pad * 2, fs = Math.min(e.size, rh * 0.75, (e.size * room) / Math.max(1, width(e.font, e.size, t, head)));
    return t ? `<text x="${n(x[c] + pad)}" y="${n((i + 0.5) * rh + fs * 0.35)}" font-size="${n(fs)}" fill="${esc(head ? e.hink : e.ink)}"${head ? ' font-weight="700"' : ''}>${esc(t)}</text>` : '';
  }).join('')).join('');
  if (e.line !== 'none') s += `<path d="${rows.map((_, i) => `M0 ${n((i + 1) * rh)}H${n(e.w)}`).join('')}" stroke="${esc(e.line)}" stroke-width="${n(Math.max(1, e.size * 0.05))}"/>`;
  return `<g font-family="'${esc(e.font.replace(/['\\]/g, ''))}', sans-serif">${s}</g>`;
}

const qrs = new Map<string, { d: string; size: number }>();
/** Returns undefined when the text is too long for any QR code. */
export function qrPath(data: string) {
  let q = qrs.get(data);
  if (!q) {
    try {
      const r = encode(data || ' ', { ecc: 'M', border: 0 });
      let d = '';
      r.data.forEach((row, y) => { for (let x = 0; x < r.size; x++) if (row[x]) { let k = x; while (k < r.size && row[k]) k++; d += `M${x} ${y}h${k - x}v1h${x - k}z`; x = k; } });
      q = { d, size: r.size };
    } catch { return undefined; }
    if (qrs.size > 400) qrs.clear();
    qrs.set(data, q);
  }
  return q;
}
export function qrSvg(e: QrEl, { esc, n }: Kit) {
  const q = qrPath(String(e.data)), bg = `<rect width="${n(e.w)}" height="${n(e.h)}" fill="${esc(e.light)}"/>`;
  if (!q) return bg;
  // Four clear modules on each side: scanners need that quiet border.
  const m = q.size + 8;
  return `${bg}<path transform="scale(${e.w / m} ${e.h / m}) translate(4 4)" d="${q.d}" fill="${esc(e.dark)}" shape-rendering="crispEdges"/>`;
}

/** CSV or tab-separated text (what spreadsheets put on the clipboard) to rows. */
export function parseTable(src: string): string[][] {
  src = src.replace(/^\uFEFF/, '');
  const first = src.split('\n', 1)[0], sep = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
  const out: string[][] = [[]]; let cell = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell) q = true;
    else if (c === sep) { out[out.length - 1].push(cell.trim()); cell = ''; }
    else if (c === '\n') { out[out.length - 1].push(cell.trim()); cell = ''; out.push([]); }
    else if (c !== '\r') cell += c;
  }
  out[out.length - 1].push(cell.trim());
  return out.filter((r) => r.some(Boolean));
}
