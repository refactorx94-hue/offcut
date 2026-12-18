import type { Brand, Doc } from './model';
import { uid } from './model';

/** Everything lives in this browser's IndexedDB. Nothing is uploaded. */
export interface Asset { id: string; name: string; url: string; w: number; h: number; added: number; /** Set when this picture is the poster of a video. */ clip?: { id: string; dur: number } }
export interface Version { id: string; doc: string; at: number; label: string; data: Doc }
export interface FontFile { family: string; url: string }
interface Stores { docs: Doc; assets: Asset; versions: Version; fonts: FontFile; brands: Brand }
type Name = keyof Stores;

let opening: Promise<IDBDatabase> | null = null;
const open = () => (opening ??= new Promise((res, rej) => {
  const r = indexedDB.open('offcut', 1);
  r.onupgradeneeded = () => {
    const d = r.result;
    for (const s of ['docs', 'assets', 'brands']) d.createObjectStore(s, { keyPath: 'id' });
    d.createObjectStore('fonts', { keyPath: 'family' });
    d.createObjectStore('versions', { keyPath: 'id' }).createIndex('doc', 'doc');
  };
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
}));
async function run<T>(s: Name, mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await open()).transaction(s, mode), req = f(tx.objectStore(s));
  return new Promise((res, rej) => { tx.oncomplete = () => res(req.result); tx.onerror = tx.onabort = () => rej(tx.error ?? req.error); });
}
export const put = <N extends Name>(s: N, v: Stores[N]) => run(s, 'readwrite', (o) => o.put(v));
export const get = <N extends Name>(s: N, k: string) => run<Stores[N] | undefined>(s, 'readonly', (o) => o.get(k));
export const all = <N extends Name>(s: N) => run<Stores[N][]>(s, 'readonly', (o) => o.getAll());
export const del = (s: Name, k: string) => run(s, 'readwrite', (o) => o.delete(k));
export const versionsOf = async (doc: string) => (await run<Version[]>('versions', 'readonly', (o) => o.index('doc').getAll(doc))).sort((a, b) => b.at - a.at);

/** Keeps every named version, and the 40 most recent automatic ones. */
export async function snapshot(doc: Doc, label = '') {
  await put('versions', { id: uid(), doc: doc.id, at: Date.now(), label, data: structuredClone(doc) });
  for (const v of (await versionsOf(doc.id)).filter((x) => !x.label).slice(40)) await del('versions', v.id);
}
export async function destroyDoc(id: string) {
  for (const v of await versionsOf(id)) await del('versions', v.id);
  await del('docs', id);
}
