// Turns the Lucide icon set (ISC licence) into one small data file: node scripts/icon-data.mjs
// Every icon becomes a single path, so a design carries its own icons and needs nothing else to draw them.
import { readFileSync, writeFileSync } from 'node:fs';
const from = 'node_modules/lucide-static', nodes = JSON.parse(readFileSync(`${from}/icon-nodes.json`, 'utf8')), tags = JSON.parse(readFileSync(`${from}/tags.json`, 'utf8'));
const r = (v) => Math.round(v * 1000) / 1000;
const oval = (x, y, a, b) => `M${r(x - a)} ${y}a${a} ${b} 0 1 0 ${r(a * 2)} 0a${a} ${b} 0 1 0 ${r(-a * 2)} 0Z`;
const path = ([tag, o]) => {
  const v = Object.fromEntries(Object.entries(o).map(([k, x]) => [k, k === 'd' || k === 'points' ? x : Number(x)]));
  // A path that starts with a lower-case m would carry on from the one before it.
  if (tag === 'path') return v.d.replace(/^m/, 'M').replace(/^(M\s*-?[\d.]+[\s,]*-?[\d.]+)(?=[\s,]*-?[\d.])/, (m) => (o.d[0] === 'm' ? m + 'l' : m));
  if (tag === 'circle') return oval(v.cx, v.cy, v.r, v.r);
  if (tag === 'ellipse') return oval(v.cx, v.cy, v.rx, v.ry);
  if (tag === 'line') return `M${v.x1} ${v.y1}L${v.x2} ${v.y2}`;
  if (tag === 'polyline' || tag === 'polygon') return 'M' + v.points.trim().split(/[\s,]+/).map((n, i) => (i && i % 2 === 0 ? 'L' : '') + n).join(' ') + (tag === 'polygon' ? 'Z' : '');
  if (tag === 'rect') { const { x = 0, y = 0, width: w, height: h } = v, q = v.rx ?? v.ry ?? 0; return q ? `M${r(x + q)} ${y}h${r(w - 2 * q)}a${q} ${q} 0 0 1 ${q} ${q}v${r(h - 2 * q)}a${q} ${q} 0 0 1 ${-q} ${q}h${r(2 * q - w)}a${q} ${q} 0 0 1 ${-q} ${-q}v${r(2 * q - h)}a${q} ${q} 0 0 1 ${q} ${-q}Z` : `M${x} ${y}h${w}v${h}h${-w}Z`; }
  throw new Error(tag);
};
const seen = new Set(), out = [];
for (const [name, list] of Object.entries(nodes)) { const d = list.map(path).join(''); if (seen.has(d)) continue; seen.add(d); out.push([name.replace(/-/g, ' '), d, [...new Set(tags[name] ?? [])].join(' ')]); }
writeFileSync('src/core/icons.json', JSON.stringify(out));
console.log(out.length, 'icons');
