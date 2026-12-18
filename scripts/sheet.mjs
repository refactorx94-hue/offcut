// Lays screenshots out on one page: node scripts/sheet.mjs out.png columns width file...
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const [out, cols, width, ...files] = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage({ viewport: { width: +width, height: 600 } });
await p.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;background:#888;font:13px sans-serif}img{width:100%;display:block}</style>` + files.map((f) => `<div>${f.split('/').pop()}<img src="data:image/png;base64,${readFileSync(f, 'base64')}"></div>`).join(''), { waitUntil: 'load' });
await p.screenshot({ path: out, fullPage: true }); await b.close();
