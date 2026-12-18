import { mkChart as C, mkDoc, mkGfx as G, mkPage as P, mkQr as Q, mkShape as S, mkTable as B, mkText as T, type Page, type TextEl } from './model';
import type { Template } from './templates';

type Size = [string, number, number, number];
const SQ: Size = ['Square post', 1080, 1080, 0], PO: Size = ['Portrait post', 1080, 1350, 0], ST: Size = ['Story', 1080, 1920, 0], TH: Size = ['Thumbnail', 1280, 720, 0], BA: Size = ['Wide banner', 1500, 500, 0];
const SL: Size = ['Presentation', 1920, 1080, 0], LO: Size = ['Logo', 1000, 1000, 0], A4: Size = ['A4 page', 1240, 1754, 210], AL: Size = ['A4 landscape', 1754, 1240, 297], PR: Size = ['Poster', 1350, 1800, 457.2], CA: Size = ['Business card', 1050, 600, 88.9], IN: Size = ['Invitation', 1000, 1400, 127], PI: Size = ['Tall pin', 1000, 1500, 0];
const t = (id: string, name: string, cat: string, [kind, w, h, mm]: Size, tags: string, pages: () => Page[]): Template => ({ id, name, cat, kind, tags, make: () => mkDoc(name, w, h, mm, pages()) });

type O = Partial<TextEl>;
const f = (font: string, fill: string, o: O = {}): O => ({ font, fill, lh: 1.05, anim: 'rise', ...o });
const b = (fill: string, o: O = {}): O => ({ bold: true, fill, lh: 1.3, anim: 'fade', ...o });
const r = (fill: string, o: O = {}): O => ({ fill, lh: 1.4, anim: 'fade', ...o });
const mono = (fill: string, o: O = {}): O => ({ font: 'Space Mono', fill, lh: 1.4, anim: 'fade', ...o });

/**
 * Sixty original designs. Each starts from its own subject and is made its own way: an eye chart, a departure board,
 * a knitted jumper, a banknote. The rule when adding one: no two may share both a main typeface and a drawing method.
 * People, places and businesses are invented; prices and dates are placeholders.
 */
export const MORE: Template[] = [
  t('quote', 'Eye-chart quote', 'Social', PO, 'quote words optician letters funny', () => [P('#fbfcfc', [
    T('Look', 90, 90, 900, 270, f('Archivo Black', '#111111', { upper: true, align: 'c', ls: 0.04 })), T('twice,', 90, 440, 900, 190, f('Archivo Black', '#111111', { upper: true, align: 'c', ls: 0.12 })),
    T('cut once', 90, 690, 900, 112, f('Archivo Black', '#111111', { upper: true, align: 'c', ls: 0.2 })), S('rect', 140, 860, 800, 10, '#e5322d'), T('measure it again', 90, 920, 900, 56, f('Archivo Black', '#111111', { upper: true, align: 'c', ls: 0.26 })), S('rect', 140, 1030, 800, 10, '#1f9d55'),
    T('then measure it once more', 90, 1090, 900, 28, f('Archivo Black', '#111111', { upper: true, align: 'c', ls: 0.34 })), T('and ask someone taller', 90, 1170, 900, 18, f('Archivo Black', '#111111', { upper: true, align: 'c', ls: 0.4 })),
  ])]),
  t('podcast', 'Departure-board podcast', 'Social', SQ, 'podcast cover show audio train station night', () => [P('#0c0a06', [
    G('lamp board', 0, 0, 1080, 1080, ['#2a2112']), T('After the\nlast train', 70, 80, 960, 170, f('DotGothic16', '#ffb000', { lh: 1.1 })), S('rect', 70, 520, 940, 6, '#ffb000'),
    T('00:12\n01:40\n03:05\n04:30', 70, 570, 220, 62, f('DotGothic16', '#ffb000', { lh: 1.5 })), T('Night bakers\nWard nurses\nRoad gritters\nMilk round', 320, 570, 500, 62, f('DotGothic16', '#ffe2a0', { lh: 1.5 })), T('On time\nOn time\nLate\nOn time', 760, 570, 250, 62, f('DotGothic16', '#ffb000', { lh: 1.5, align: 'r' })),
    T('Stories for people who work nights', 70, 984, 940, 44, f('DotGothic16', '#ffe2a0')),
  ])]),
  t('winter', 'Winter jumper market', 'Events', PR, 'christmas winter holiday market poster knit sweater', () => [P('#8e1a24', [
    G('knitting', 0, 0, 1350, 1800, ['#b3202c', '#fff4e4', '#14483b', '#1b2a52'], { anim: 'fade' }), S('rect', 195, 590, 960, 620, '#fff4e4', { shadow: true }), S('rect', 225, 620, 900, 560, 'none', { stroke: '#b3202c', sw: 5 }),
    T('Winter\nmarket', 255, 665, 840, 190, f('Abril Fatface', '#14483b', { align: 'c', lh: 0.98 })), T('12 to 14 December', 255, 1065, 840, 60, b('#b3202c', { align: 'c', font: 'Lora' })),
  ])]),
  t('drop', 'Op-art product drop', 'Social', PO, 'product launch fashion shop instagram optical', () => [P('#ffffff', [
    G('op art bulge', 0, 0, 1080, 1350, ['#0a0a0a'], { anim: 'fade' }), S('rect', 60, 1010, 720, 280, '#ff3b14', { anim: 'rise' }), T('Louder', 100, 1040, 640, 112, f('Unbounded', '#ffffff', { bold: true, ls: -0.04 })), T('The Field headphone\nIn the shop from 1 May', 104, 1180, 620, 34, b('#ffffff')),
  ])]),
  t('trip', 'Porto tile itinerary', 'Personal', A4, 'travel itinerary trip holiday vacation portugal', () => [P('#f7fbff', [
    G('azulejo', 0, 0, 1240, 1033, ['#1546a0', '#f7fbff', '#f2b134']), S('rect', 250, 332, 740, 370, '#f7fbff', { stroke: '#1546a0', sw: 8 }), T('Three days\nin Porto', 280, 387, 680, 124, f('Abril Fatface', '#1546a0', { align: 'c', anim: 'none' })),
    ...([['Fri', 'Land at noon. Walk the river before dinner.'], ['Sat', 'Market early, tiles after lunch, music late.'], ['Sun', 'Tram to the sea. Flight at seven.']] as const).flatMap(([d, x], i) => [T(d, 80 + i * 370, 1130, 330, 130, f('Abril Fatface', i === 1 ? '#c98a12' : '#1546a0', { anim: 'none' })), S('rect', 80 + i * 370, 1300, 330, 5, '#1546a0'), T(x, 80 + i * 370, 1335, 325, 46, r('#0c2a63', { font: 'Lora' }))]),
  ])]),
  t('birthday', 'Arcade birthday', 'Events', IN, 'birthday party kids invitation pixel video game', () => [P('#1b1035', [
    T('ADA IS SIX!', 70, 100, 860, 76, f('Press Start 2P', '#ffe45e', { align: 'c', fx: 'extrude', fxc: '#ff4d9d' })), T('HI-SCORE 000006', 70, 240, 860, 32, f('Press Start 2P', '#54e0ff', { align: 'c' })), G('pixel cake', 140, 330, 720, 675, ['#ff4d9d', '#fff6d6', '#8a2be2', '#54e0ff', '#ff8c1a', '#ffe45e', '#fff6d6', '#8f9bd4'], { anim: 'drop' }),
    T('PRESS START', 70, 1090, 860, 48, f('Press Start 2P', '#ffffff', { align: 'c' })), T('SATURDAY, 2 TO 4 PM\nCAKE AND A LONG SLIDE', 70, 1210, 860, 32, f('Press Start 2P', '#8f9bd4', { align: 'c', lh: 1.8 })),
  ])]),
  t('film', 'Engraved film night', 'Events', PR, 'movie cinema film poster screening horror house', () => [P('#0b0c10', [
    G('engraved night', 0, 0, 1350, 1800, ['#e9e4d4', '#0b0c10', '#ffb703'], { anim: 'fade' }), S('rect', 0, 1530, 1350, 270, '#0b0c10'), T('The house that waited', 70, 1545, 1210, 116, f('DM Serif Display', '#ffb703')), T('Outdoor screening, Sunday 9 pm, the rec ground', 74, 1695, 1200, 42, r('#e9e4d4', { font: 'Lora' })),
  ])]),
  t('gym', 'Seven free days', 'Marketing', PO, 'gym fitness workout offer flyer typographic', () => [P('#e4ff1a', [
    T('Mon\nTue\nWed\nThu\nFri\nSat\nSun', 60, 40, 420, 172, f('Bebas Neue', '#101010', { lh: 0.93 })), T('Free\nFree\nFree\nFree\nFree\nFree\nFree', 520, 40, 500, 172, f('Bebas Neue', '#101010', { lh: 0.93, align: 'r', fx: 'hollow' })),
    S('rect', 0, 1190, 1080, 160, '#101010'), T('First week free. No joining fee.', 60, 1238, 960, 50, b('#e4ff1a')),
  ])]),
  t('wedding', 'Cyanotype wedding', 'Events', IN, 'wedding invitation marriage save the date fern blue', () => [P('#f4f8fa', [
    G('cyanotype', 0, 0, 1000, 1400, ['#0d3b66', '#eaf4f8'], { anim: 'fade' }), S('rect', 190, 500, 620, 440, '#0d3b66'), T('Noor\n& Elliot', 190, 530, 620, 128, f('Italiana', '#ffffff', { align: 'c', lh: 1 })), T('6 September, 2 pm\nThe walled garden', 190, 820, 620, 38, r('#eaf4f8', { align: 'c', font: 'Cormorant Garamond', bold: true })),
  ])]),

  // ── Social
  t('thumb', 'Before-and-after thumbnail', 'Social', TH, 'youtube video thumbnail tidy clean diy', () => [P('#bfe3f2', [
    S('rect', 0, 0, 600, 720, '#f4efe4'), G('clutter', 0, 0, 600, 720, ['#e8452c', '#f2a900', '#2459b3', '#3b3b3b', '#8c5a2b']), S('rect', 594, 0, 12, 720, '#ffffff'), T('Tidy the shed', 650, 60, 590, 200, f('Bebas Neue', '#12222b', { lh: 0.9 })), T('in one hour', 655, 470, 560, 78, f('Permanent Marker', '#e8452c')),
    S('rect', 650, 650, 580, 14, '#8c5a2b'), S('rect', 670, 580, 100, 70, '#e8452c'), S('rect', 790, 580, 100, 70, '#f2a900'), S('rect', 910, 580, 100, 70, '#2459b3'), S('rect', 1030, 580, 100, 70, '#3b3b3b'),
  ])]),
  t('giveaway', 'Raffle-ticket giveaway', 'Social', SQ, 'prize contest win competition instagram raffle', () => [P('#0b5d50', [
    ...Array.from({ length: 10 }, (_, i) => G('ticket', -170 + (i % 2) * 640, -60 + Math.floor(i / 2) * 240, 560, 210, ['#0f7363', '#0b5d50'], { rot: -14 })),
    G('ticket', 70, 300, 940, 470, ['#ffcf33', '#c92a2a'], { rot: -5, shadow: true, anim: 'drop' }), T('Win the\nbig box', 150, 385, 560, 130, f('Rye', '#c92a2a', { rot: -5, align: 'c' })), T('0417', 688, 468, 360, 92, f('Rye', '#c92a2a', { rot: 85, align: 'c', lh: 1, h: 92 })),
    T('Comment with a friend’s name by Friday', 70, 940, 940, 44, b('#ffffff', { align: 'c' })),
  ])]),
  t('slow-quote', 'Ink-circle quote', 'Social', SQ, 'quote motivation words instagram zen calm', () => [P('#e7eae8', [
    G('ink circle', 120, 90, 840, 840, ['#15171a'], { anim: 'fade' }), T('Start slow\nand still\nget there', 290, 360, 500, 92, f('Cormorant Garamond', '#15171a', { align: 'c', lh: 1.06 })), S('rect', 900, 940, 70, 70, '#c22f25'), T('Mon', 900, 958, 70, 28, b('#ffffff', { align: 'c', lh: 1.15 })),
  ])]),
  t('carousel', 'Risograph coffee tips', 'Social', PO, 'carousel tips how to swipe instagram linkedin', () => [
    P('#123d33', [G('halftone bean', 120, 420, 1150, 1150, ['#ffb59c'], { anim: 'fade' }), T('Better coffee, same kettle', 70, 80, 940, 150, f('Shrikhand', '#ffe7c2', { lh: 1 })), T('Three fixes. Swipe across.', 74, 1255, 700, 40, b('#123d33', { fx: 'block', fxc: '#ffe7c2' }))]),
    P('#f7c33b', [T('1', 560, 330, 440, 760, f('Shrikhand', '#ff6f91', { align: 'r', lh: 1, fx: 'misprint', fxc: '#4fc3c8' })), T('Grind just before you pour', 70, 80, 720, 96, f('Shrikhand', '#123d33')), T('Ground beans go flat in about fifteen minutes. Whole ones keep for weeks.', 74, 850, 440, 46, b('#123d33'))]),
    P('#ff8f70', [T('2', 560, 440, 460, 560, f('Shrikhand', '#fff1c9', { align: 'r', lh: 1, fx: 'misprint', fxc: '#2b4acb' })), T('Let the kettle rest', 70, 80, 800, 96, f('Shrikhand', '#123d33')), T('Wait thirty seconds after it boils. Water straight off the boil tastes burnt.', 74, 1150, 900, 46, b('#123d33'))]),
  ]),
  t('kind-words', 'Taped-note testimonial', 'Social', SQ, 'testimonial review feedback quote handwritten', () => [P('#5d86a8', [
    S('rect', 120, 130, 840, 740, '#ffffff', { rot: -3, shadow: true, anim: 'drop' }), G('tape', 420, 80, 240, 90, ['#f4e08a'], { rot: -3, op: 0.9 }), T('“Put what your customer said here, in their own words.”', 190, 220, 710, 84, f('Permanent Marker', '#1d2a35', { rot: -3, lh: 1.2 })),
    T('Their name, what they bought', 120, 950, 840, 42, b('#ffffff', { align: 'c' })),
  ])]),
  t('hiring', 'Small-ads job post', 'Social', SQ, 'job recruitment vacancy linkedin work newspaper', () => [P('#e4e2db', [
    T('Situations vacant', 60, 36, 960, 106, f('Abril Fatface', '#171717', { align: 'c' })), S('rect', 60, 170, 960, 8, '#171717'), S('rect', 60, 184, 960, 2, '#171717'),
    T('Piano tuner sought for village hall. One piano. Forty opinions. Apply in person.\n\nLighthouse keeper, part time. Must like stairs.\n\nFerry needs second pair of hands, weekends only. Sea legs taught.\n\nLost: grey cat, answers to no one.\n\nChoir wants a tenor. Any tenor.', 60, 220, 270, 27, r('#171717', { font: 'Lora', lh: 1.36 })), S('rect', 350, 220, 2, 800, '#171717'),
    T('Baker’s van for hire. Smells wonderful. Runs, mostly.\n\nChess partner wanted. Patient.\n\nFour chairs, free to a good table.', 740, 220, 280, 27, r('#171717', { font: 'Lora', lh: 1.36 })), S('rect', 720, 220, 2, 330, '#171717'), T('Gardener needed for steep garden. Rope provided.', 740, 935, 280, 27, r('#171717', { font: 'Lora', lh: 1.36 })),
    T('Come and work with us', 470, 605, 500, 66, f('Abril Fatface', '#171717', { lh: 1 })), T('Workshop lead, four days a week.\nApply by 12 April.', 472, 758, 500, 27, b('#171717', { font: 'Lora' })), T('Wanted: upright piano tuner’s fork. See left.', 380, 220, 310, 27, r('#171717', { font: 'Lora', lh: 1.36 })), G('marker ring', 356, 540, 690, 370, ['#e0201b'], { anim: 'wipe' }),
  ])]),
  t('new-post', 'Cut-out letters story', 'Social', ST, 'blog announcement instagram story link collage', () => [P('#2340c9', [
    G('torn paper', 60, 220, 520, 250, ['#f7f4ea', '#ffffff'], { rot: -4, anim: 'drop' }), T('How we', 90, 285, 460, 110, f('Abril Fatface', '#111111', { rot: -4, align: 'c', lh: 1 })), G('torn paper', 330, 480, 700, 270, ['#ffd400', '#ffffff'], { rot: 3, anim: 'drop' }), T('learned', 360, 535, 640, 150, f('Bowlby', '#111111', { font: 'Archivo Black', rot: 3, align: 'c', lh: 1, ls: -0.03 })),
    G('torn paper', 70, 790, 260, 220, ['#111111', '#ffffff'], { rot: -7, anim: 'drop' }), T('to', 90, 835, 220, 120, f('Special Elite', '#ffffff', { rot: -7, align: 'c', lh: 1 })), G('torn paper', 340, 780, 680, 330, ['#ff5a3c', '#ffffff'], { rot: -2, anim: 'drop' }), T('finish', 370, 830, 620, 230, f('Anton', '#ffffff', { rot: -2, align: 'c', lh: 1, upper: true })),
    G('torn paper', 130, 1140, 800, 290, ['#f7f4ea', '#ffffff'], { rot: 4, anim: 'drop' }), T('things', 160, 1195, 740, 170, f('Shrikhand', '#c2185b', { rot: 4, align: 'c', lh: 1 })), T('New on the blog. Link in our profile.', 80, 1700, 920, 48, b('#ffffff', { align: 'c' })),
  ])]),
  t('ask', 'Marker-loop questions', 'Social', ST, 'question poll story instagram q&a', () => [P('#ffffff', [
    G('marker loops', 0, 0, 1080, 1920, ['#2f6bff', '#ff5a36', '#ffc400'], { anim: 'wipe' }), T('Ask me anything', 80, 830, 920, 150, f('Fredoka', '#15171c', { bold: true, align: 'c', lh: 0.95 })), S('rect', 140, 1190, 800, 170, '#ffffff', { r: 85, stroke: '#15171c', sw: 8, anim: 'rise' }), T('Put your question sticker here', 160, 1247, 760, 40, r('#15171c', { align: 'c' })),
  ])]),
  t('flash', 'Neon-sign sale', 'Social', ST, 'sale discount offer shop story night', () => [P('#1c0c16', [
    G('brick wall', 0, 0, 1080, 1920, ['#3a1b2b', '#1c0c16']), T('Half\nprice', 40, 280, 1000, 232, f('Monoton', '#ffe9f2', { align: 'c', lh: 1.15, fx: 'neon', fxc: '#ff2f7d' })), G('neon arrow', 320, 930, 440, 470, ['#21d4fd', '#e6fbff'], { anim: 'pop' }), T('until midnight', 60, 1500, 960, 120, f('Pacifico', '#e6fbff', { align: 'c', lh: 1.4, fx: 'neon', fxc: '#21d4fd' })),
  ])]),
  t('tutorial', 'Camera-iris thumbnail', 'Social', TH, 'youtube video thumbnail how to photo', () => [P('#15161a', [
    G('camera iris', 0, 0, 1280, 720, ['#15161a', '#4a4e59', '#ffb000'], { anim: 'pop' }), T('Shoot it on your phone', 455, 228, 370, 84, f('Oswald', '#15161a', { bold: true, align: 'c', lh: 1.05 })), T('f/1.8', 50, 40, 260, 44, mono('#ffffff')), T('No extra gear', 830, 630, 400, 44, mono('#ffffff', { align: 'r' })),
  ])]),
  t('channel', 'Contour-map channel banner', 'Social', BA, 'youtube banner header cover facebook twitter cycling hills', () => [P('#e2efe4', [
    G('contour map', 0, 0, 1500, 500, ['#1d5c48'], { anim: 'fade' }), S('rect', 70, 260, 730, 190, '#ff5a1f'), T('Uphill both ways', 100, 280, 680, 104, f('Bebas Neue', '#ffffff')), T('New rides every Thursday', 104, 406, 660, 30, b('#ffffff')), S('triangle', 1130, 150, 34, 30, '#ff5a1f'), T('612 m', 1176, 144, 160, 34, mono('#1d5c48', { bold: true, fx: 'block', fxc: '#e2efe4' })),
  ])]),
  t('pin', 'Gingham recipe pin', 'Social', PI, 'pinterest recipe food cooking pin pizza', () => [P('#ffffff', [
    G('gingham', 0, 0, 1000, 1500, ['#d7263d', '#ffffff']), S('ellipse', 70, 300, 860, 860, '#ffffff', { shadow: true, anim: 'pop' }), S('ellipse', 120, 350, 760, 760, 'none', { stroke: '#2a6f4e', sw: 6 }), T('Pizza in a frying pan', 170, 470, 660, 142, f('Shrikhand', '#d7263d', { align: 'c', lh: 1 })), T('Twenty minutes, no oven', 220, 935, 560, 40, b('#2a6f4e', { align: 'c' })),
  ])]),

  // ── Work
  t('review', 'Aerial-fields review', 'Work', SL, 'season review garden farm slides presentation', () => [
    P('#ecf0d8', [G('field plots', 0, 0, 1920, 1080, ['#31572c', '#90a955', '#d9c27a', '#7a4e2d', '#ecf0d8'], { anim: 'fade' }), S('rect', 0, 640, 1180, 440, '#ecf0d8', { anim: 'rise' }), T('What the garden taught us', 90, 690, 1040, 124, f('Fraunces', '#23351f', { bold: true, lh: 1 })), T('Season review, allotment committee', 94, 975, 1000, 40, r('#23351f'))]),
    P('#ecf0d8', [T('Three beds, three results', 90, 80, 1500, 60, f('Fraunces', '#23351f', { bold: true })), ...([['24', 'kg of beans', '#31572c'], ['41', 'kg of squash', '#b8651b'], ['9', 'kg of garlic', '#7a4e2d']] as const).flatMap(([n, l, c], i) => [T(n, 90 + i * 600, 290, 560, 440, f('Fraunces', c, { lh: 1, ls: -0.05 })), S('rect', 90 + i * 600, 800, 540, 8, c), T(l, 90 + i * 600, 835, 540, 56, b('#23351f'))])]),
    P('#f2c14e', [G('grass', 0, 640, 1920, 440, ['#31572c', '#1c3a1a'], { anim: 'rise' }), T('Next year we plant earlier and water less', 90, 110, 1500, 140, f('Fraunces', '#23351f', { bold: true, lh: 1 })), T('Vote on the plan by 1 February.', 94, 460, 1000, 50, b('#23351f'))]),
  ]),
  t('pitch', 'Stacked-blocks pitch deck', 'Work', SL, 'pitch startup investor business slides deck', () => [
    P('#cfd6d0', [G('stacked blocks', 760, 120, 1180, 930, ['#f3f4ef', '#9aa39b', '#39423c', '#ff4b1f'], { anim: 'rise' }), T('Post that arrives the same day', 90, 90, 900, 92, f('Unbounded', '#14170f', { bold: true, ls: -0.04 })), T('Seed round, spring', 94, 950, 600, 40, b('#14170f'))]),
    P('#14170f', [T('12%', 80, 70, 1300, 420, f('Unbounded', '#ff4b1f', { bold: true, ls: -0.06, lh: 1 })), T('of small-shop parcels arrive the day they’re ordered. These are sample figures.', 1260, 170, 570, 46, r('#f3f4ef')), C('row', [['Next day', 46], ['Two days', 31], ['Same day', 12]], 90, 600, 1740, 380, 42, { colors: ['#9aa39b', '#9aa39b', '#ff4b1f'], ink: '#f3f4ef', anim: 'wipe' })]),
    P('#ff4b1f', [T('What we’re asking for', 90, 90, 1700, 92, f('Unbounded', '#14170f', { bold: true, ls: -0.04 })), ...([['Money', 'How much, and how long it lasts'], ['People', 'The two hires that matter most'], ['Time', 'What will be true in twelve months']] as const).flatMap(([h, d], i) => [S('rect', 90, 380 + i * 200, 1740, 6, '#14170f'), T(h, 90, 420 + i * 200, 600, 84, f('Unbounded', '#14170f', { ls: -0.03 })), T(d, 760, 440 + i * 200, 1070, 50, b('#14170f'))])]),
  ]),
  t('monthly', 'Swiss-grid report', 'Work', SL, 'report business data chart results slides', () => [
    P('#e2231a', [T('March in numbers', 80, 70, 900, 72, b('#ffffff', { lh: 1.1 })), T('Team update', 1140, 70, 700, 72, b('#ffffff', { lh: 1.1, align: 'r' })), S('rect', 80, 260, 1760, 10, '#ffffff', { anim: 'wipe' }), T('305', 60, 320, 1340, 680, f('Schibsted Grotesk', '#ffffff', { bold: true, ls: -0.07, lh: 1 })), T('orders in the last week, up from 182 in the first', 1440, 840, 400, 44, b('#ffffff'))]),
    P('#ffffff', [T('Orders grew every week', 80, 70, 900, 72, b('#111111', { lh: 1.1 })), S('rect', 80, 260, 1760, 10, '#111111', { anim: 'wipe' }), C('bar', [['Week 1', 182], ['Week 2', 214], ['Week 3', 251], ['Week 4', 305]], 720, 320, 1120, 690, 46, { colors: ['#111111', '#111111', '#111111', '#e2231a'], ink: '#111111', anim: 'wipe' }), T('Say what changed, and why, in two sentences. Leave the rest for questions.', 80, 330, 480, 46, r('#111111'))]),
    P('#111111', [T('Where orders came from', 80, 70, 1100, 72, b('#ffffff', { lh: 1.1 })), S('rect', 80, 260, 1760, 10, '#ffffff', { anim: 'wipe' }), C('donut', [['Website', 54], ['Market stall', 28], ['Phone', 18]], 80, 340, 1400, 660, 56, { colors: ['#e2231a', '#ffffff', '#7a7a7a'], ink: '#ffffff', anim: 'pop' })]),
  ]),
  t('invoice', 'Typewriter invoice', 'Work', A4, 'invoice bill payment freelance business', () => [P('#ffffff', [
    ...[0, 26, 40, 78, 92, 130, 156, 170].map((x, i) => S('rect', 80 + x, 80, [14, 6, 26, 6, 26, 14, 6, 20][i], 150, '#111111')), T('INVOICE 0001', 320, 76, 840, 72, mono('#111111', { bold: true, align: 'r', lh: 1.1, anim: 'none' })), T('Due in 14 days', 320, 176, 840, 34, mono('#111111', { align: 'r' })),
    T('FROM\nYour studio\n1 Example Street\nhello@example.com', 80, 330, 520, 30, mono('#111111')), T('TO\nClient name\nClient address', 660, 330, 500, 30, mono('#111111')), T('- '.repeat(29).trim(), 80, 545, 1080, 30, mono('#111111')),
    B([['Work', 'Hours', 'Amount'], ['Design', '12', '480.00'], ['Artwork', '6', '240.00'], ['Print checks', '2', '80.00']], 70, 620, 1100, 340, 32, { font: 'Space Mono', hfill: 'none', hink: '#111111', ink: '#111111', line: 'none' }), T('- '.repeat(29).trim(), 80, 990, 1080, 30, mono('#111111')),
    T('TOTAL', 80, 1115, 400, 40, mono('#111111', { bold: true })), T('800.00', 300, 1080, 860, 220, mono('#111111', { bold: true, align: 'r', lh: 1.1, ls: -0.06, anim: 'none' })), T('Pay by bank transfer. Use the invoice number as the reference. Thank you.', 80, 1560, 900, 30, mono('#111111')),
  ])]),
  t('resume', 'Sideways-name résumé', 'Work', A4, 'resume cv job application career bold', () => [P('#ffffff', [
    T('Your Name', -584, 707, 1594, 330, f('Bebas Neue', '#1238ff', { rot: -90, lh: 1, h: 340, anim: 'none' })), T('Project manager', 430, 84, 730, 60, b('#1238ff', { lh: 1.15 })), T('hello@example.com, 000 000 000', 430, 165, 730, 30, r('#111827')), S('rect', 430, 240, 730, 4, '#1238ff'),
    T('Job title, Company', 430, 290, 730, 40, b('#111827')), T('2022 to now', 430, 345, 730, 28, r('#1238ff')), T('One line on what you were responsible for, then one result with a number in it.', 430, 395, 720, 32, r('#111827')),
    T('Job title, Company', 430, 590, 730, 40, b('#111827')), T('2019 to 2022', 430, 645, 730, 28, r('#1238ff')), T('Keep older jobs shorter than recent ones.', 430, 695, 720, 32, r('#111827')), S('rect', 430, 830, 730, 4, '#1238ff'),
    T('Course, School', 430, 880, 730, 40, b('#111827')), T('Finished 2019', 430, 935, 730, 28, r('#1238ff')), S('rect', 430, 1050, 730, 4, '#1238ff'), T('Planning\nBudgets\nWorkshops\nSpreadsheets', 430, 1100, 340, 34, r('#111827', { lh: 1.6 })), T('Two languages\nFirst aid\nVolunteer driver', 810, 1100, 350, 34, r('#111827', { lh: 1.6 })),
  ])]),
  t('resume-plain', 'Engraved-style résumé', 'Work', A4, 'resume cv simple classic minimal job ats', () => [P('#ffffff', [
    T('Your Name', 100, 110, 1040, 150, f('Cormorant Garamond', '#1a1a1a', { align: 'c', anim: 'none', lh: 1 })), T('Nurse, Leeds, hello@example.com', 100, 280, 1040, 34, r('#1a1a1a', { align: 'c', font: 'Cormorant Garamond', bold: true })), S('rect', 100, 365, 1040, 2, '#1a1a1a'), S('rect', 100, 373, 1040, 2, '#1a1a1a'),
    T('Two sentences: what you do, and what you’re looking for next. Keep both short enough to read aloud.', 220, 430, 800, 38, r('#1a1a1a', { align: 'c', font: 'Cormorant Garamond', ital: true })),
    ...([['Work', 620], ['Training', 1090], ['Skills', 1370]] as const).flatMap(([h, y]) => [S('rect', 100, y + 26, 400, 1.5, '#1a1a1a'), T(h, 500, y, 240, 42, r('#1a1a1a', { align: 'c', font: 'Cormorant Garamond', bold: true, lh: 1.2 })), S('rect', 740, y + 26, 400, 1.5, '#1a1a1a')]),
    T('Senior nurse, City Hospital', 100, 710, 740, 38, b('#1a1a1a', { font: 'Cormorant Garamond' })), T('2021 to now', 840, 710, 300, 34, r('#1a1a1a', { font: 'Cormorant Garamond', align: 'r' })), T('Led a ward team of nine and trained new starters.', 100, 765, 1000, 34, r('#1a1a1a', { font: 'Cormorant Garamond' })),
    T('Staff nurse, Hill Clinic', 100, 880, 740, 38, b('#1a1a1a', { font: 'Cormorant Garamond' })), T('2017 to 2021', 840, 880, 300, 34, r('#1a1a1a', { font: 'Cormorant Garamond', align: 'r' })), T('Ran the weekday wound clinic.', 100, 935, 1000, 34, r('#1a1a1a', { font: 'Cormorant Garamond' })),
    T('BSc Nursing, 2017', 100, 1180, 1040, 36, r('#1a1a1a', { font: 'Cormorant Garamond', align: 'c' })), T('Advanced life support, 2023', 100, 1235, 1040, 36, r('#1a1a1a', { font: 'Cormorant Garamond', align: 'c' })), T('Triage, teaching, rotas and handovers', 100, 1460, 1040, 36, r('#1a1a1a', { font: 'Cormorant Garamond', align: 'c' })),
  ])]),
  t('letterhead', 'Terrazzo letterhead', 'Work', A4, 'letterhead letter stationery business', () => [P('#ffffff', [
    G('terrazzo', 0, 0, 1240, 190, ['#f0ebe6', '#1f5f5b', '#e8744f', '#2b2b33', '#e2b04a']), T('Plum & Pine', 100, 250, 640, 60, f('Syne', '#2b2b33', { bold: true, anim: 'none' })), T('hello@example.com', 700, 264, 440, 30, r('#2b2b33', { align: 'r' })),
    T('Dear reader,', 100, 470, 1000, 36, r('#2b2b33')), T('Write your letter here. This box keeps growing as you type, and the stone at the foot of the page stays where it is.', 100, 545, 1000, 36, r('#2b2b33', { lh: 1.6 })), G('terrazzo', 0, 1630, 1240, 124, ['#f0ebe6', '#1f5f5b', '#e8744f', '#2b2b33', '#e2b04a']),
  ])]),
  t('studio', 'Potter’s card', 'Work', CA, 'business card contact name maker craft pottery', () => [
    P('#efd9cc', [G('thrown clay', 500, -130, 860, 860, ['#b5533c', '#7c2f20', '#e9a184']), T('Ines Okoro', 60, 70, 420, 84, f('Italiana', '#4a1d12', { lh: 0.95, anim: 'none' })), T('Stoneware, thrown to order\nhello@example.com\nUnit 4, Kiln Yard', 62, 415, 420, 28, r('#4a1d12', { anim: 'none' }))]),
    P('#b5533c', [G('thrown clay', -50, -275, 1150, 1150, ['#b5533c', '#7c2f20', '#e9a184']), S('ellipse', 345, 120, 360, 360, '#efd9cc'), T('Kiln\nYard', 345, 205, 360, 92, f('Italiana', '#4a1d12', { align: 'c', lh: 1, anim: 'none' }))]),
  ]),
  t('card-type', 'Uncut-grass card', 'Work', CA, 'business card contact name garden', () => [
    P('#f4faee', [G('grass', 0, 250, 1050, 350, ['#35a14f', '#14602f']), T('Sam Adeyemi', 60, 50, 930, 46, f('Unbounded', '#0f3d20', { anim: 'none' })), T('Garden design', 62, 118, 600, 32, r('#0f3d20', { anim: 'none' }))]),
    P('#14602f', [T('000 000 000\nhello@example.com\nexample.com', 60, 60, 560, 38, b('#f4faee', { lh: 1.5, anim: 'none' })), Q('https://example.com', 700, 60, 290, { dark: '#0f3d20', light: '#f4faee' }), G('grass', 0, 440, 1050, 160, ['#35a14f', '#0c4521'])]),
  ]),
  t('proposal', 'Blueprint proposal', 'Work', A4, 'proposal report cover document business architecture', () => [
    P('#0d47a1', [G('squared paper', 0, 0, 1240, 1754, ['#ffffff']), G('building drawing', 70, 470, 1100, 1000, ['#ffffff'], { anim: 'wipe' }), T('A plan for the old library', 90, 100, 900, 104, mono('#ffffff', { bold: true, lh: 1.08, ls: -0.05, anim: 'none' })), S('rect', 690, 1510, 470, 170, '#0d47a1', { stroke: '#ffffff', sw: 3 }), T('Proposal, version 1\nFront elevation\nNot to scale', 715, 1532, 430, 28, mono('#ffffff'))]),
    P('#ffffff', [T('What we’ll do', 90, 100, 1060, 72, mono('#0d47a1', { bold: true, anim: 'none' })), T('Survey the building and agree what stays\nDraw two layouts and test both with visitors\nBuild in stages, so the doors stay open', 90, 260, 1040, 36, mono('#10264f', { list: 'num', ps: 0.5 })),
      T('What it costs', 90, 800, 1060, 72, mono('#0d47a1', { bold: true })), B([['Stage', 'Weeks', 'Cost'], ['Survey', '3', '4,000'], ['Design', '6', '9,500'], ['Build', '14', '62,000']], 90, 950, 1060, 420, 34, { font: 'Space Mono', hfill: '#0d47a1', ink: '#10264f', line: '#0d47a1' })]),
  ]),
  t('agenda', 'Clock-face agenda', 'Work', A4, 'agenda meeting notes schedule time', () => [P('#f4f1ff', [
    T('Monday meeting', 90, 90, 1060, 84, f('Syne', '#2a1a5e', { bold: true, align: 'c', anim: 'none' })), T('Standing up, no laptops', 90, 205, 1060, 38, r('#2a1a5e', { align: 'c' })),
    C('donut', [['What shipped last week', 10], ['Anything stuck, with Priya', 10], ['One priority, with Tom', 5], ['Questions', 5]], 190, 320, 860, 1200, 44, { vals: false, colors: ['#6d4aff', '#ff6f59', '#ffc145', '#2a1a5e'], ink: '#2a1a5e' }), T('30', 420, 525, 400, 220, f('Syne', '#2a1a5e', { bold: true, align: 'c', lh: 1 })), T('minutes', 420, 795, 400, 44, b('#2a1a5e', { align: 'c', lh: 1.1 })),
    T('Write decisions here before anyone leaves:', 90, 1560, 1060, 34, r('#2a1a5e')), S('rect', 90, 1680, 1060, 3, '#2a1a5e'),
  ])]),
  t('roadmap', 'Metro-map roadmap', 'Work', SL, 'roadmap timeline plan project slide subway', () => [P('#f4f5f7', [
    T('The next three quarters', 90, 80, 1400, 84, b('#15171c', { lh: 1.1, anim: 'rise' })), G('transit map', 0, 270, 1920, 810, ['#e4002b', '#00843d', '#003da5', '#ffffff', '#15171c'], { anim: 'wipe' }),
    T('Spring', 395, 760, 420, 52, b('#15171c', { lh: 1.1 })), T('Fix sign-up. Cut the steps from six to two.', 395, 830, 400, 36, r('#15171c')), T('Summer', 930, 760, 420, 52, b('#15171c', { lh: 1.1 })), T('Open the second workshop.', 930, 830, 380, 36, r('#15171c')), T('Autumn', 1420, 400, 420, 52, b('#15171c', { lh: 1.1 })), T('Sell online for the first time.', 1420, 470, 420, 36, r('#15171c')),
  ])]),
  t('infographic', 'Hundred-people infographic', 'Work', A4, 'infographic data chart statistics facts', () => [P('#ffffff', [
    T('How 100 of us get to work', 90, 110, 1060, 160, f('Oswald', '#15171c', { bold: true, lh: 1, ls: -0.02, upper: true, anim: 'none' })), G('hundred people', 80, 560, 760, 1000, ['#0b7285', '#f08c00', '#862e9c', '#343a40'], { anim: 'fade' }),
    ...([['34', 'walk', '#0b7285', 560], ['27', 'cycle', '#b86a00', 820], ['22', 'take the bus', '#862e9c', 1080], ['17', 'drive', '#343a40', 1340]] as const).flatMap(([n, l, c, y]) => [T(n, 890, y, 280, 120, f('Oswald', c, { bold: true, lh: 1 })), T(l, 894, y + 158, 280, 38, b(c))]),
    T('Sample figures. Replace them, and say where yours came from.', 90, 1640, 1060, 30, r('#15171c')),
  ])]),
  t('price-list', 'Art-deco price list', 'Work', A4, 'price list salon menu services beauty gatsby', () => [P('#0d0d10', [
    G('deco fans', 0, 0, 1240, 1754, ['#0d0d10', '#d4a94e']), S('rect', 150, 190, 940, 1374, '#0d0d10', { stroke: '#d4a94e', sw: 10 }), S('rect', 178, 218, 884, 1318, 'none', { stroke: '#d4a94e', sw: 2 }), T('Hair\n& hands', 210, 290, 820, 140, f('Limelight', '#d4a94e', { align: 'c', anim: 'none' })),
    B([['Cut and finish', '42'], ['Colour, from', '70'], ['Beard trim', '16'], ['Manicure', '28'], ['Full set', '45']], 240, 690, 760, 610, 42, { head: false, ink: '#f6ecd2', line: '#6d5a2f', font: 'Limelight' }), T('Open Tuesday to Saturday', 210, 1410, 820, 38, r('#d4a94e', { align: 'c', font: 'Limelight' })),
  ])]),

  // ── Marketing
  t('cleanup', 'River-lines clean-up', 'Marketing', A4, 'volunteer community river environment flyer', () => [P('#e6f5f3', [
    G('river current', 0, 480, 1240, 900, ['#0a6c74', '#ff6b35', '#ffffff'], { anim: 'fade' }), T('Give the fish a clean river', 90, 90, 1060, 152, f('Syne', '#063b40', { bold: true, lh: 0.98, ls: -0.04, anim: 'none' })), T('Sunday 9 March\n10 am to 1 pm', 90, 1470, 480, 52, b('#063b40')), T('Start at the weir car park. Gloves, bags and soup provided.', 620, 1474, 530, 38, r('#063b40')),
  ])]),
  t('sale', 'Plant-label sale banner', 'Marketing', BA, 'plant sale shop garden discount', () => [P('#0b3d2c', [
    G('foliage', 0, 0, 1500, 500, ['#0b3d2c', '#1f7a4d', '#5bb36a', '#c8e07a'], { anim: 'fade' }), S('rect', 330, 120, 840, 260, '#ffffff', { r: 130, shadow: true }), S('ellipse', 385, 220, 60, 60, '#0b3d2c'), T('Plants that survive you', 480, 138, 640, 80, f('Fredoka', '#0b3d2c', { bold: true, lh: 0.98 })), T('Sale ends Sunday', 482, 318, 600, 32, b('#1f7a4d', { lh: 1.1 })),
  ])]),
  t('menu', 'Chalkboard café menu', 'Marketing', A4, 'menu cafe coffee board prices', () => [P('#24302c', [
    S('rect', 22, 22, 1196, 1710, 'none', { stroke: '#9a6a3c', sw: 44 }), T('Today we’re pouring', 110, 120, 640, 120, f('Permanent Marker', '#f4f1e8', { lh: 1.05, rot: -2, anim: 'none' })), G('chalk cup', 720, 160, 400, 420, ['#f4f1e8', '#f7b267']), T('~~~~~~~~~~', 120, 590, 560, 90, f('Caveat', '#f7b267', { lh: 1, ls: 0.06 })),
    T('Filter\nFlat white\nChai\nHot lemon', 120, 720, 660, 130, f('Caveat', '#f4f1e8', { bold: true, lh: 1.3 })), T('2.50\n3.20\n3.00\n2.80', 800, 720, 320, 130, f('Caveat', '#f7b267', { bold: true, lh: 1.3, align: 'r' })), T('Refills are half price until noon', 120, 1520, 1000, 72, f('Caveat', '#f4f1e8', { align: 'c' })),
  ])]),
  t('opening', 'Wood-type opening bill', 'Marketing', A4, 'flyer grand opening shop launch letterpress', () => [P('#bcdde6', [
    T('We open on', 70, 70, 1100, 150, f('Rye', '#12202b', { align: 'c', anim: 'none' })), S('rect', 70, 260, 1100, 14, '#c8281f'), T('Saturday', 70, 305, 1100, 320, f('Bebas Neue', '#c8281f', { align: 'c', lh: 1, anim: 'none' })), S('rect', 70, 660, 1100, 14, '#c8281f'),
    T('with', 70, 690, 1100, 70, f('Pacifico', '#12202b', { align: 'c', lh: 1.3 })), T('Free bread', 70, 845, 1100, 205, f('Anton', '#12202b', { align: 'c', upper: true, lh: 1.1 })), T('for the first fifty people', 70, 1124, 1100, 84, f('Abril Fatface', '#c8281f', { align: 'c' })),
    ...[0, 1, 2, 3, 4].map((i) => S('star', 340 + i * 115, 1248, 90, 90, '#12202b')), T('Eight o’clock sharp', 70, 1360, 1100, 100, f('Rye', '#12202b', { align: 'c' })), S('rect', 70, 1510, 1100, 8, '#12202b'), T('Corner of Mill Lane', 70, 1545, 1100, 110, f('Bebas Neue', '#12202b', { align: 'c', ls: 0.08 })),
  ])]),
  t('house', 'Floor-plan house flyer', 'Marketing', A4, 'real estate property house sale flyer', () => [P('#ffffff', [
    T('For sale', 80, 80, 800, 118, f('Unbounded', '#1b1b1f', { bold: true, ls: -0.05, anim: 'none' })), T('Three bedrooms, a long garden, a south-facing kitchen', 84, 250, 760, 42, r('#1b1b1f')), S('ellipse', 980, 70, 180, 180, '#ff5c35'), T('New', 980, 128, 180, 56, b('#ffffff', { align: 'c', lh: 1.1 })),
    G('floor plan', 80, 430, 1080, 900, ['#1b1b1f', '#ffd9c7', '#bfe3d0', '#ffe694', '#c9d4ff', '#ffffff'], { anim: 'fade' }), T('Call 000 000 000\n14 Example Row', 84, 1440, 700, 54, b('#1b1b1f')), Q('https://example.com/house', 910, 1410, 250, { dark: '#1b1b1f' }),
  ])]),
  t('cleaning', 'Wiped-window flyer', 'Marketing', A4, 'cleaning service home business flyer', () => [P('#dff4ff', [
    G('wiped window', 0, 0, 1240, 1754, ['#8fb4c4', '#5f8799', '#dff4ff', '#ffffff'], { anim: 'wipe' }), T('Come home to a clean house', 270, 520, 700, 120, f('Fredoka', '#0a4563', { bold: true, align: 'c', lh: 1 })), T('Weekly or one-off\nOvens and windows\nEnd of tenancy', 320, 950, 600, 48, b('#0a4563', { align: 'c', lh: 1.45 })), T('Rosa\n000 000 000', 320, 1185, 600, 70, f('Fredoka', '#0a4563', { align: 'c', bold: true, lh: 1.15 })),
  ])]),
  t('dinner', 'Marbled supper menu', 'Marketing', A4, 'menu restaurant food dinner marbling', () => [P('#f3ece0', [
    G('marbled ink', 0, 0, 1240, 1754, ['#f3ece0', '#14213d', '#b3402e', '#d8a848']), S('rect', 250, 120, 740, 1514, '#fffdf8'), T('Supper', 280, 190, 680, 160, f('Cormorant Garamond', '#14213d', { align: 'c', ital: true, anim: 'none', lh: 1 })),
    ...([['To start', 'Burnt leeks, hazelnut\nSmoked trout on rye'], ['After that', 'Hen and barley broth\nMushroom pie, mustard greens'], ['Sweet', 'Orange cake\nBaked custard']] as const).flatMap(([h, d], i) => [T(h, 300, 450 + i * 330, 640, 50, b('#b3402e', { font: 'Cormorant Garamond', align: 'c', lh: 1.2 })), T(d, 290, 525 + i * 330, 660, 44, r('#14213d', { font: 'Cormorant Garamond', bold: true, align: 'c', lh: 1.5 }))]),
    T('Tell us about allergies before you order.', 300, 1520, 640, 30, r('#14213d', { font: 'Cormorant Garamond', bold: true, align: 'c' })),
  ])]),
  t('loyalty', 'Coffee-ring loyalty card', 'Marketing', CA, 'loyalty stamp card coffee reward', () => [P('#fbf4ea', [
    ...Array.from({ length: 10 }, (_, i) => G('coffee ring', 52 + (i % 5) * 190, 170 + Math.floor(i / 5) * 200, 186, 186, [i === 9 ? '#c22f25' : '#6f3f1d'], { rot: i * 67 })), T('Tenth cup’s on us', 60, 60, 930, 64, f('Special Elite', '#3a1c0a', { anim: 'none' })), T('free', 812, 438, 186, 48, f('Special Elite', '#c22f25', { align: 'c', rot: -12, lh: 1.1 })),
  ])]),
  t('voucher', 'Banknote gift voucher', 'Marketing', BA, 'gift voucher certificate coupon money', () => [P('#e3f0e6', [
    G('banknote waves', 0, 60, 1500, 380, ['#2f7d62', '#c98078']), S('rect', 24, 24, 1452, 452, 'none', { stroke: '#1b4d3e', sw: 6 }), S('ellipse', 1030, 55, 390, 390, '#e3f0e6'), G('rosette', 1030, 55, 390, 390, ['#1b4d3e', '#b0413e']), S('rect', 80, 105, 620, 290, '#e3f0e6'), T('25.00', 100, 98, 600, 160, f('Abril Fatface', '#1b4d3e', { lh: 1, anim: 'none' })), T('A gift for you, good for one year', 106, 295, 580, 34, b('#1b4d3e')), T('No. 000417', 106, 342, 500, 30, mono('#b0413e', { bold: true })),
  ])]),
  t('webinar', 'Spreadsheet webinar', 'Marketing', SQ, 'webinar online class event live excel', () => [P('#ffffff', [
    S('rect', 0, 0, 1080, 120, '#107c41'), T('tears.xlsx', 50, 36, 700, 44, b('#ffffff', { lh: 1.1 })), B([['', 'A', 'B', 'C', 'D'], ...Array.from({ length: 9 }, (_, i) => [String(i + 1), '', '', '', ''])], 0, 120, 1080, 840, 34, { name: 'Backdrop sheet', hfill: '#e9ecef', hink: '#495057', ink: '#495057', line: '#ced4da' }), S('rect', 130, 120, 2, 840, '#ced4da'),
    S('rect', 150, 290, 860, 334, '#ffffff', { stroke: '#107c41', sw: 10, anim: 'pop' }), S('rect', 994, 608, 30, 30, '#107c41', { stroke: '#ffffff', sw: 6 }), T('=Spreadsheets(\nwithout tears)', 185, 335, 800, 104, f('Schibsted Grotesk', '#0b3d22', { bold: true, ls: -0.03, lh: 1.12 })), T('Live and free, Wed 5 March, 6 pm', 180, 730, 800, 44, b('#107c41', { lh: 1.1 })), T('Save a seat at example.com', 50, 990, 980, 44, r('#212529', { lh: 1.1 })),
  ])]),

  // ── Events
  t('lanterns', 'Layered-paper lantern night', 'Events', ST, 'festival lantern evening story light', () => [P('#2b0d3f', [
    G('paper tunnel', 0, 0, 1080, 1920, ['#2b0d3f', '#ff8a3d', '#ffe3a1'], { anim: 'fade' }), G('lantern', 430, 540, 250, 380, ['#c2255c', '#ffd43b', '#2b0d3f'], { anim: 'drop' }), T('Lantern night', 80, 1390, 920, 148, f('Italiana', '#ffe3a1', { align: 'c', lh: 1 })), T('Make one at five. Float it at dusk.', 80, 1570, 920, 46, r('#ffffff', { align: 'c' })), T('Mill pond, Friday 3 October', 80, 1700, 920, 46, b('#ffe3a1', { align: 'c' })),
  ])]),
  t('supper', 'Long table from above', 'Events', IN, 'dinner invitation party food orchard', () => [P('#8fb39a', [
    G('laid table', 470, 0, 520, 1400, ['#f5f1e6', '#24423a', '#e0a030', '#ffffff', '#c44536'], { anim: 'rise' }), T('Come\nto the\nlong\ntable', 60, 70, 410, 150, f('DM Serif Display', '#17302a', { lh: 0.95 })), T('Four courses in the orchard', 64, 780, 360, 40, r('#17302a')), T('21 August\n6.30 pm', 64, 1200, 360, 50, b('#17302a')),
  ])]),
  t('gig', 'Tiger-stripe gig poster', 'Events', PR, 'concert gig music band poster', () => [P('#ff7a00', [
    G('tiger stripes', 0, 0, 1350, 1800, ['#101010', '#ff7a00'], { anim: 'fade' }), T('Paper\nTigers', 40, 520, 1270, 300, f('Bungee', '#ffffff', { align: 'c', lh: 0.98, ls: -0.04, fx: 'outline', fxc: '#101010' })), S('rect', 0, 1500, 1350, 300, '#101010'), T('with Low Ceiling and DJ Marrow\nFriday 18 July, The Boiler Room', 70, 1570, 1210, 58, f('Bungee', '#ff7a00', { align: 'c', lh: 1.35 })),
  ])]),
  t('baby', 'Star-chart baby shower', 'Events', IN, 'baby shower newborn invitation constellation', () => [P('#141b4d', [
    G('star chart', 0, 0, 1000, 1400, ['#ffffff', '#7f9cf5', '#ffd166'], { anim: 'fade' }), S('rect', 0, 1010, 1000, 390, '#141b4d'), T('A little one is on the way', 100, 1030, 800, 98, f('Italiana', '#ffffff', { align: 'c', lh: 1 })), T('Join us for lunch, Sunday 4 May', 100, 1275, 800, 36, r('#ffd166', { align: 'c' })),
  ])]),
  t('thanks', 'Cross-stitch thank you', 'Events', IN, 'thank you card note gratitude embroidery', () => [P('#e9f1f5', [
    G('stitched border', 50, 50, 900, 100, ['#b3123f', '#2d6a4f']), G('cross-stitch rose', 185, 210, 630, 680, ['#b3123f', '#f25c7a', '#2d6a4f', '#95d5b2'], { anim: 'fade' }), T('Thank you\nso much', 80, 950, 840, 124, f('Lora', '#7a0f2e', { align: 'c', ital: true, lh: 1.05 })), G('stitched border', 50, 1250, 900, 100, ['#b3123f', '#2d6a4f']),
  ])]),
  t('halloween', 'Slime-and-eyes Halloween', 'Events', ST, 'halloween party october spooky monster', () => [P('#0a0f0a', [
    G('eyes in the dark', 40, 560, 1000, 700, ['#e8ff3c', '#0a0f0a'], { anim: 'pop' }), G('slime drips', 0, 0, 1080, 620, ['#7bea2a'], { anim: 'drop' }), T('Come as your worst fear', 60, 1260, 960, 200, f('Pirata One', '#7bea2a', { align: 'c', lh: 0.92 })), T('31 October, 8 pm till late', 60, 1740, 960, 50, b('#ffffff', { align: 'c' })),
  ])]),
  t('grad', 'Thrown-caps graduation', 'Events', SQ, 'graduation congratulations class school', () => [P('#ffb3c7', [
    G('thrown caps', 0, -40, 1080, 670, ['#14143c', '#f2b705', '#3b3b85'], { anim: 'rise' }), T('You did it,\nJonah', 60, 690, 960, 140, f('Abril Fatface', '#14143c', { align: 'c', lh: 0.98 })), T('Party at ours, Saturday from 4 pm', 60, 985, 960, 40, b('#14143c', { align: 'c' })),
  ])]),

  // ── School
  t('certificate', 'Banknote-border certificate', 'School', AL, 'certificate award achievement diploma', () => [P('#ffffff', [
    G('engraved frame', 30, 30, 1694, 1180, ['#1d3557', '#b08d2f']), G('rosette', 1290, 800, 270, 270, ['#1d3557', '#b08d2f']), T('Certificate of effort', 177, 200, 1400, 150, f('Pirata One', '#1d3557', { align: 'c', anim: 'none' })), T('awarded to', 177, 385, 1400, 44, r('#1d3557', { align: 'c', font: 'Cormorant Garamond', bold: true })),
    T('Student name', 177, 470, 1400, 120, { font: 'Caveat', bold: true, fill: '#8a6a14', align: 'c' }), T('for keeping at it when it was hard', 377, 680, 1000, 48, r('#1d3557', { align: 'c', font: 'Cormorant Garamond', bold: true })), S('rect', 220, 990, 460, 3, '#1d3557'), T('Signed', 220, 1005, 460, 34, r('#1d3557', { font: 'Cormorant Garamond', bold: true })),
  ])]),
  t('timetable', 'Crayon timetable', 'School', AL, 'timetable schedule class school week kids', () => [P('#ffffff', [
    T('My week', 90, 60, 1000, 150, f('Caveat', '#2e86ab', { bold: true, lh: 1, anim: 'none' })),
    B([['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'], ['9:00', 'Maths', 'English', 'Maths', 'Science', 'Art'], ['10:30', 'Reading', 'PE', 'Music', 'Maths', 'English'], ['13:00', 'History', 'Science', 'English', 'PE', 'Maths'], ['14:15', 'Art', 'Maths', 'Geography', 'Reading', 'Clubs']], 90, 225, 1574, 560, 44, { font: 'Fredoka', hfill: '#f3a712', hink: '#2b2b2b', ink: '#2b2b2b', line: '#e4572e' }),
    G('crayon town', 0, 800, 1754, 440, ['#e4572e', '#2e86ab', '#f3a712', '#4f9d45', '#8d5a97']),
  ])]),
  t('lesson', 'Microscope lesson', 'School', SL, 'lesson teacher education class slides science', () => [
    P('#12351f', [G('stem cells', 880, -110, 1300, 1300, ['#f7fff0', '#2b6e3f', '#bfe3a0', '#e2476f'], { anim: 'pop' }), T('How plants drink', 90, 300, 760, 170, f('Fredoka', '#e9ffd9', { bold: true, lh: 0.96 })), T('Inside a stem, seen very close up', 94, 860, 700, 44, r('#e9ffd9'))]),
    P('#f7fff0', [G('stem cells', 90, 250, 740, 740, ['#f7fff0', '#2b6e3f', '#bfe3a0', '#e2476f']), T('Follow the water', 90, 70, 1500, 110, f('Fredoka', '#12351f', { bold: true })), T('Roots take it in from the soil\nThe pink tubes carry it up\nLeaves let it out again', 930, 330, 900, 62, b('#12351f', { list: 'num', ps: 0.6 }))]),
    P('#ffd9e3', [T('Try it at home', 90, 70, 1500, 110, f('Fredoka', '#12351f', { bold: true })), G('tulip', 1290, 130, 460, 950, ['#e2476f', '#2b6e3f'], { anim: 'rise' }), T('Stand a white flower in water with food colouring. Draw it tonight, then again tomorrow.', 94, 340, 1040, 62, r('#12351f'))]),
  ]),
  t('worksheet', 'Exercise-book reading log', 'School', A4, 'worksheet reading homework teacher', () => [P('#ffffff', [
    ...Array.from({ length: 25 }, (_, i) => S('rect', 0, 250 + i * 60, 1240, 2, '#a9cdf0')), S('rect', 170, 0, 3, 1754, '#f08a9b'), ...[180, 860, 1560].map((y) => S('ellipse', 55, y, 54, 54, '#dfe5ea')),
    T('Reading log', 210, 78, 940, 120, f('Permanent Marker', '#1f3c88', { anim: 'none', lh: 1 })), ...['What happened in this chapter?', 'Which word was new to you?', 'What do you think comes next?'].map((q, i) => T(q, 210, 316 + i * 480, 960, 46, f('Permanent Marker', '#d6336c', { lh: 1, anim: 'none' }))),
  ])]),

  // ── Personal
  t('planner', 'Bauhaus week planner', 'Personal', A4, 'planner weekly calendar to do printable', () => [P('#f5f2ea', [
    G('quarter tiles', 0, 0, 351, 1754, ['#e63d1f', '#1a4fd6', '#ffc21a', '#111111', '#f5f2ea']), ...['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].flatMap((d, i) => [S('rect', 400, 60 + i * 238, 780, 8, '#111111'), T(d, 400, 84 + i * 238, 500, 44, f('Archivo Black', '#111111', { anim: 'none' })), S('rect', 400, 212 + i * 238, 780, 2, '#b9b4a6')]),
  ])]),

  // ── Logos
  t('badge', 'Linocut bird logo', 'Logos', LO, 'logo bird bicycle repair stamp round badge', () => [P('#f2c230', [G('lino bird', 190, 90, 620, 560, ['#1c1c1c', '#f2c230'], { anim: 'pop' }), T('Wren & Daughter', 50, 700, 900, 92, f('Rye', '#1c1c1c', { align: 'c', lh: 1.1 })), T('Bicycle repair', 50, 830, 900, 50, f('Special Elite', '#1c1c1c', { align: 'c' }))])]),
  t('logo-paw', 'Shaggy-dog logo', 'Logos', LO, 'logo pet dog groomer animal', () => [P('#bfe6f5', [G('shaggy dog', 190, 60, 620, 620, ['#c98b4e', '#8f5a2b', '#1d1411', '#f2758b'], { anim: 'pop' }), T('Good Boy', 60, 710, 880, 150, f('Fredoka', '#2b1a10', { align: 'c', bold: true, lh: 1 })), T('Dog grooming', 60, 875, 880, 46, b('#2b1a10', { align: 'c' }))])]),
  t('logo-key', 'Fingerprint lock logo', 'Logos', LO, 'logo locksmith key home trade security', () => [P('#ffffff', [G('fingerprint', 280, 90, 440, 560, ['#e03616'], { anim: 'wipe' }), T('Latch', 60, 700, 880, 150, f('Unbounded', '#11131a', { align: 'c', bold: true, ls: -0.05, lh: 1 })), T('Locks, day and night', 60, 875, 880, 42, r('#11131a', { align: 'c' }))])]),
];
