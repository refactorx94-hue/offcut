// Renders public/icon.svg to the PNG sizes the manifest lists.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const svg = readFileSync('public/icon.svg', 'utf8'), b = await chromium.launch(), p = await b.newPage();
for (const n of [192, 512]) {
  await p.setViewportSize({ width: n, height: n });
  await p.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${svg}`);
  await p.screenshot({ path: `public/icon-${n}.png` });
}
await b.close();
