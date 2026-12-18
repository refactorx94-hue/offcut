import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-700.css';
import { elName, type Doc, type Page } from '../core/model';
import { loadFonts } from '../core/fonts';
import { docFonts, pageSvg } from '../core/render';
import { resizePage } from '../core/resize';
import { TEMPLATES } from '../core/templates';

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector(s) as unknown as T;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const none = () => undefined;

// ── One loop runs the page
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lenis = reduced ? null : new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 });
const frames: (() => void)[] = [];
const loop = (t: number) => { lenis?.raf(t); frames.forEach((f) => f()); requestAnimationFrame(loop); };
requestAnimationFrame(loop);
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const to = $(a.getAttribute('href')!); if (!to || !lenis) return;
  e.preventDefault(); lenis.scrollTo(to as HTMLElement, { duration: 1.4 }); history.replaceState(null, '', a.hash);
}));

// ── Reveals
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('[data-reveal]').forEach((el) => io.observe(el));

// ── The wordmark spans its container exactly
const mark = $('.wordmark'), fit = () => {
  const p = mark.parentElement!, c = getComputedStyle(p);
  mark.style.fontSize = '100px';
  mark.style.fontSize = `${(100 * (p.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight))) / mark.offsetWidth}px`;
};
fit(); void document.fonts.ready.then(fit); new ResizeObserver(fit).observe(mark.parentElement!);

/**
 * The stage. Progress windows:
 * 0.00–0.08  hold: headline and finished poster
 * 0.08–0.24  headline leaves, the poster tips over onto the mat
 * 0.16–0.36  its layers lift apart and are labelled; hold to 0.50
 * 0.50–0.64  layers drop back and the poster stands up
 * 0.64–0.84  three more sizes slide out from under it; hold to the end
 */
async function stage() {
  const doc = TEMPLATES.find((t) => t.id === 'swim')!.make(), page = doc.pages[0];
  await loadFonts(docFonts([page]));
  const section = $('.stage'), poster = $('.poster'), cuts = $('.cuts'), labels = $('.labels'), intro = $('.intro'), a = $('.say-a'), b = $('.say-b');
  const layer = (p: Page, name: string, clear: boolean) => {
    const el = document.createElement('div'); el.className = 'layer';
    el.innerHTML = pageSvg(doc, p, none, { transparent: clear }) + '<i class="tag"></i>';
    poster.append(el);
    const l = document.createElement('span'); l.textContent = name; labels.append(l);
    return { el, tag: el.lastElementChild as HTMLElement, l };
  };
  const layers = [layer({ ...page, els: [] }, 'Background', false), ...page.els.map((e) => layer({ ...page, els: [e] }, elName(e), true))];
  const sheets = [{ w: 1080, h: 1920 }, { w: 1080, h: 1080 }, { w: 1500, h: 500 }].map((s) => {
    const el = document.createElement('div'); el.className = 'sheet'; el.style.aspectRatio = `${s.w} / ${s.h}`;
    el.innerHTML = pageSvg(s, resizePage(page, doc.w, doc.h, s.w, s.h), none); cuts.append(el);
    return { ...s, el };
  });
  let last = -1, vw = 0, vh = 0;
  addEventListener('resize', () => (last = -1));
  frames.push(() => {
    const r = section.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, r.height - innerHeight));
    if (r.bottom < 0 || Math.abs(p - last) < 0.00005) return;
    last = p; vw = innerWidth; vh = poster.parentElement!.clientHeight;
    const wide = vw > 820, W = Math.min(1240, vw * 0.9);
    const H = wide ? Math.min(vh * 0.74, vw * 0.5) : Math.min(vh * 0.44, vw * 1.05);
    const tip = smooth(range(p, 0.08, 0.24)) * (1 - smooth(range(p, 0.5, 0.64))), apart = smooth(range(p, 0.16, 0.36)) * (1 - smooth(range(p, 0.5, 0.6)));
    const leave = smooth(range(p, 0.06, 0.2)), cut = smooth(range(p, 0.64, 0.84));
    // Poster: resting place → centre of the mat → its spot among the other sizes
    const rest = wide ? { x: Math.min(vw * 0.25, 380), y: vh * 0.02, s: 1 } : { x: 0, y: vh * 0.23, s: 1 };
    const flat = { x: 0, y: wide ? -vh * 0.02 : 0, s: 1 }, end = wide ? { x: -W * 0.35, y: -vh * 0.03, s: (vh * 0.58) / H } : { x: -vw * 0.23, y: -vh * 0.15, s: (vh * 0.29) / H };
    const mid = { x: wide ? vw * 0.03 : -vw * 0.14, y: vh * (wide ? 0.27 : 0.2), s: wide ? 0.6 : 0.58 };
    const at = (k: 'x' | 'y' | 's') => lerp(p < 0.4 ? lerp(rest[k], mid[k], leave) : lerp(flat[k], mid[k], tip), end[k], cut);
    poster.style.height = `${H}px`;
    poster.style.transform = `translate(-50%, -50%) translate3d(${at('x')}px, ${at('y')}px, 0) scale(${at('s')}) rotateX(${tip * 58}deg) rotateZ(${lerp(p < 0.4 ? 3 : 0, -32, tip)}deg)`;
    const gap = (vh * (wide ? 0.062 : 0.054)) / Math.sin((58 * Math.PI) / 180) / mid.s;
    poster.style.setProperty('--edge', String(apart));
    layers.forEach((l, i) => (l.el.style.transform = `translateZ(${i * gap * apart + i * 0.02}px)`));
    const show = range(apart, 0.6, 0.95);
    labels.style.opacity = String(show);
    if (show > 0) {
      const base = labels.getBoundingClientRect(), spots = layers.map((l) => l.tag.getBoundingClientRect());
      layers.forEach((l, i) => (l.l.style.transform = `translate(${spots[i].left - base.left}px, ${spots[i].top - base.top}px) translateY(-50%)`));
    }
    intro.style.opacity = String(1 - range(p, 0.07, 0.15)); intro.style.transform = `translate3d(0, ${-leave * 9}vh, 0)`; intro.style.visibility = p > 0.16 ? 'hidden' : 'visible';
    a.style.opacity = String(range(p, 0.28, 0.34) * (1 - range(p, 0.48, 0.53))); b.style.opacity = String(range(p, 0.68, 0.76));
    const spots = wide ? [{ x: -W * 0.03, y: -vh * 0.03, h: vh * 0.6 }, { x: W * 0.3, y: -vh * 0.165, h: vh * 0.33 }, { x: W * 0.3, y: vh * 0.155, h: Math.min(vh * 0.2, (W * 0.36) / 3) }]
      : [{ x: vw * 0.24, y: -vh * 0.12, h: vh * 0.35 }, { x: -vw * 0.23, y: vh * 0.11, h: vh * 0.19 }, { x: vw * 0.24, y: vh * 0.135, h: (vw * 0.42) / 3 }];
    sheets.forEach((s, i) => {
      const t = smooth(range(p, 0.64 + i * 0.03, 0.78 + i * 0.03)), q = spots[i];
      s.el.style.height = `${q.h}px`; s.el.style.visibility = t ? 'visible' : 'hidden';
      s.el.style.transform = `translate(-50%, -50%) translate3d(${lerp(0, q.x, t)}px, ${lerp(0, q.y, t)}px, 0) rotate(${(1 - t) * (i - 1) * 8}deg) scale(${lerp(0.6, 1, t)})`;
    });
  });
}
const WALL = ['drop', 'podcast', 'wedding', 'menu', 'gig', 'trip', 'birthday', 'opening', 'slow-quote', 'sale', 'grad', 'price-list', 'logo-paw', 'flash', 'film', 'new-post', 'cleanup', 'webinar', 'thanks', 'planner', 'winter'].filter((id) => TEMPLATES.some((t) => t.id === id));
async function wall() {
  const el = $('.wall'), docs: [string, string, Doc][] = WALL.map((id) => TEMPLATES.find((t) => t.id === id)!).map((t) => [t.id, t.name.toLowerCase().includes(t.kind.toLowerCase()) ? t.name : `${t.name}, ${t.kind.replace(/^(?!A4)./, (c) => c.toLowerCase())}`, t.make()]);
  await loadFonts(docs.flatMap(([, , d]) => [...docFonts([d.pages[0]])]));
  for (const [id, name, d] of docs) {
    const a = document.createElement('a'); a.href = `./app.html?template=${id}`; a.innerHTML = pageSvg(d, d.pages[0], none, { attrs: 'aria-hidden="true"' });
    const s = document.createElement('span'); s.textContent = name; a.append(s); el.append(a);
  }
}
void stage().then(() => document.documentElement.classList.add('ready'));
void wall();
if (import.meta.env.PROD) void navigator.serviceWorker?.register('./sw.js').catch(() => {});
