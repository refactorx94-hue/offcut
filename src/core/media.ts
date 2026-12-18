import { uid } from './model';

/** Video and music files, kept as files (not text) in their own store on this device. */
export interface Media { id: string; name: string; kind: 'video' | 'audio'; blob: Blob; dur: number }

let opening: Promise<IDBDatabase> | null = null;
const open = () => (opening ??= new Promise((res, rej) => {
  const r = indexedDB.open('offcut-media', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files', { keyPath: 'id' });
  r.onsuccess = () => res(r.result);
  r.onerror = () => { opening = null; rej(r.error); };
}));
async function run<T>(mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await open()).transaction('files', mode), q = f(tx.objectStore('files'));
  return new Promise((res, rej) => { tx.oncomplete = () => res(q.result); tx.onerror = tx.onabort = () => rej(tx.error ?? q.error); });
}
export const putMedia = (m: Media) => run('readwrite', (o) => o.put(m));
export const getMedia = (id: string) => run<Media | undefined>('readonly', (o) => o.get(id));

const urls = new Map<string, string>();
export const mediaUrl = (id: string) => urls.get(id);
/** Makes files ready to play. A missing file is skipped, so the design still opens with its poster. */
export async function loadMedia(ids: Iterable<string>) {
  await Promise.all([...new Set(ids)].filter((i) => !urls.has(i)).map(async (i) => { const m = await getMedia(i).catch(() => undefined); if (m) urls.set(i, URL.createObjectURL(m.blob)); }));
}
const event = (el: HTMLElement, name: string, ms = 12_000) => new Promise<void>((res, rej) => {
  const t = setTimeout(() => rej(new Error('That file took too long to open.')), ms);
  el.addEventListener(name, () => { clearTimeout(t); res(); }, { once: true });
  el.addEventListener('error', () => { clearTimeout(t); rej(new Error('This browser can’t play that file.')); }, { once: true });
});
export async function seek(v: HTMLVideoElement, t: number) {
  if (Math.abs(v.currentTime - t) < 0.001 && v.readyState >= 2) return;
  const done = event(v, 'seeked');
  v.currentTime = t;
  await done;
}
export async function openPlayer<T extends HTMLMediaElement>(tag: 'video' | 'audio', url: string): Promise<T> {
  const v = document.createElement(tag) as unknown as T;
  v.preload = 'auto';
  if (tag === 'video') (v as unknown as HTMLVideoElement).playsInline = true;
  const ready = event(v, 'loadeddata');
  v.src = url; v.load();
  await ready;
  return v;
}
/** Stores a file and, for video, draws its poster from an early frame. */
export async function readMedia(f: File): Promise<{ media: Media; poster?: string }> {
  const kind = f.type.startsWith('video/') ? 'video' as const : 'audio' as const, url = URL.createObjectURL(f);
  try {
    const v = await openPlayer<HTMLVideoElement>(kind, url);
    // Recordings made in a browser don't say how long they are until you jump to the end.
    if (!Number.isFinite(v.duration)) {
      const known = new Promise<void>((res) => { const t = setTimeout(res, 4000); v.addEventListener('durationchange', () => { if (Number.isFinite(v.duration)) { clearTimeout(t); res(); } }); });
      v.currentTime = 1e7;
      await known;
    }
    const dur = Number.isFinite(v.duration) ? v.duration : 10, media: Media = { id: uid(), name: f.name, kind, blob: f, dur };
    let poster: string | undefined;
    if (kind === 'video') {
      if (!v.videoWidth) throw new Error('It has no picture in it.');
      await seek(v, Math.min(0.3, dur / 4));
      const k = Math.min(1, 1920 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
      c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
      poster = c.toDataURL('image/jpeg', 0.88);
    }
    await putMedia(media);
    urls.set(media.id, url);
    return { media, poster };
  } catch (e) { URL.revokeObjectURL(url); throw e; }
}
