import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { checkShared, rename, type Entry } from './src/core/community.ts';

// On GitHub this names the repository being built, so a fork links to itself.
process.env.VITE_REPO = process.env.GITHUB_REPOSITORY ?? JSON.parse(readFileSync('package.json', 'utf8')).repository?.replace('github:', '') ?? '';

/** Publishes the shared templates: one list, and one file each that is fetched when it is looked at. */
function community(): Plugin {
  const all = () => {
    const list: Entry[] = [], files = new Map<string, string>();
    for (const f of existsSync('community') ? readdirSync('community').filter((f) => f.endsWith('.offcut')).sort() : []) {
      const id = f.slice(0, -7), s = rename(checkShared(JSON.parse(readFileSync(`community/${f}`, 'utf8'))), id);
      list.push({ id, name: s.doc.name, by: s.by, cat: s.cat, w: s.doc.w, h: s.doc.h }); files.set(`community/${id}.json`, JSON.stringify(s));
    }
    return files.set('community.json', JSON.stringify(list));
  };
  return {
    name: 'offcut-community',
    generateBundle() { for (const [fileName, source] of all()) this.emitFile({ type: 'asset', fileName, source }); },
    configureServer(s) { s.middlewares.use((q, r, next) => { const t = all().get((q.url ?? '').split('?')[0].slice(1)); if (t) { r.setHeader('content-type', 'application/json'); r.end(t); } else next(); }); },
  };
}

/** Emits sw.js with every built file listed, so the whole app is available offline after one visit. */
function offline(): Plugin {
  return {
    name: 'offcut-offline', apply: 'build', enforce: 'post',
    generateBundle(_o, bundle) {
      const files = [...new Set([...Object.keys(bundle), 'index.html', 'app.html', ...readdirSync('public')])].filter((f) => !f.endsWith('.map') && !f.startsWith('community/'));
      const rev = createHash('sha1').update(files.join('|') + Date.now()).digest('hex').slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE = 'offcut-${rev}';
const FILES = ${JSON.stringify(['./', ...files.map((f) => './' + f)])};
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('offcut-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(e.request)));
});
` });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), community(), offline()],
  build: { assetsInlineLimit: 0, rollupOptions: { input: { site: 'index.html', app: 'app.html' } } },
});
