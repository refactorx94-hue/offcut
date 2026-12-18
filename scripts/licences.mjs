// Collects the notice of everything that ships inside the app: node scripts/licences.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const deps = [...Object.keys(JSON.parse(readFileSync('package.json', 'utf8')).dependencies), 'lucide-static', 'scheduler'], same = new Map();
for (const d of deps) {
  const dir = `node_modules/${d}`, f = readdirSync(dir).find((x) => /^licen[sc]e/i.test(x)); if (!f) throw new Error(`${d} has no licence file`);
  const t = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r/g, '').trim(); same.set(t, [...(same.get(t) ?? []), `${d} (${JSON.parse(readFileSync(`${dir}/package.json`, 'utf8')).license})`]);
}
writeFileSync('public/licences.txt', `Offcut is released under the MIT licence. It includes the fonts, icons and code below, each under its own licence.\n\n${[...same].map(([t, who]) => `${'='.repeat(70)}\n${who.join('\n')}\n${'='.repeat(70)}\n\n${t}\n`).join('\n')}`);
console.log(deps.length, 'notices');
