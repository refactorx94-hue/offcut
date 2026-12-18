// Checks every shared template: node scripts/community.mjs
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { MAX_BYTES, checkShared } from '../src/core/community.ts';
let bad = 0, n = 0;
for (const f of readdirSync('community')) {
  if (f === 'README.md') continue;
  try {
    if (!/^[a-z0-9-]{1,50}\.offcut$/.test(f)) throw new Error('file names use small letters, numbers and dashes, and end in .offcut');
    if (statSync(`community/${f}`).size > MAX_BYTES) throw new Error(`larger than ${MAX_BYTES / 1e6} MB`);
    checkShared(JSON.parse(readFileSync(`community/${f}`, 'utf8'))); n++;
  } catch (e) { bad++; console.log(`FAIL community/${f}: ${e.message}`); }
}
console.log(`${n} shared templates are fine${bad ? `, ${bad} are not` : ''}`); process.exit(bad ? 1 : 0);
