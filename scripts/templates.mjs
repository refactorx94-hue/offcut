// Draws every page of every template, checks the lettering, and saves contact sheets.
// node scripts/templates.mjs [outDir]   (starts its own dev server)
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
const remix = process.argv.includes('--remix');   // draws each design remixed, to check the words stay readable
const out = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? (remix ? 'shots/remix' : 'shots/templates'); mkdirSync(out, { recursive: true });
const s = await createServer({ server: { port: 4174, strictPort: true }, logLevel: 'error' }); await s.listen();
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
await p.goto('http://localhost:4174/index.html');
const found = await p.evaluate(async (remix) => {
  const [{ TEMPLATES }, { loadFonts }, { docFonts, pageSvg }] = await Promise.all([import('/src/core/templates.ts'), import('/src/core/fonts.ts'), import('/src/core/render.ts')]);
  const { restyle, PALETTES, LOOK_FONTS } = await import('/src/core/remix.ts'); if (remix) await loadFonts(LOOK_FONTS.flat());
  const docs = TEMPLATES.map((t, i) => { const d = t.make(); return [t, remix ? { ...d, pages: restyle(d.pages, PALETTES[(i * 5 + 3) % PALETTES.length][1], ...LOOK_FONTS[(i * 4) % LOOK_FONTS.length]) } : d]; }); await loadFonts(docs.flatMap(([, d]) => [...docFonts(d.pages)]));
  document.head.querySelectorAll('style, link[rel=stylesheet]').forEach((x) => x.remove());
  document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;padding:12px;display:flex;flex-wrap:wrap;gap:12px;background:#888;font:12px sans-serif;height:auto';
  const bad = [];
  for (const [t, d] of docs) d.pages.forEach((pg, i) => {
    const h = 310, w = (h * d.w) / d.h, box = document.createElement('div'), n = `${t.id} ${i + 1}`; box.className = 'one'; box.style.cssText = `width:${w}px`; box.innerHTML = `<div style="height:${h}px">${pageSvg(d, pg, () => undefined)}</div>${n}`; document.body.append(box);
    const svg = box.querySelector('svg'); svg.style.cssText = 'display:block;width:100%;height:100%'; const R = svg.getBoundingClientRect();
    const r = [...svg.children].slice(1).filter((g, i) => ['text', 'chart', 'table'].includes(pg.els[i].t) && !pg.els[i].name?.startsWith('Backdrop')).map((g) => { const q = [...g.querySelectorAll('text')].map((x) => x.getBoundingClientRect()).filter((x) => x.width); return { left: Math.min(...q.map((x) => x.left)), right: Math.max(...q.map((x) => x.right)), top: Math.min(...q.map((x) => x.top)), bottom: Math.max(...q.map((x) => x.bottom)) }; });
    r.forEach((a, k) => { if (a.left < R.left - 1 || a.right > R.right + 1 || a.top < R.top - 2 || a.bottom > R.bottom + 2) bad.push(`${n}: text runs off the page`); r.slice(k + 1).forEach((c) => { if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 2 && c.top < a.bottom - 2) bad.push(`${n}: text overlaps`); }); });
    if ([...svg.querySelectorAll('tspan[x]')].some((x) => x.textContent.trim().length === 1 && !pg.els.some((e) => e.t === 'text' && e.text.trim() === x.textContent.trim()))) bad.push(`${n}: a word is broken`);
  });
  const look = new Map(); let heavy = 0;
  for (const [t, d] of docs) { const e = d.pages[0].els, big = e.filter((x) => x.t === 'text').sort((x, y) => y.size - x.size)[0], k = `${big.font} + ${e.filter((x) => x.t === 'gfx').sort((x, y) => y.w * y.h - x.w * x.h)[0]?.key ?? 'type only'}`; if (k.endsWith('type only')) continue; if (look.has(k)) bad.push(`${t.id} and ${look.get(k)} share a look: ${k}`); look.set(k, t.id); }
  for (const [t, d] of docs) d.pages.forEach((pg, i) => { const n = pageSvg(d, pg, () => undefined).length; heavy = Math.max(heavy, n); if (n > 400e3) bad.push(`${t.id} ${i + 1}: ${Math.round(n / 1e3)} KB is too heavy`); });
  const { checkShared } = await import('/src/core/community.ts');
  for (const [t, d] of docs) try { checkShared({ offcut: 1, licence: 'MIT', agreed: '2026-01-01', by: 'Test', cat: 'Social', doc: d, assets: [] }); } catch (e) { bad.push(`${t.id}: can’t be shared, ${e.message}`); }
  return { heavy, looks: look.size, bad: [...new Set(bad)], count: docs.length, ids: new Set(docs.map(([t]) => t.id)).size };
}, remix);
const H = await p.evaluate(() => document.body.scrollHeight); let i = 0;
await p.setViewportSize({ width: 1600, height: H });
for (let y = 0; y < H; y += 1010) await p.screenshot({ path: `${out}/${++i}.png`, clip: { x: 0, y, width: 1600, height: Math.min(1010, H - y) } });
console.log(`${found.count} templates, ${found.ids} unique ids, ${i} sheets, ${found.looks} different typeface-and-method pairs, heaviest page ${Math.round(found.heavy / 1e3)} KB`); console.log(found.bad.join('\n') || 'lettering is clean');
await b.close(); await s.close(); process.exit(found.bad.length ? 1 : 0);
