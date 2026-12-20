// Checks photo grids, filters, erasing, blends, drawing, icons, mockups, video, music and presenter notes
// against the built app: node scripts/features.mjs [address] [folder for screenshots]
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { checkShared, rename } from '../src/core/community.ts';
const base = process.argv[2] ?? 'http://localhost:4173', out = process.argv[3] ?? 'shots';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), p = await ctx.newPage();
const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.setDefaultTimeout(9000);
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, x); };
const only = process.env.ONLY, step = async (n, f) => { if (only && n !== only) return; try { await f(); } catch (e) { ok(n, false, e.message.split('\n').slice(0, 3).join(' ')); await p.screenshot({ path: `${out}/fail-${n.replace(/\W+/g, '-')}.png` }); await p.keyboard.press('Escape'); } };
const btn = (name, exact = true) => p.getByRole('button', { name, exact }), rail = (n) => p.locator('.rail').getByRole('button', { name: n, exact: true });
const shot = (n) => p.screenshot({ path: `${out}/new-${n}.png` }), count = () => p.locator('.stage .art [data-id]').count();
const saved = () => p.waitForFunction(() => document.querySelector('.saved')?.textContent === 'Saved on this device');
const doc = () => p.evaluate(() => new Promise((r) => { const q = indexedDB.open('offcut'); q.onsuccess = () => { const a = q.result.transaction('docs').objectStore('docs').get(location.hash.slice(1)); a.onsuccess = () => { q.result.close(); r(a.result); }; }; }));
const page = async () => { await saved(); return (await doc()).pages[0]; };
const get = async (click, wait = 60000) => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: wait }), click()]); const f = `${out}/${d.suggestedFilename()}`; await d.saveAs(f); return f; };
const blank = async (n = 'Square post') => { await p.goto(`${base}/app.html`); await p.locator('.start-sizes').getByRole('button', { name: n }).click(); await p.locator('.stage .paper').waitFor(); };
const range = (label, v) => p.locator('label.slide', { hasText: label }).locator('input').first().fill(String(v));

await p.goto(`${base}/app.html`);
// Test pictures drawn in the browser: a meadow under a sky, with a red ball to erase.
const photo = (seed, ball) => p.evaluate(([seed, ball]) => {
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 330); g.addColorStop(0, `hsl(${(seed * 47) % 360} 45% 45%)`); g.addColorStop(1, '#f3dcc0'); x.fillStyle = g; x.fillRect(0, 0, 900, 330);
  for (let l = 0; l < 3; l++) { x.fillStyle = ['#7d94a8', '#567283', '#3c5a55'][l]; x.beginPath(); x.moveTo(0, 340); for (let i = 0; i <= 900; i += 20) x.lineTo(i, 250 + l * 24 + Math.sin(i / (60 + l * 30) + seed) * 24 + r() * 8); x.lineTo(900, 340); x.fill(); }
  x.fillStyle = '#4f7a3a'; x.fillRect(0, 325, 900, 275); for (let i = 0; i < 16000; i++) { const y = 325 + r() * 275; x.strokeStyle = `hsl(${88 + r() * 30} ${35 + r() * 25}% ${22 + r() * 28}%)`; x.lineWidth = 1 + r(); const X = r() * 900; x.beginPath(); x.moveTo(X, y); x.lineTo(X + r() * 6 - 3, y - 6 - r() * 12); x.stroke(); }
  if (ball) { x.fillStyle = '#e0241b'; x.beginPath(); x.arc(450, 450, 55, 0, 7); x.fill(); }
  return c.toDataURL('image/jpeg', 0.92).split(',')[1];
}, [seed, ball]);
const file = async (n, seed, ball = false) => ({ name: `${n}.jpg`, mimeType: 'image/jpeg', buffer: Buffer.from(await photo(seed, ball), 'base64') });
const media = (files) => p.getByLabel('Photos or video', { exact: true }).setInputFiles(files);

await step('photo grid', async () => {
  await blank(); await rail('Elements').click(); await btn('Photo grids').click(); await btn('Add photo grid: Pinwheel').click(); ok('a photo grid adds its frames', (await count()) === 5);
  await rail('Media').click(); await media([await file('a', 1), await file('b', 2), await file('c', 3), await file('d', 4), await file('e', 5)]);
  await p.waitForFunction(() => document.querySelectorAll('.stage .art image').length === 5); let g = await page(); ok('photos fill the empty frames in turn', g.els.length === 5 && g.els.every((e) => e.src));
  const b = await p.locator('.stage .paper').boundingBox(); await p.mouse.click(b.x + b.width * .05, b.y + b.height - 3); await p.mouse.click(b.x + b.width * 0.2, b.y + b.height * 0.15); await range('Space between', 60); await range('Round corners', 40); g = await page();
  const q = g.els, right = Math.max(...q.map((e) => e.x + e.w)); ok('spacing and corners change for the whole grid', q.every((e) => e.cell.gap === 60 && e.r === 40) && Math.abs(right - 1050) < 1, right); await shot('grid');
  await btn('Resize').click(); await p.locator('.sizes').getByRole('button', { name: /Story or reel/ }).click(); await btn('Change this design').click(); g = await page(); ok('a full-page grid refits another size', Math.abs(Math.max(...g.els.map((e) => e.y + e.h)) - 1890) < 2, Math.max(...g.els.map((e) => e.y + e.h)));
});
await step('photo frame', async () => {
  await blank(); await rail('Elements').click(); await btn('Add photo frame: heart').click(); await rail('Media').click(); await p.locator('.panel .tile').first().click(); const e = (await page()).els[0]; ok('a shaped frame keeps its shape when filled', e.mask === 'heart' && !!e.src && e.w === 540);
});
const middle = () => p.evaluate(async () => { const s = document.querySelector('.stage .art').cloneNode(true); s.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); s.setAttribute('width', 300); s.setAttribute('height', 300); const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(s)); await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 300; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [[150, 110], [150, 190], [60, 70]].map(([a, b]) => [...x.getImageData(a, b, 1, 1).data].slice(0, 3)); });
await step('filters', async () => {
  await blank(); await rail('Media').click(); await p.locator('.panel .tile').first().click(); await p.locator('.looks svg image').first().waitFor(); ok('every filter previews on the photo', (await p.locator('.looks button').count()) === 15); await p.waitForTimeout(200); await shot('filters');
  const was = JSON.stringify(await middle()); await btn('Riso').click(); const riso = await middle(); ok('a two-colour filter keeps to its two inks', riso.every(([r, g, b]) => b > r - 40 && b > g - 5) && JSON.stringify(riso) !== was, JSON.stringify(riso));
  await btn('Old film').click(); ok('grain and dark corners draw', (await p.locator('.stage feTurbulence').count()) === 1 && (await p.locator('.stage mask').count()) === 1); await shot('film');
  await btn('Fix light and colour').click(); const f = (await page()).els[0].f; ok('auto fix picks settings from the photo', f.c !== 1 && f.b > 0.6 && f.b < 1.6, JSON.stringify(f)); await range('Sharpness', 1.5); ok('sharpening draws', (await p.locator('.stage feComposite[operator=arithmetic]').count()) === 1);
});
await step('erase', async () => {
  await blank(); await rail('Media').click(); await media([await file('ball', 9, true)]); await btn('Erase something').click(); await p.waitForFunction(() => document.querySelector('.checker canvas')?.width === 900);
  const c = await p.locator('.checker canvas').boundingBox(), k = c.width / 900; await range('Brush', Math.round(64 * k)); const at = (x, y) => [c.x + x * k, c.y + y * k];
  await p.waitForTimeout(100); await p.mouse.move(...at(405, 402)); await p.mouse.down(); for (const [x, y] of [[495, 402], [495, 450], [405, 450], [410, 490], [490, 492], [450, 450]]) await p.mouse.move(...at(x, y), { steps: 6 }); await p.mouse.up(); await shot('erase-before');
  const t = Date.now(); await btn('Erase it').click(); await p.waitForFunction(() => [...document.querySelectorAll('dialog button')].some((b) => b.textContent === 'Erase it'), null, { timeout: 60000 }); const ms = Date.now() - t;
  const left = await p.evaluate(() => { const c = document.querySelector('.checker canvas'), d = c.getContext('2d').getImageData(385, 385, 130, 130).data; let red = 0, g = 0; for (let i = 0; i < d.length; i += 4) { if (d[i] > d[i + 1] + 40) red++; g += d[i + 1]; } return [red, Math.round(g / (d.length / 4))]; });
  ok('the ball is gone and grass takes its place', left[0] < 30 && left[1] > 60, `${left.join()} in ${ms} ms`); await shot('erase-after'); await btn('Use this picture').click(); await p.locator('dialog').waitFor({ state: 'detached' }); ok('the retouched picture is used', (await p.locator('.stage .art image').count()) === 1);
});
await step('blends', async () => {
  await blank(); await p.getByRole('checkbox', { name: 'Blend into a second colour' }).check(); ok('the page blends', (await page()).g.to === '#ffb21a'); await rail('Elements').click(); await btn('Add Circle').click(); await p.getByRole('checkbox', { name: 'Blend into a second colour' }).check(); await btn('Round').click();
  await rail('Text').click(); await btn('Add a headline').click(); await p.getByRole('checkbox', { name: 'Blend into a second colour' }).check(); await p.waitForTimeout(200); await shot('blend');
  const q = await page(); ok('shapes and words blend too', q.els[0].g.round === true && !!q.els[1].g && (await p.locator('.stage linearGradient').count()) === 1 && (await p.locator('.stage radialGradient').count()) === 1);
  await btn('Export').click(); await btn('PNG').click(); const png = readFileSync(await get(() => btn('Download').click())).toString('base64');
  const d = await p.evaluate(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return [[4, 4], [i.width - 5, i.height - 5]].map(([a, b]) => [...x.getImageData(a, b, 1, 1).data].slice(0, 3)); }, png); ok('the PNG has the page blend', d[0][2] > 245 && d[1][2] < 40, JSON.stringify(d));
});
await step('drawing', async () => {
  await blank(); await rail('Draw').click(); const c = await p.locator('.stage .paper').boundingBox(), wave = async (y) => { await p.mouse.move(c.x + 60, y); await p.mouse.down(); for (let i = 1; i <= 40; i++) await p.mouse.move(c.x + 60 + i * 10, y + Math.sin(i / 4) * 40); await p.mouse.up(); };
  await wave(c.y + 100); await btn('Highlighter').click(); await wave(c.y + 250); await shot('draw'); const q = await page(); ok('strokes become smooth paths, and drawing carries on', q.els.length === 2 && q.els[0].t === 'path' && q.els[0].pts.length > 5 && q.els[0].pts.length < 34 && q.els[1].op === 0.4, q.els.map((e) => e.pts.length).join());
  await p.keyboard.press('Escape'); ok('Escape puts the brush down', (await p.locator('.stage').getAttribute('data-tool')) === 'select');
});
await step('icons', async () => {
  await blank(); await rail('Elements').click(); await p.getByLabel('Search elements').fill('money'); await btn('Icons').click(); const n = await p.locator('.grid6 .cell').count(); ok('icons are found by subject', n > 8, `${n} for “money”`); await p.locator('.grid6 .cell').first().click(); await shot('icons'); await range('Line thickness', 1); const e = (await page()).els[0]; ok('an icon lands as an editable layer', e.t === 'icon' && e.sw === 1 && e.d.startsWith('M'), e.name);
});
await step('mockups', async () => {
  await p.goto(`${base}/app.html?template=gig`); await p.locator('.stage .art text').first().waitFor(); await btn('Mockup').click(); await p.locator('.mock-view image').first().waitFor({ state: 'attached' });
  for (const n of ['Framed print', 'Phone', 'Laptop', 'Street sign', 'Tote bag', 'T-shirt', 'Mug', 'Cards']) { await btn(n).click(); await p.waitForTimeout(150); await p.locator('.mock-view').screenshot({ path: `${out}/mock-${n.replace(/\W/g, '').toLowerCase()}.png` }); }
  const f = readFileSync(await get(() => btn('Download').click())); ok('a mockup downloads as a picture', f.length > 100000 && f.readUInt32BE(16) === 2400, f.length); await btn('Keep in Media').click(); await p.getByText('Saved under Media').waitFor(); await p.keyboard.press('Escape');
});
/** A two-second clip: red first, then blue, with a hum. Recorded here so the test needs no files. */
const clip = await p.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 320; c.height = 180; const x = c.getContext('2d'), a = new AudioContext(), o = a.createOscillator(), d = a.createMediaStreamDestination(); o.frequency.value = 220; o.connect(d); o.start();
  const run = (kind, ms) => new Promise((res) => { const s = new MediaStream(kind === 'audio' ? d.stream.getTracks() : [...c.captureStream(25).getTracks(), ...d.stream.getTracks()]), r = new MediaRecorder(s, { mimeType: kind + '/webm' }), parts = [], t0 = performance.now(); r.ondataavailable = (e) => parts.push(e.data); r.onstop = () => { const f = new FileReader(); f.onload = () => res(f.result.split(',')[1]); f.readAsDataURL(new Blob(parts)); }; r.start(); const t = setInterval(() => { const q = performance.now() - t0; x.fillStyle = q < ms / 2 ? '#e01010' : '#1030e0'; x.fillRect(0, 0, 320, 180); x.fillStyle = '#fff'; x.fillRect((q / ms) * 300, 80, 20, 20); if (q > ms) { clearInterval(t); r.stop(); } }, 30); });
  return [await run('video', 2200), await run('audio', 1500)];
});
const inspect = (f) => p.evaluate(async ([s, type]) => {
  const buf = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(new Blob([buf], { type })); await new Promise((r, j) => { v.onloadeddata = r; v.onerror = j; }); if (!Number.isFinite(v.duration)) { v.currentTime = 1e6; await new Promise((r) => { v.ondurationchange = () => Number.isFinite(v.duration) && r(); }); }
  const look = async (t) => { v.currentTime = t; await new Promise((r) => (v.onseeked = r)); const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; const x = c.getContext('2d'); x.drawImage(v, 0, 0); return [...x.getImageData(c.width / 2, c.height / 2, 1, 1).data].slice(0, 3); };
  const a = new AudioContext(); let loud = 0; try { const d = (await a.decodeAudioData(buf.buffer.slice(0))).getChannelData(0); for (const q of d) loud = Math.max(loud, Math.abs(q)); } catch { loud = -1; }
  return { d: v.duration, early: await look(0.5), late: await look(1.6), loud };
}, [readFileSync(f).toString('base64'), 'video/webm']);
await step('video clip and music', async () => {
  await blank(); await rail('Media').click(); await media({ name: 'clip.webm', mimeType: 'video/webm', buffer: Buffer.from(clip[0], 'base64') }); await p.locator('video.clip').waitFor(); let e = (await page()).els[0]; ok('a video lands with its length and poster', e.clip.b > 1.8 && e.clip.b < 3 && e.iw === 320, JSON.stringify(e.clip));
  await p.getByLabel('Music', { exact: true }).setInputFiles({ name: 'hum.webm', mimeType: 'audio/webm', buffer: Buffer.from(clip[1], 'base64') }); await p.locator('.track').waitFor(); ok('music is added', (await saved(), (await doc()).music.name) === 'hum'); await shot('media');
  await btn('Export').click(); ok('export suggests video when something plays', (await btn('Video').getAttribute('aria-pressed')) === 'true'); await range('Seconds on each page', 2); const v = await inspect(await get(() => btn('Download').click(), 90000));
  ok('the exported video shows the clip moving', v.early[0] > 150 && v.early[2] < 90 && v.late[2] > 150 && v.late[0] < 90 && v.d > 1.7 && v.d < 4, JSON.stringify(v)); ok('and carries sound', v.loud > 0.05, v.loud);
  await btn('Export').click(); await btn('GIF').click(); await range('Seconds on each page', 2); const g = readFileSync(await get(() => btn('Download').click(), 90000)); let frames = 0; for (let i = 0; i < g.length - 3; i++) if (g[i] === 0x21 && g[i + 1] === 0xf9 && g[i + 2] === 4) frames++; ok('the GIF moves too', frames > 15, frames);
  const proj = await (async () => { await btn('Export').click(); await btn('Project').click(); return get(() => btn('Download').click()); })(); const j = JSON.parse(readFileSync(proj, 'utf8')); ok('a project file carries the video and music', j.media.length === 2 && j.media.every((m) => m.url.startsWith('data:')));
  const other = await b.newContext(), q = await other.newPage(); await q.goto(`${base}/app.html`); await q.locator('.home input[type=file]').setInputFiles(proj); await q.locator('.stage .art image').waitFor(); await q.locator('.stage .art [data-id]').first().click(); await q.locator('video.clip').waitFor(); ok('and opens on another device with them', true); await other.close();
  await btn('Present').click(); await p.waitForFunction(() => { const v = document.querySelector('.present video'); return v && !v.paused && v.currentTime > 0.1; }); ok('the clip plays in Present', true); await p.keyboard.press('Escape'); await p.locator('.present').waitFor({ state: 'detached' });
  await p.reload(); await p.locator('.stage .art [data-id]').first().click(); await p.locator('video.clip').waitFor(); ok('video is still there after a reload', true);
});
await step('presenter notes', async () => {
  await p.goto(`${base}/app.html?template=lesson`); await p.locator('.stage .art text').first().waitFor(); await p.getByLabel('Speaker notes').fill('Hold up the stem first.'); await saved(); await btn('Present').click(); await p.mouse.move(700, 500);
  const [w] = await Promise.all([p.waitForEvent('popup'), btn('Open presenter notes').click()]); await w.locator('.notes').getByText('Hold up the stem first.').waitFor(); ok('notes open in their own window', (await w.locator('.count').textContent()) === 'Page 1 of 3'); await w.setViewportSize({ width: 1100, height: 720 }); await w.waitForTimeout(300); await w.screenshot({ path: `${out}/new-presenter.png` });
  await w.getByRole('button', { name: 'Next page' }).click(); await p.getByText('2 / 3').waitFor(); ok('the notes window turns the pages', true); ok('presenting survives opening it', (await p.locator('.present').count()) === 1); await Promise.all([w.waitForEvent('close'), btn('Stop presenting').click()]); ok('and it closes when you stop', true);
});
await step('sharing', async () => {
  await p.goto(`${base}/app.html?template=lesson`); await p.locator('.stage .art text').first().waitFor(); await p.getByLabel('Speaker notes').fill('private note'); await rail('Media').click(); await p.locator('.panel .tile').first().click(); await saved();
  await btn('Export').click(); await btn('Share as a template').click(); const go = btn('Save the template file'); ok('sharing is blocked until the licence is accepted', await go.isDisabled()); await p.getByText('Read the MIT licence').click(); ok('the licence can be read first', await p.getByText('Permission is hereby granted').isVisible()); await shot('share');
  await p.getByLabel('Template name').fill('Plant lesson'); await p.getByRole('checkbox', { name: /I release it under the MIT licence/ }).check(); const f = await get(() => go.click()), t = readFileSync(f, 'utf8'), j = JSON.parse(t);
  ok('the file records the licence and leaves notes and file names out', f.endsWith('plant-lesson.offcut') && j.licence === 'MIT' && /^\d{4}-/.test(j.agreed) && !t.includes('private note') && j.assets.length === 1 && j.assets[0].name === 'picture', t.length);
  ok('GitHub is one click away', /github\.com\/[^/]+\/[^/]+\/upload\/main\/community$/.test((await p.getByRole('link', { name: 'Open GitHub' }).getAttribute('href').catch(() => '')) ?? ''));
  const c = rename(checkShared(j), 'plant-lesson'); ok('the file passes the pull request check', c.doc.pages.length === j.doc.pages.length);
  const bad = (n, f) => { const x = structuredClone(j); f(x); let r = ''; try { checkShared(x); } catch (e) { r = e.message; } ok(`refused: ${n}`, !!r, r); };
  bad('no licence', (x) => delete x.licence); bad('script in a colour', (x) => (x.doc.pages[0].bg = '"><script>')); bad('a picture from another site', (x) => (x.assets[0].url = 'https://example.com/a.png')); bad('an unknown layer', (x) => (x.doc.pages[0].els[0].t = 'html')); bad('a drawing used as a picture', (x) => (x.assets[0].url = 'data:image/svg+xml;base64,AAAA'));
  const other = await b.newContext({ serviceWorkers: 'block' }), q = await other.newPage(); await q.route('**/community.json', (r) => r.fulfill({ json: [{ id: 'plant-lesson', name: 'Plant lesson', by: 'Anonymous', cat: 'Social', w: j.doc.w, h: j.doc.h }] })); await q.route('**/community/plant-lesson.json', (r) => r.fulfill({ json: c }));
  await q.goto(`${base}/app.html`); await q.locator('[data-shared]').scrollIntoViewIfNeeded(); await q.locator('[data-shared] svg image').waitFor({ state: 'attached' }); await q.waitForTimeout(300); await q.screenshot({ path: `${out}/new-community.png` }); await q.locator('[data-shared]').click(); await q.locator('.stage .art image').first().waitFor(); ok('someone else can open the shared template, picture included', true); await other.close(); await p.keyboard.press('Escape');
});
await step('my templates', async () => {
  const all = (q = p) => q.evaluate(() => new Promise((r) => { const o = indexedDB.open('offcut'); o.onsuccess = () => { const a = o.result.transaction('docs').objectStore('docs').getAll(); a.onsuccess = () => { o.result.close(); r(a.result); }; }; })), tpls = async (q) => (await all(q)).filter((d) => d.tpl);
  const home = async () => { await saved(); await p.getByLabel('All designs').click(); await p.getByRole('tab', { name: 'My templates' }).click(); }, card = (n) => p.locator(`[data-mine="${n}"]`);
  await blank('Video thumbnail'); await rail('Media').click(); await media([await file('host', 6)]); await p.locator('.stage .art image').first().waitFor();
  await rail('Text').click(); await btn('Add a headline').click(); await p.locator('.stage .art text').last().dblclick({ force: true }); await p.getByLabel('Edit text').fill('BTC breaks out'); await p.keyboard.press('Escape'); await btn('Add body text').click(); await saved();
  await btn('Save as template').first().click(); const dlg = p.locator('dialog'); await dlg.getByLabel('Template name').fill('BTC thumbnail'); ok('photo and text are offered as placeholders', (await dlg.locator('.slots .check').count()) === 3);
  await dlg.getByLabel(/host/).check(); await dlg.getByLabel(/BTC breaks out/).check(); await shot('template-save'); await btn('Save template').click(); await dlg.waitFor({ state: 'detached' });
  const master = (await tpls())[0]; ok('the template is kept apart from the design', master.name === 'BTC thumbnail' && master.id !== (await doc()).id && master.pages[0].els.filter((e) => e.slot).length === 2);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(600); ok('undo keeps the link to the template', (await doc()).from === master.id); await p.keyboard.press('Control+y');
  await home(); await card('BTC thumbnail').waitFor(); await p.locator('.home-tabs').scrollIntoViewIfNeeded(); await p.waitForTimeout(300); await shot('template-home');
  await btn('Use BTC thumbnail').click(); await p.locator('.slot').first().waitFor(); ok('a copy opens on the parts to swap', (await p.locator('.slot').count()) === 2); {
    const big = async () => (await page()).els.find((e) => e.t === 'text' && e.slot), d0 = (await page()).els.find((e) => e.slot && e.t === 'text'); ok('everything but the placeholders is locked', (await page()).els.every((e) => !!e.locked === !e.slot));
    await p.locator('.slot textarea').fill('BTC breaks out of its range'); const long = await big(); ok('a longer headline shrinks into the same space', long.size < d0.size && long.h <= d0.h + 1 && long.size >= d0.size / 2, `${d0.size} to ${long.size}`); await p.waitForTimeout(200); await shot('template-fit');
    await p.locator('.slot textarea').fill('word '.repeat(60).trim()); await p.getByText('Try fewer words').waitFor(); ok('far too many words stop at half size, with a warning', Math.abs((await big()).size - d0.size / 2) < d0.size * 0.011);
    await p.locator('.slot textarea').fill('ETH wakes up'); ok('a short one goes back to the designed size', (await big()).size === d0.size);
    await btn('Unlock the rest').click(); ok('the rest can be unlocked', (await page()).els.every((e) => !e.locked && !e.held)); await p.keyboard.press('Control+z');
  }
  await p.getByLabel('Photo for this placeholder').setInputFiles([]); const [pick] = await Promise.all([p.waitForEvent('filechooser'), btn('Choose a photo').click()]); await pick.setFiles(await file('guest', 8)); await p.waitForTimeout(700); await shot('template-fill');
  const copy = await doc(), was = master.pages[0].els, now = copy.pages[0].els; ok('words and photo are swapped in place', now.some((e) => e.text === 'ETH wakes up') && now[0].src !== was[0].src && now[0].x === was[0].x && now[0].w === was[0].w);
  ok('the template itself is untouched', JSON.stringify((await tpls())[0]) === JSON.stringify(master));
  await btn('Save as template').first().click(); await btn('Update the original').click(); await shot('template-update'); await btn('Update template').click(); await p.locator('dialog').waitFor({ state: 'detached' }); let t = await tpls(); ok('updating replaces the original, with no second one', t.length === 1 && t[0].id === master.id && t[0].name === 'BTC thumbnail' && t[0].pages[0].els.some((e) => e.text === 'ETH wakes up'));
  await btn('Save as template').first().click(); await p.locator('dialog').getByLabel('Template name').fill('Chart card'); await btn('Save template').click(); await p.locator('dialog').waitFor({ state: 'detached' }); ok('a new one can be saved from a copy', (await tpls()).length === 2);
  await home(); await card('Chart card').hover(); await btn('Rename template Chart card').click(); await p.locator('dialog').getByLabel('Folder').fill('Charts'); await p.locator('dialog').getByLabel('Name').fill('Weekly chart'); await btn('Save').click(); await card('Weekly chart').waitFor();
  await btn('Charts').click(); ok('folders filter templates', (await p.locator('.docs.mine li').count()) === 1); await shot('template-folders'); await btn('All folders').click(); await p.getByLabel('Search my templates').fill('btc thumb'); ok('search finds a template by name', (await p.locator('.docs.mine li').count()) === 1 && (await card('BTC thumbnail').count()) === 1); await p.getByLabel('Search my templates').fill('');
  const words = async () => (await tpls()).find((d) => d.name === 'BTC thumbnail').pages[0].els.find((e) => e.slot && e.t === 'text').text, back = async () => { await card('BTC thumbnail').hover(); await btn('Bring back the previous version of BTC thumbnail').click(); };
  ok('templates themselves are saved unlocked', (await tpls()).every((d) => d.hold && d.pages[0].els.every((e) => !e.locked && !e.held))); await back(); await p.getByText('The previous version is back').waitFor(); ok('an update can be taken back', (await words()) === 'BTC breaks out'); await p.waitForFunction(() => document.querySelector('[data-mine="BTC thumbnail"]')?.textContent.includes('BTC breaks out')); await back(); await p.waitForFunction(() => document.querySelector('[data-mine="BTC thumbnail"]')?.textContent.includes('ETH wakes up')); ok('and put forward again', (await words()) === 'ETH wakes up');
  const one = await get(() => card('Weekly chart').hover().then(() => btn('Download template Weekly chart').click())), backup = await get(() => btn('Back up all').click()); ok('one template downloads by name', one.endsWith('Weekly chart.offcut'));
  await card('Weekly chart').hover(); await btn('Move template Weekly chart to the bin').click(); await card('Weekly chart').waitFor({ state: 'detached' }); await p.getByRole('button', { name: /^Bin/ }).click(); await p.locator('.docs li', { hasText: 'Weekly chart' }).hover(); await p.locator('.docs li', { hasText: 'Weekly chart' }).getByText('Put back').click(); await btn('Back').click(); await card('Weekly chart').waitFor(); ok('a template comes back from the bin', true);
  await p.getByRole('tab', { name: 'Your designs' }).click(); ok('templates stay out of the list of designs', !(await p.locator('.docs li', { hasText: 'Weekly chart' }).count())); await p.getByRole('tab', { name: 'My templates' }).click();
  await p.getByLabel('Template file').setInputFiles(backup); await p.getByText('You already have everything in that file.').waitFor(); ok('adding the same backup makes no doubles', (await tpls()).length === 2);
  await p.getByLabel('Template file').setInputFiles({ name: 'notes.offcut', mimeType: 'application/json', buffer: Buffer.from('{"offcut":1,"templates":[{"w":1}]}') }); await p.getByText('isn’t an Offcut file').waitFor(); ok('a broken file adds nothing', (await tpls()).length === 2);
  const pc = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), q = await pc.newPage(); q.on('pageerror', (e) => errors.push('other ' + e.message)); await q.goto(`${base}/app.html`); await q.getByRole('tab', { name: 'My templates' }).click(); await q.getByLabel('Template file').setInputFiles(backup); await q.locator('[data-mine="BTC thumbnail"]').waitFor(); ok('a backup restores on another device', (await tpls(q)).length === 2);
  await q.locator('.home-tabs').scrollIntoViewIfNeeded(); await q.waitForTimeout(300); const edge = await q.locator('.docs.mine .doc-box').evaluateAll((l) => Math.max(...l.map((x) => x.getBoundingClientRect().right))); ok('template cards fit a phone', edge <= 376, edge); await q.screenshot({ path: `${out}/new-phone-templates.png` }); await q.getByRole('button', { name: 'Use BTC thumbnail' }).tap(); await q.locator('.slot textarea').waitFor(); await q.locator('.stage .art image').first().waitFor({ state: 'attached' }); await q.waitForTimeout(300); await q.screenshot({ path: `${out}/new-phone-fill.png` }); ok('its photo came along, and nothing spills on a phone', (await q.evaluate(() => document.documentElement.scrollWidth)) <= 390); await pc.close();
});
await step('phone', async () => {
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), q = await m.newPage(); q.on('pageerror', (e) => errors.push('phone ' + e.message)); await q.goto(`${base}/app.html?template=loaf`); await q.locator('.stage .art text').first().waitFor();
  await q.locator('.rail').getByRole('button', { name: 'Draw', exact: true }).tap(); await q.waitForTimeout(400); await q.screenshot({ path: `${out}/new-phone-draw.png` }); const wide = await q.evaluate(() => document.documentElement.scrollWidth); ok('nothing spills sideways on a phone', wide <= 390, wide); await q.getByRole('button', { name: 'Close panel' }).tap();
  ok('closing the panel keeps the brush on a phone', (await q.locator('.stage').getAttribute('data-tool')) === 'draw'); await q.getByRole('button', { name: 'Mockup' }).tap(); await q.locator('.mock-view image').first().waitFor({ state: 'attached' }); await q.waitForTimeout(400); await q.screenshot({ path: `${out}/new-phone-mockup.png` }); await m.close();
});
ok('no page errors', !errors.length, [...new Set(errors)].slice(0, 5).join(' | '));
await b.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
