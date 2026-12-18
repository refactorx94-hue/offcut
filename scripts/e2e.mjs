// End-to-end check of the editor against the built app: npm run build, npm run preview, then node scripts/e2e.mjs
import { chromium } from 'playwright';
import jsqr from 'jsqr';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:4173', out = process.argv[3] ?? 'shots';
mkdirSync(out, { recursive: true });
const jsQR = jsqr.default ?? jsqr;
const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), p = await ctx.newPage();
const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
const step = async (n, f) => { try { await f(); } catch (e) { ok(n, false, e.message.split('\n').slice(0, 3).join(' ')); await p.screenshot({ path: `${out}/fail-${n.replace(/\W+/g, '-')}.png` }); await p.keyboard.press('Escape'); } };
p.setDefaultTimeout(8000);
const layers = () => p.locator('.stage .art [data-id]').count();
const saved = () => p.waitForFunction(() => document.querySelector('.saved')?.textContent === 'Saved on this device');
const docs = () => p.evaluate(() => new Promise((r) => { const q = indexedDB.open('offcut'); q.onsuccess = () => { const a = q.result.transaction('docs').objectStore('docs').getAll(); a.onsuccess = () => { q.result.close(); r(a.result); }; }; }));
const get = async (click) => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), click()]); const f = `${out}/${d.suggestedFilename()}`; await d.saveAs(f); return f; };

await p.goto(`${base}/app.html`); await p.getByText('What are you cutting today?').waitFor(); ok('home lists every template', (await p.locator('.samples .tile').count()) === 62, `${await p.locator('.samples .tile').count()}`);
const H = await p.evaluate(() => document.documentElement.scrollHeight); for (let y = 0; y < H; y += 800) { await p.mouse.wheel(0, 800); await p.waitForTimeout(60); }
await p.waitForFunction(() => [...document.querySelectorAll('.samples .thumb')].every((x) => x.querySelector('svg'))); await p.evaluate(() => scrollTo(0, 0));
const clash = await p.evaluate(() => [...document.querySelectorAll('.samples .tile')].flatMap((t) => { const r = [...t.querySelectorAll('svg > *')].flatMap((g, n) => [...g.querySelectorAll('text')].map((x) => { const q = x.getBoundingClientRect(); return { n, s: x.textContent, left: q.left, right: q.right, top: q.top, bottom: q.bottom }; })); return r.some((a, i) => r.some((b, k) => k > i && (a.n !== b.n || a.s !== b.s) && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 3 && b.top < a.bottom - 3)) ? [t.textContent.slice(-30)] : []; }));
ok('no template text overlaps', !clash.length, clash.join(', '));
await p.screenshot({ path: `${out}/home.png` });
await step('template deep link', async () => { await p.goto(`${base}/app.html?template=swim`); await p.locator('.stage .art text').first().waitFor(); ok('template deep link', (await layers()) === 8, `${await layers()} layers`); });
await p.waitForTimeout(500); await p.getByRole('tab', { name: 'Layers' }).click(); await p.getByRole('button', { name: 'Headline', exact: true }).click();
await p.screenshot({ path: `${out}/editor.png` }); await p.screenshot({ path: `${out}/editor.jpg`, type: 'jpeg', quality: 88 }); await p.getByRole('tab', { name: 'Selection' }).click(); await p.keyboard.press('Escape');
ok('no template breaks a word', await p.evaluate(() => [...document.querySelectorAll('.panel .thumb text')].every((t) => [...t.querySelectorAll('tspan')].every((s) => s.textContent.trim().length !== 1))));
const at = async (fx, fy) => { const r = await p.locator('.paper').boundingBox(); return [r.x + r.width * fx, r.y + r.height * fy]; };
await step('drag', async () => {
  const before = (await docs()).at(-1), [x, y] = await at(0.2, 0.12);
  await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 37, y + 61, { steps: 6 }); await p.mouse.up(); await saved();
  const a = (await docs()).find((d) => d.id === before.id), h = (d) => d.pages[0].els.find((e) => e.name === 'Headline');
  ok('drag moves the headline', h(a).x > h(before).x && h(a).y > h(before).y, `${h(before).x},${h(before).y} to ${Math.round(h(a).x)},${Math.round(h(a).y)}`);
  await p.locator('.inspector').screenshot({ path: `${out}/inspector.png` });
  await p.keyboard.press('Control+z'); await saved();
  ok('undo restores it', h((await docs()).find((d) => d.id === before.id)).x === 90);
});
await step('corner resize', async () => {
  const k = await p.locator('.over .knob').last().count(); ok('handles show', k > 0);
  const size = () => p.getByLabel('Size', { exact: true }).inputValue(), s0 = +(await size()), r = await p.locator('.over rect.knob').nth(2).boundingBox();
  await p.mouse.move(r.x + 6, r.y + 6); await p.mouse.down(); await p.mouse.move(r.x - 50, r.y - 40, { steps: 5 }); await p.mouse.up();
  ok('corner drag scales text', +(await size()) < s0, `${s0} to ${await size()}`); await p.keyboard.press('Control+z');
});
await step('type', async () => {
  const [x, y] = await at(0.2, 0.12); await p.mouse.dblclick(x, y); await p.locator('.type-in').fill('Pond\nswim'); await p.keyboard.press('Escape'); await p.mouse.click(...(await at(1.2, 0.5)));
  ok('typing edits text', (await p.locator('.art').textContent()).includes('Pond'));
});
await step('elements', async () => {
  const n = await layers(); await p.getByRole('button', { name: 'Elements' }).click(); await p.getByLabel('Add flower').click(); await p.getByLabel('Add star').first().click(); ok('adds elements', (await layers()) === n + 2);
  await p.waitForTimeout(200); await p.screenshot({ path: `${out}/elements.png` });
  await p.keyboard.press('Control+a'); await p.keyboard.press('Control+g'); await p.keyboard.press('Control+z'); await p.keyboard.press('Escape');
});
await step('pen', async () => {
  const n = await layers(); await p.getByRole('button', { name: 'Pen', exact: true }).click();
  const pts = [[0.3, 0.3], [0.7, 0.35], [0.5, 0.6]]; for (const [i, q] of pts.entries()) { const [x, y] = await at(...q); await p.mouse.move(x, y); await p.mouse.down(); if (i === 1) await p.mouse.move(x + 20, y + 50, { steps: 4 }); await p.mouse.up(); }
  await p.mouse.click(...(await at(0.3, 0.3))); ok('pen closes a shape', (await layers()) === n + 1);
  await p.getByRole('button', { name: 'Edit points' }).click(); const r = await p.locator('.over rect.knob').nth(2).boundingBox(); await p.mouse.move(r.x + 5, r.y + 5); await p.mouse.down(); await p.mouse.move(r.x + 60, r.y + 30, { steps: 4 }); await p.mouse.up();
  await p.screenshot({ path: `${out}/pen.png` }); await p.keyboard.press('Escape'); await p.keyboard.press('Delete'); ok('delete removes it', (await layers()) === n);
});
await step('layers', async () => {
  await p.getByRole('tab', { name: 'Layers' }).click(); await p.locator('.layers li').first().getByLabel('Hide layer').click(); await p.waitForTimeout(150); await p.screenshot({ path: `${out}/layers.png` });
  const first = await p.locator('.layer-name').first().textContent(); await p.locator('.layers li').first().dragTo(p.locator('.layers li').nth(3)); ok('layers reorder by drag', (await p.locator('.layer-name').first().textContent()) !== first);
  await p.getByRole('tab', { name: /Page|Selection/ }).click();
});
await step('image and cut-out', async () => {
  const data = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 500; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 500); g.addColorStop(0, '#dfe6ee'); g.addColorStop(1, '#c9d2dc'); x.fillStyle = g; x.fillRect(0, 0, 600, 500); x.fillStyle = '#b3402a'; x.beginPath(); x.ellipse(300, 260, 150, 170, 0, 0, 7); x.fill(); x.fillStyle = '#2d6b3c'; x.fillRect(290, 50, 18, 60); return c.toDataURL('image/png'); });
  await p.getByRole('button', { name: 'Media', exact: true }).click(); await p.locator('.panel input[type=file]').first().setInputFiles({ name: 'apple.png', mimeType: 'image/png', buffer: Buffer.from(data.split(',')[1], 'base64') });
  await p.getByRole('button', { name: 'Remove background' }).click(); await p.waitForTimeout(900);
  const a = await p.evaluate(() => { const c = document.querySelector('.checker canvas'), x = c.getContext('2d'); return [x.getImageData(5, 5, 1, 1).data[3], x.getImageData(590, 490, 1, 1).data[3], x.getImageData(300, 260, 1, 1).data[3]]; });
  ok('cut-out clears the background and keeps the subject', a[0] === 0 && a[1] === 0 && a[2] === 255, a.join()); await p.screenshot({ path: `${out}/cutout.png` }); await p.getByRole('button', { name: 'Use this cut-out' }).click(); await p.locator('dialog').waitFor({ state: 'detached' });
});
await step('brand', async () => { await p.getByRole('button', { name: 'Brand' }).click(); await p.getByRole('button', { name: 'Make a brand kit' }).click(); await p.getByRole('button', { name: 'Apply to this design' }).click(); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/brand.png` }); await p.locator('.stage').focus().catch(() => {}); await p.getByLabel('Undo').click(); });
await step('resize', async () => {
  await p.getByRole('button', { name: 'Resize' }).click(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/resize.png` });
  const n = (await docs()).length; await p.getByRole('button', { name: /Story or reel/ }).click(); await p.getByRole('button', { name: /Wide banner/ }).click(); await p.getByRole('button', { name: 'Make 2 copies' }).click(); await p.locator('dialog').waitFor({ state: 'detached' }); ok('resize makes copies', (await docs()).length === n + 2);
});
await step('versions', async () => { await p.getByRole('button', { name: 'Versions' }).click(); await p.getByLabel('Version name').fill('Before the print run'); await p.locator('.panel form button').click(); await p.getByText('Before the print run').waitFor(); await p.getByRole('button', { name: 'Restore' }).first().click(); await p.getByText(/Restored/).waitFor(); ok('versions save and restore', true); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/versions.png` }); });
await step('exports', async () => {
  const open = () => p.getByRole('button', { name: 'Export' }).click(), dl = () => p.getByRole('button', { name: 'Download' }).click();
  await open(); await p.waitForTimeout(400); await p.getByText('Preview how the inks may look').click(); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/export.png` });
  const t = Date.now(), pdf = readFileSync(await get(dl)), s = pdf.toString('latin1'); ok('print PDF is CMYK with trim and bleed', s.startsWith('%PDF') && s.includes('/DeviceCMYK') && s.includes('/TrimBox') && s.includes('%%EOF'), `${(pdf.length / 1e6).toFixed(1)} MB in ${Date.now() - t} ms`);
  for (const [f, test] of [['PNG', (x) => x.readUInt32BE(16) === 2700], ['JPG', (x) => x[0] === 255 && x[1] === 216], ['SVG', (x) => x.includes('@font-face') && x.includes('<text')], ['Project', (x) => JSON.parse(x).offcut === 1]]) { await open(); await p.getByRole('button', { name: f, exact: true }).click(); const d = readFileSync(await get(dl)); ok(`${f} export`, test(d), `${(d.length / 1e3).toFixed(0)} KB`); }
});
await step('present', async () => { await p.getByRole('button', { name: 'Present' }).click(); await p.waitForTimeout(1800); await p.screenshot({ path: `${out}/present.png` }); const edge = await p.locator('.present-page').evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round((r.width / r.height) * 100), r.height <= innerHeight + 1, getComputedStyle(e).overflow]; }); ok('presentation is clipped to the page', edge[0] === 75 && edge[1] && edge[2] === 'hidden', edge.join()); await p.keyboard.press('Escape'); await p.locator('.present').waitFor({ state: 'detached' }); ok('present opens and closes', true); });
await step('import project', async () => { await p.getByLabel('All designs').click(); await p.locator('.home').waitFor(); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/home-full.png` }); await p.locator('.home input[type=file]').setInputFiles(`${out}/Harbour swim.offcut`); await p.locator('.editor').waitFor(); ok('project file opens', (await layers()) > 8); });
await step('hostile project', async () => {
  const j = JSON.parse(readFileSync(`${out}/Harbour swim.offcut`, 'utf8')); j.doc.pages[0].bg = '"/><script>window.pwned=1</script><image href="x" onerror="window.pwned=1'; j.doc.pages[0].els[0].c = ['"><img src=x onerror=window.pwned=1>']; writeFileSync(`${out}/bad.offcut`, JSON.stringify(j));
  await p.getByLabel('All designs').click(); await p.locator('.home input[type=file]').setInputFiles(`${out}/bad.offcut`); await p.locator('.editor').waitFor(); await p.waitForTimeout(500); ok('a hostile project file can’t run script', !(await p.evaluate(() => window.pwned)));
});
await step('offline', async () => {
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => (await caches.keys()).length > 0); await p.waitForTimeout(800); await ctx.setOffline(true);
  await p.goto(`${base}/app.html?template=quote`); await p.locator('.stage .art text').first().waitFor(); ok('opens a design with no connection', true); await p.goto(`${base}/index.html`); ok('website opens offline', (await p.locator('h1').count()) === 1); await ctx.setOffline(false);
});
await step('speed', async () => {
  await p.goto(`${base}/app.html?template=quote`); await p.locator('.stage .art text').first().waitFor(); await p.getByRole('button', { name: 'Elements' }).click();
  for (let i = 0; i < 8; i++) await p.getByLabel('Add sun').click(); for (let i = 0; i < 5; i++) { await p.keyboard.press('Control+a'); await p.keyboard.press('Control+d'); } const n = await layers();
  await p.keyboard.press('Escape'); const [x, y] = await at(0.5, 0.5); await p.mouse.move(x, y); await p.mouse.down(); await p.evaluate(() => { window.ft = []; let l = performance.now(); const f = (t) => { window.ft.push(t - l); l = t; if (window.ft.length < 90) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  for (let i = 0; i < 60; i++) await p.mouse.move(x + i * 2, y + i); await p.mouse.up(); await p.waitForFunction(() => window.ft.length >= 90); const ft = (await p.evaluate(() => window.ft)).sort((a, c) => a - c); ok(`dragging with ${n} layers stays smooth`, ft[67] < 40, `median ${ft[45].toFixed(0)} ms, 75th ${ft[67].toFixed(0)} ms per frame`);
});
const docNow = async () => { await saved(); const id = await p.evaluate(() => location.hash.slice(1)); return (await docs()).find((d) => d.id === id); };
const els = async (t) => (await docNow()).pages[0].els.filter((x) => x.t === t);
await step('find templates', async () => {
  await p.goto(`${base}/app.html`); await p.getByLabel('Search templates').fill('birthday'); ok('template search', (await p.locator('.samples .tile').count()) === 1); await p.getByLabel('Search templates').fill(''); await p.getByRole('button', { name: 'School', exact: true }).click(); ok('template filter', (await p.locator('.samples .tile').count()) === 4);
});
await step('charts, tables, QR', async () => {
  await p.goto(`${base}/app.html?template=quote`); await p.locator('.stage .art text').first().waitFor(); await p.getByRole('button', { name: 'Data', exact: true }).click();
  await p.getByLabel('Add columns chart').click(); await p.getByLabel('Row 1, column 2').fill('1,250.5'); let c = (await els('chart'))[0]; ok('chart numbers edit', c.rows[0][1] === 1250.5, String(c.rows[0]));
  await p.getByLabel('Row 1, column 1').evaluate((n) => { const d = new DataTransfer(); d.setData('text/plain', 'North\t10\nSouth\t20\nEast\t30\nWest\t-5\nMid\t7'); n.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  c = (await els('chart'))[0]; ok('pasting spreadsheet cells fills a chart', c.rows.length === 5 && c.rows[3][1] === -5, JSON.stringify(c.rows)); const gb = await p.locator('.sheet-edit').boundingBox(), rb = await p.getByRole('button', { name: 'Row', exact: true }).boundingBox(); ok('every chart row can be seen', gb.height > 170 && rb.y >= gb.y + gb.height, `${Math.round(gb.height)} px`); await p.screenshot({ path: `${out}/chart.png` });
  await p.getByRole('button', { name: 'Add a table' }).click(); await p.getByLabel('Row 2, column 1').fill('Tall <b>mug</b>'); ok('table cells edit and stay plain text', (await p.locator('.art').textContent()).includes('Tall <b>mug</b>')); await p.waitForTimeout(250); await p.screenshot({ path: `${out}/table.png` });
  await p.getByLabel('Link or text for the QR code').fill('https://example.com/menu?table=4'); await p.locator('.panel form button').click(); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.getByRole('button', { name: 'Export' }).click(); await p.getByRole('button', { name: 'PNG', exact: true }).click(); const png = readFileSync(await get(() => p.getByRole('button', { name: 'Download' }).click()));
  const px = await p.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const s = Math.round(i.width * 0.36), d = x.getImageData((i.width - s) / 2, (i.height - s) / 2, s, s); return { s, d: btoa(Array.from(d.data, (v) => String.fromCharCode(v)).join('')) }; }, png.toString('base64'));
  const read = jsQR(new Uint8ClampedArray(Buffer.from(px.d, 'base64')), px.s, px.s); ok('exported QR code scans', read?.data === 'https://example.com/menu?table=4', read?.data);
});
await step('drawn artwork and effects', async () => {
  await p.goto(`${base}/app.html?template=loaf`); await p.locator('.stage .art text').first().waitFor(); await p.waitForTimeout(300); const [x, y] = await at(0.5, 0.12); await p.mouse.click(x, y);
  for (const [n, has] of [['3D', 'text:nth-of-type(8), g:nth-of-type(8)'], ['Misprint', '[style*=multiply]'], ['Hollow', '[fill=none][stroke]'], ['Neon', 'filter feGaussianBlur'], ['Slices', 'clipPath rect']]) { await p.getByRole('button', { name: n, exact: true }).click(); ok(`text effect: ${n}`, (await p.locator('.stage .art').locator(has).count()) > 0 && (await p.locator('.stage .art').textContent()).includes('Out of the')); }
  await p.keyboard.press('Escape'); await p.getByRole('button', { name: 'Elements' }).click(); await p.getByLabel('Search elements').fill('knit'); await p.getByLabel('Add knitting').click(); const g = (await els('gfx')).at(-1); ok('drawn artwork adds and can be recoloured', g.key === 'knitting' && g.c.length === 4 && (await p.locator('.stage .art path').count()) > 4); await p.screenshot({ path: `${out}/art.png` });
  await p.goto(`${base}/app.html?template=flash`); await p.locator('.stage .art text').first().waitFor(); await p.waitForTimeout(300); await p.getByRole('button', { name: 'Export' }).click(); await p.getByRole('button', { name: 'PNG', exact: true }).click(); const png = readFileSync(await get(() => p.getByRole('button', { name: 'Download' }).click()));
  const n = await p.evaluate(async (b64) => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = 270; c.height = 480; const z = c.getContext('2d'); z.drawImage(i, 0, 0, 270, 480); const d = z.getImageData(0, 0, 270, 480).data; let k = 0, s = 0; for (let j = 0; j < d.length; j += 4) { if (d[j] > 190 && d[j + 1] < 150 && d[j + 2] > 90) k++; if (d[j] < 110 && d[j + 1] > 170 && d[j + 2] > 200) s++; } return [k, s]; }, png.toString('base64')); ok('neon glow and artwork survive PNG export', n[0] > 300 && n[1] > 100, n.join());
});
await step('remix keeps outlined words readable', async () => {
  await p.goto(`${base}/app.html?template=gig`); await p.locator('.stage .art text').first().waitFor(); await p.getByRole('button', { name: 'Remix' }).click(); await p.waitForFunction(() => document.querySelectorAll('.panel .thumb svg').length >= 6); await p.waitForTimeout(400);
  const low = await p.evaluate(() => { const L = (h) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    return [...document.querySelectorAll('.panel .thumb svg')].flatMap((s) => { const g = [...s.querySelectorAll('g[stroke][stroke-linejoin]')].find((x) => x.querySelector('text')); if (!g) return ['none']; const a = L(g.getAttribute('stroke')), f = [...g.parentElement.querySelectorAll('[fill^="#"]')].at(-1).getAttribute('fill'), b = L(f), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); return k < 3.5 ? [k.toFixed(1)] : []; }); });
  ok('remixed outlined headlines stay readable', !low.length, low.join());
});
await step('part styling and lists', async () => {
  await p.goto(`${base}/app.html?template=loaf`); await p.locator('.stage .art text').first().waitFor(); await p.waitForTimeout(300);
  const [x, y] = await at(0.5, 0.12); await p.mouse.dblclick(x, y); await p.locator('.type-in').waitFor(); await p.keyboard.press('Control+Home'); for (let i = 0; i < 3; i++) await p.keyboard.press('Shift+ArrowRight'); await p.getByText('Styling “Out”').waitFor();
  await p.getByLabel('Italic').click(); await p.getByRole('button', { name: /^Colour/ }).click(); await p.getByLabel('#2546c7').first().click(); let t = (await els('text'))[0]; ok('styles only the highlighted letters', t.runs?.length === 1 && t.runs[0].b === 3 && t.runs[0].ital && t.runs[0].fill === '#2546c7' && t.fill === '#fff3dc', JSON.stringify(t.runs));
  await p.mouse.dblclick(x, y); await p.keyboard.press('Control+Home'); await p.keyboard.type('Hot! '); t = (await els('text'))[0]; ok('styling follows its letters while typing', t.text.startsWith('Hot! Out') && t.text.slice(t.runs[0].a, t.runs[0].b) === 'Out', JSON.stringify(t.runs)); await p.screenshot({ path: `${out}/part.png` });
  await p.keyboard.press('Escape'); await p.getByLabel('Bulleted list').click(); ok('lists', (await els('text'))[0].list === 'dot' && (await p.locator('.art').textContent()).includes('•'));
});
await step('remix', async () => {
  await p.goto(`${base}/app.html?template=monthly`); await p.locator('.stage .art text').first().waitFor(); const was = await docNow(); await p.getByRole('button', { name: 'Remix' }).click(); await p.waitForFunction(() => document.querySelectorAll('.panel .thumb svg').length >= 4); await p.waitForTimeout(500);
  await p.locator('.panel .tile').nth(2).click(); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/remix.png` }); const now = await docNow(); ok('remix restyles every page and keeps the words', now.pages.every((g, i) => JSON.stringify([g.bg, g.els]) !== JSON.stringify([was.pages[i].bg, was.pages[i].els])) && now.pages[0].els.find((e) => e.t === 'text').text === was.pages[0].els.find((e) => e.t === 'text').text);
  await p.locator('.panel .tile').nth(0).click(); await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z'); ok('undo brings the first look back', (await docNow()).pages[0].bg === was.pages[0].bg);
});
await step('guides and grid', async () => {
  await p.goto(`${base}/app.html?template=loaf`); await p.locator('.stage .art text').first().waitFor(); await p.getByLabel('Show rulers').check(); const r = await p.locator('.rule.v').boundingBox(), [gx, gy] = await at(0.25, 0.5);
  await p.mouse.move(r.x + 8, gy); await p.mouse.down(); await p.mouse.move(gx, gy, { steps: 5 }); await p.mouse.up(); let d = await docNow(); ok('a guide pulls out of the ruler', Math.abs(d.guides?.v[0] - 270) < 6, JSON.stringify(d.guides));
  await p.getByLabel('From left').fill('200'); await p.getByLabel('Column grid').check(); await p.screenshot({ path: `${out}/guides.png` }); await p.getByLabel('Column grid').uncheck();
  const k = (await p.locator('.paper').boundingBox()).width / 1080, [x, y] = await at(0.5, 0.12); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + 40, y + 10, { steps: 3 }); await p.mouse.move(x + 133 * k, y + 37 * k, { steps: 5 }); await p.mouse.up(); ok('layers snap to a guide', (await els('text'))[0].x === 200, String((await els('text'))[0].x));
  await p.keyboard.press('Escape'); await p.getByLabel('Remove guide').click(); d = await docNow(); ok('guides remove', d.guides.v.length === 0); await p.getByLabel('Show rulers').uncheck();
});
await step('make many', async () => {
  await p.goto(`${base}/app.html?template=certificate`); await p.locator('.stage .art text').first().waitFor(); await p.getByRole('button', { name: 'Data', exact: true }).click(); await p.getByRole('button', { name: 'Make many from a list' }).click();
  await p.locator('.bulk-in').fill('Student name,for keeping at it when it was hard\n"Okafor, Chidi",for kindness\nMaximiliana Featherstonehaugh-Cholmondeley,for maths\nLi,for art'); await p.waitForFunction(() => document.querySelectorAll('.bulk-prev .thumb svg').length === 3); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/bulk.png` });
  await p.getByRole('button', { name: 'Make 3 pages' }).click(); await p.locator('dialog').waitFor({ state: 'detached' }); const d = await docNow(), txt = (i) => d.pages[i].els.filter((e) => e.t === 'text').map((e) => e.text); ok('a list becomes pages', d.pages.length === 3 && txt(0).includes('Okafor, Chidi') && txt(2).includes('for art'), JSON.stringify(txt(0)));
  const s = d.pages.map((g) => g.els.find((e) => e.t === 'text' && e.font === 'Caveat').size); ok('long names shrink to fit', s[1] < s[0] && s[0] === 120, s.map(Math.round).join());
});
await step('video and GIF', async () => {
  await p.goto(`${base}/app.html?template=carousel`); await p.locator('.stage .art text').first().waitFor(); await p.getByRole('button', { name: 'Export' }).click(); await p.getByRole('button', { name: 'Video', exact: true }).click(); await p.locator('.export input[type=range]').fill('2'); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/video-dialog.png` });
  const f = await get(() => p.getByRole('button', { name: 'Download' }).click()), v = readFileSync(f), info = await p.evaluate(async ([b, type]) => { const v = document.createElement('video'); v.muted = true; v.src = `data:${type};base64,${b}`; await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j(new Error('video will not play')); }); if (!Number.isFinite(v.duration)) { v.currentTime = 1e6; await new Promise((r) => (v.ondurationchange = r)); } const shot = async (t) => { v.currentTime = t; await new Promise((r) => (v.onseeked = r)); const c = document.createElement('canvas'); c.width = c.height = 1; c.getContext('2d').drawImage(v, 0, 0, 20, 20, 0, 0, 1, 1); return [...c.getContext('2d').getImageData(0, 0, 1, 1).data].slice(0, 3); }; return { d: v.duration, w: v.videoWidth, h: v.videoHeight, a: await shot(1), b: await shot(3), c: await shot(5) }; }, [v.toString('base64'), f.endsWith('mp4') ? 'video/mp4' : 'video/webm']);
  ok('video plays, with each page in turn', info.d > 5 && info.d < 8 && info.a[0] < 60 && info.b[2] < 215 && info.c[2] < 180 && info.w === 1080, JSON.stringify(info) + ' ' + f.split('.').pop());
  await p.getByRole('button', { name: 'Export' }).click(); await p.getByRole('button', { name: 'GIF', exact: true }).click(); await p.locator('.export input[type=range]').fill('2'); const g = readFileSync(await get(() => p.getByRole('button', { name: 'Download' }).click())); ok('GIF export', g.toString('latin1', 0, 6) === 'GIF89a' && g.includes('NETSCAPE'), `${(g.length / 1e3).toFixed(0)} KB`); writeFileSync(`${out}/test.gif`, g);
});
await step('folders and search', async () => {
  await p.getByLabel('All designs').click(); await p.locator('.docs li').first().waitFor(); await p.locator('.docs li').first().hover(); await p.getByLabel(/^Rename or move/).first().click(); await p.getByLabel('Name', { exact: true }).fill('Coffee series'); await p.getByLabel('Folder', { exact: true }).fill('Spring launch'); await p.getByRole('button', { name: 'Save', exact: true }).click(); await p.getByRole('button', { name: 'Spring launch', exact: true }).click(); await p.waitForTimeout(300);
  ok('folders filter designs', (await p.locator('.docs li').count()) === 1); await p.screenshot({ path: `${out}/folders.png` }); await p.getByRole('button', { name: 'All folders' }).click(); await p.getByLabel('Search your designs').fill('kettle rest'); ok('search finds words inside a design', (await p.locator('.docs li').count()) === 1 && (await p.locator('.doc b').first().textContent()) === 'Coffee series');
});
await step('phone touch', async () => {
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), q = await m.newPage(); q.on('pageerror', (e) => errors.push('touch ' + e.message)); await q.goto(`${base}/app.html?template=loaf`); await q.locator('.stage .art text').first().waitFor(); await q.waitForTimeout(400);
  const c = await m.newCDPSession(q), touch = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) }), w = async () => (await q.locator('.paper').boundingBox()).width, r = await q.locator('.paper').boundingBox(), tx = r.x + r.width / 2, ty = r.y + r.height * 0.12;
  const pos = () => q.evaluate(() => { const t = document.querySelector('.art text').getBoundingClientRect(), b = document.querySelector('.paper').getBoundingClientRect(); return Math.round(t.top - b.top); }), y0 = await pos();
  await touch('touchStart', [[tx, ty]]); await touch('touchMove', [[tx, ty + 60]]); await touch('touchEnd', []); ok('a swipe doesn’t move an unselected layer', (await pos()) === y0);
  await q.touchscreen.tap(tx, ty); await q.locator('.quick').waitFor(); await q.screenshot({ path: `${out}/phone-quick.png` }); await touch('touchStart', [[tx, ty]]); for (let i = 1; i < 7; i++) await touch('touchMove', [[tx, ty + i * 10]]); await touch('touchEnd', []); ok('a selected layer drags by finger', (await pos()) > y0 + 20, `${y0} to ${await pos()}`);
  const w0 = await w(); await touch('touchStart', [[150, 400], [240, 400]]); for (let i = 1; i < 7; i++) await touch('touchMove', [[150 - i * 12, 400], [240 + i * 12, 400]]); await touch('touchEnd', []); await q.waitForTimeout(150); ok('pinch zooms the page', (await w()) > w0 * 1.8, `${Math.round(w0)} to ${Math.round(await w())}`);
  await q.locator('.quick').getByRole('button', { name: 'Text' }).tap(); await q.locator('.type-in').waitFor(); ok('quick bar edits text', true); await m.close();
});
await step('phone', async () => { const m = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), q = await m.newPage(); q.on('pageerror', (e) => errors.push('phone ' + e.message)); await q.goto(`${base}/app.html`); await q.waitForTimeout(900); await q.screenshot({ path: `${out}/phone-home.png` }); await q.goto(`${base}/app.html?template=loaf`); await q.locator('.stage .art text').first().waitFor(); await q.waitForTimeout(400); await q.screenshot({ path: `${out}/phone-editor.png` }); await q.getByRole('button', { name: 'Text' }).tap(); await q.waitForTimeout(400); await q.screenshot({ path: `${out}/phone-panel.png` }); ok('phone has no sideways scroll', await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await m.close(); });
ok('no page errors', !errors.length, [...new Set(errors)].slice(0, 5).join(' | '));
await b.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
