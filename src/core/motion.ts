import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import type { Doc, El, ImgEl, Page } from './model';
import { toCanvas } from './export';
import { cssLook, imgRect, shapePath, type Ctx } from './render';
import { loadMedia, mediaUrl, openPlayer, seek } from './media';

interface Layer { e: El; i: number; c: HTMLCanvasElement; v?: HTMLVideoElement }
interface Cut { back: HTMLCanvasElement; layers: Layer[]; moving: number; secs: number }
const out = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
const back = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const clipOf = (e: El) => (e.t === 'img' && e.clip ? e.clip : undefined);
const clipLength = (e: El) => { const c = clipOf(e); return c ? Math.max(0.2, c.b - c.a) : 0; };
/** A page stays up for the chosen time, or until its longest video clip has played. */
export const pageSecs = (p: Page, secs: number) => Math.max(secs, ...p.els.map((e) => (e.hidden ? 0 : clipLength(e))));
export const hasSound = (d: Doc) => !!d.music || d.pages.some((p) => p.els.some((e) => !e.hidden && clipOf(e) && !clipOf(e)!.mute));

/** Draws every layer once, so each frame is only a handful of quick picture copies. */
async function prepare(doc: Doc, p: Page, asset: Ctx['asset'], scale: number, secs: number): Promise<Cut> {
  const groups: { els: El[]; i: number }[] = [], calm = (e: El) => !e.anim || e.anim === 'none', still = (e: El) => calm(e) && !clipOf(e);
  // Neighbouring layers that don't move are drawn as one picture.
  p.els.filter((e) => !e.hidden).forEach((e, i) => { const last = groups.at(-1); if (last && still(e) && still(last.els[0])) last.els.push(e); else groups.push({ els: [e], i }); });
  const layers: Layer[] = [];
  for (const g of groups) {
    const e = g.els[0], clip = clipOf(e), l: Layer = { e, i: g.i, c: await toCanvas(doc, { ...p, els: g.els }, asset, scale, { transparent: true }) };
    if (clip) {
      await loadMedia([clip.id]);
      const url = mediaUrl(clip.id);
      // A missing or unreadable file falls back to its poster.
      l.v = url ? await openPlayer<HTMLVideoElement>('video', url).then(async (v) => { await seek(v, clip.a); return v; }).catch(() => undefined) : undefined;
    }
    layers.push(l);
  }
  const last = layers.filter((l) => !calm(l.e)).at(-1);
  return { back: await toCanvas(doc, { ...p, els: [] }, asset, scale), layers, moving: last ? last.i * 0.11 + 0.85 : 0, secs: pageSecs(p, secs) };
}
function film(x: CanvasRenderingContext2D, e: ImgEl, v: HTMLVideoElement, k: number) {
  const q = imgRect(e);
  x.scale(k, k); x.translate(e.x + e.w / 2, e.y + e.h / 2); x.rotate((e.rot * Math.PI) / 180); x.translate(-e.w / 2, -e.h / 2);
  x.clip(new Path2D(shapePath(e.mask ?? 'rect', e.w, e.h, e.r)));
  if (e.flip) { x.translate(e.w, 0); x.scale(-1, 1); }
  x.globalAlpha *= e.op; x.filter = cssLook(e.f, k);
  x.drawImage(v, q.x, q.y, q.w, q.h);
}
function draw(x: CanvasRenderingContext2D, page: Cut, t: number, k: number) {
  const { width: W, height: H } = x.canvas;
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = 'none'; x.drawImage(page.back, 0, 0, W, H);
  page.layers.forEach(({ e, c, i, v }) => {
    const q = Math.min(1, Math.max(0, (t - i * 0.11) / 0.8)), p = out(q), cx = (e.x + e.w / 2) * k, cy = (e.y + e.h / 2) * k, h = e.h * k;
    x.save(); x.globalAlpha = e.anim && e.anim !== 'none' && e.anim !== 'wipe' ? p : 1;
    if (e.anim === 'rise') x.translate(0, (1 - p) * h * 0.3);
    if (e.anim === 'drop') { x.translate(cx, cy - (1 - p) * h * 0.4); x.rotate(((p - 1) * 5 * Math.PI) / 180); x.translate(-cx, -cy); }
    if (e.anim === 'pop') { const s = 0.6 + 0.4 * back(q); x.translate(cx, cy); x.scale(s, s); x.translate(-cx, -cy); }
    if (e.anim === 'wipe') { x.beginPath(); x.rect(e.x * k, 0, e.w * k * p, H); x.clip(); }
    // The still copy is drawn first only when it carries the paper shadow.
    if (!v || e.shadow) x.drawImage(c, 0, 0);
    if (v && e.t === 'img') film(x, e, v, k);
    x.restore();
  });
}
const even = (v: number) => Math.max(2, Math.round(v / 2) * 2);
function surface(doc: Doc, max: number) {
  const k = Math.min(1, max / Math.max(doc.w, doc.h)), c = document.createElement('canvas');
  c.width = even(doc.w * k); c.height = even(doc.h * k);
  return { c, k, x: c.getContext('2d', { willReadFrequently: true })! };
}
const SILENT = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], LOUD = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,opus', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const videoType = (sound = false) => (sound ? LOUD : SILENT).find((t) => 'MediaRecorder' in window && MediaRecorder.isTypeSupported(t));

/** Records in real time, so a six-second design takes about six seconds. */
export async function videoFile(doc: Doc, asset: Ctx['asset'], secs: number, tell: (p: number) => void): Promise<{ blob: Blob; ext: string }> {
  const sound = hasSound(doc), type = videoType(sound);
  if (!type) throw new Error('This browser can’t record video. Try GIF instead.');
  const { c, k, x } = surface(doc, 1920), first = await prepare(doc, doc.pages[0], asset, k, secs), total = doc.pages.reduce((t, p) => t + pageSecs(p, secs), 0);
  draw(x, first, 0, k);
  const stream = c.captureStream(30), audio = sound ? new AudioContext() : null, mix = audio?.createMediaStreamDestination(), tracks = [...stream.getTracks(), ...(mix?.stream.getTracks() ?? [])];
  const join = (el: HTMLMediaElement, vol: number) => { if (!audio || !mix) return; const g = audio.createGain(); g.gain.value = vol; audio.createMediaElementSource(el).connect(g).connect(mix); };
  let music: HTMLAudioElement | undefined;
  try {
    if (doc.music) {
      await loadMedia([doc.music.id]);
      const url = mediaUrl(doc.music.id);
      music = url ? await openPlayer<HTMLAudioElement>('audio', url).catch(() => undefined) : undefined;
      if (!music) throw new Error('The music file isn’t on this device any more. Add it again, or remove it.');
      music.loop = true; music.currentTime = Math.min(doc.music.from, Math.max(0, (music.duration || 1e9) - 1)); join(music, doc.music.vol);
    }
    await audio?.resume();
    const rec = new MediaRecorder(new MediaStream(tracks), { mimeType: type, videoBitsPerSecond: 8e6 }), chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const stopped = new Promise<void>((res, rej) => { rec.onstop = () => res(); rec.onerror = () => rej(new Error('Recording stopped early. Try again with this tab in front.')); });
    rec.start(250);
    let before = 0;
    for (let i = 0; i < doc.pages.length; i++) {
      // Recording pauses while the next page is prepared, so it never shows as a freeze.
      if (i) { rec.pause(); music?.pause(); }
      const cut = i ? await prepare(doc, doc.pages[i], asset, k, secs) : first, clips = cut.layers.flatMap((l) => (l.v ? [{ v: l.v, c: clipOf(l.e)! }] : []));
      for (const { v, c } of clips) { if (c.mute || !audio) v.muted = true; else join(v, 1); }
      draw(x, cut, 0, k); if (i) rec.resume();
      await Promise.all([music?.play(), ...clips.map(({ v }) => v.play())]);
      const t0 = performance.now();
      await new Promise<void>((res) => { const tick = () => {
        const t = (performance.now() - t0) / 1000;
        for (const { v, c } of clips) if (v.currentTime >= c.b || v.ended) { v.currentTime = c.a; void v.play().catch(() => {}); }
        draw(x, cut, t, k); tell((before + Math.min(t, cut.secs)) / total); if (t >= cut.secs) res(); else setTimeout(tick, 1000 / 32);
      }; tick(); });
      clips.forEach(({ v }) => v.pause()); before += cut.secs;
    }
    rec.stop(); await stopped;
    return { blob: new Blob(chunks, { type: type.split(';')[0] }), ext: type.includes('mp4') ? 'mp4' : 'webm' };
  } finally { music?.pause(); tracks.forEach((t) => t.stop()); void audio?.close(); }
}
export async function gifFile(doc: Doc, asset: Ctx['asset'], secs: number, tell: (p: number) => void): Promise<Blob> {
  const { c, k, x } = surface(doc, 640), gif = GIFEncoder(), fps = 12;
  for (const [pi, pg] of doc.pages.entries()) {
    const p = await prepare(doc, pg, asset, k, secs), clips = p.layers.flatMap((l) => (l.v ? [{ v: l.v, c: clipOf(l.e)! }] : []));
    // Long clips stop at 15 seconds: a GIF has no real compression and grows fast.
    const frames = Math.round(Math.min(Math.max(secs, 15), p.secs) * fps);
    // Once everything has landed the picture is still, so one long frame covers the rest.
    const moving = clips.length ? frames : Math.min(frames, Math.ceil(p.moving * fps));
    for (let f = 0; f <= moving; f++) {
      for (const { v, c } of clips) await seek(v, c.a + ((f / fps) % Math.max(0.1, c.b - c.a - 0.05))).catch(() => {});
      draw(x, p, f === moving ? 1e3 : f / fps, k);
      const { data } = x.getImageData(0, 0, c.width, c.height), palette = quantize(data, 256);
      gif.writeFrame(applyPalette(data, palette), c.width, c.height, { palette, delay: f === moving ? Math.max(1, frames - moving) * (1000 / fps) : 1000 / fps });
      tell((pi + f / (moving + 1)) / doc.pages.length);
      if (f % 3 === 0) await new Promise((r) => setTimeout(r));
    }
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}
