import { mkDoc, mkGfx as G, mkPage, mkShape as S, mkText as T, type Doc } from './model';
import { MORE } from './templates-more';

const DELA = { font: 'Dela Gothic One' };
export interface Template { id: string; name: string; kind: string; cat: string; tags?: string; make: () => Doc }

/** Every template is original Offcut artwork. Event names and places are invented. */
const FIRST: Template[] = [
  {
    id: 'swim', cat: 'Events', name: 'Harbour swim', kind: 'Poster', make: () => mkDoc('Harbour swim', 1350, 1800, 457.2, [mkPage('#2546c7', [
      G('sun', 720, 330, 780, 780, ['#ffb21a', '#f2542d'], { name: 'Sun', anim: 'pop' }),
      G('cloud', 90, 560, 380, 300, ['#f7efe0'], { name: 'Cloud', anim: 'fade' }),
      G('waves', 0, 960, 1350, 840, ['#7cc4d4'], { name: 'Far waves', anim: 'rise' }),
      G('swimmer', 420, 860, 560, 420, ['#ffd9c2', '#f27ba5'], { name: 'Swimmer', rot: -6, anim: 'drop' }),
      G('swell', 0, 1120, 1350, 680, ['#14257a'], { name: 'Near swell', anim: 'rise' }),
      T('Harbour\nswim', 90, 90, 1170, 200, { ...DELA, fill: '#f7efe0', lh: 0.98, ls: -0.02, name: 'Headline', anim: 'rise' }),
      T('Saturday 14 June, 7 am', 90, 1480, 900, 66, { bold: true, fill: '#f7efe0', name: 'Date', anim: 'fade' }),
      T('Meet at the old ferry steps. Bring a towel and a flask.', 90, 1580, 820, 44, { fill: '#f7efe0', lh: 1.3, name: 'Details', anim: 'fade' }),
    ])]),
  },
  {
    id: 'loaf', cat: 'Social', name: 'Saturday loaf', kind: 'Square post', make: () => mkDoc('Saturday loaf', 1080, 1080, 0, [mkPage('#f2542d', [
      S('ellipse', 130, 330, 820, 820, '#ffd21f', { name: 'Plate' }),
      G('loaf', 170, 400, 740, 620, ['#9c4f17', '#f4d7a1'], { rot: -8, name: 'Loaf', anim: 'drop' }),
      T('Out of the oven at eight', 70, 70, 940, 128, { ...DELA, fill: '#fff3dc', lh: 1, ls: -0.02, align: 'c', name: 'Headline', anim: 'rise' }),
    ])]),
  },
];
export const TEMPLATES: Template[] = [MORE[0], FIRST[0], ...MORE.slice(1, 9), FIRST[1], ...MORE.slice(9)];
export const CATS = ['All', 'Social', 'Work', 'Marketing', 'Events', 'School', 'Personal', 'Logos'];
export const findTemplates = (cat: string, q: string) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return TEMPLATES.filter((t) => (cat === 'All' || t.cat === cat) && words.every((w) => `${t.name} ${t.kind} ${t.cat} ${t.tags ?? ''}`.toLowerCase().includes(w)));
};
const made = new Map<string, Doc>();
/** One shared copy of each template, for showing pictures of it. */
export const sample = (t: Template) => { if (!made.has(t.id)) made.set(t.id, t.make()); return made.get(t.id)!; };
