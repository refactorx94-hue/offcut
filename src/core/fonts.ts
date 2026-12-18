const files = import.meta.glob('/node_modules/@fontsource/{dela-gothic-one,schibsted-grotesk,anton,fraunces,space-mono,caveat,syne,lora,dm-serif-display,archivo-black,pacifico,oswald,press-start-2p,pirata-one,limelight,abril-fatface,permanent-marker,special-elite,shrikhand,cormorant-garamond,bebas-neue,dotgothic16,rye,fredoka,italiana,bungee,unbounded,monoton}/files/*-latin-{400,700}-normal.woff2', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const FONTS: string[] = ['Schibsted Grotesk', 'Dela Gothic One', 'Archivo Black', 'Anton', 'Oswald', 'Syne', 'Fraunces', 'DM Serif Display', 'Lora', 'Space Mono', 'Caveat', 'Pacifico', 'Press Start 2P', 'Pirata One', 'Limelight', 'Abril Fatface', 'Permanent Marker', 'Special Elite', 'Shrikhand', 'Cormorant Garamond', 'Bebas Neue', 'DotGothic16', 'Rye', 'Fredoka', 'Italiana', 'Bungee', 'Unbounded', 'Monoton'];
const urls: Record<string, Record<string, string>> = {};
for (const [p, u] of Object.entries(files)) {
  const m = p.match(/files\/(.+)-latin-(\d+)-normal/)!;
  const fam = FONTS.find((f) => f.toLowerCase().replace(/ /g, '-') === m[1])!;
  (urls[fam] ??= {})[m[2]] = u;
}
const loading = new Map<string, Promise<void>>();
export const customFonts: string[] = [];

export function loadFont(family: string): Promise<void> {
  if (!loading.has(family)) {
    loading.set(family, Promise.all(Object.entries(urls[family] ?? {}).map(async ([weight, u]) => {
      const f = new FontFace(family, `url(${u})`, { weight });
      document.fonts.add(await f.load());
    })).then(() => {}));
  }
  return loading.get(family)!;
}
export const loadFonts = (fams: Iterable<string>) => Promise.all([...new Set(fams)].map((f) => loadFont(f).catch(() => {})));

export async function addCustomFont(family: string, dataUrl: string) {
  const f = new FontFace(family, `url(${dataUrl})`);
  document.fonts.add(await f.load());
  urls[family] = { 400: dataUrl };
  loading.set(family, Promise.resolve());
  if (!customFonts.includes(family)) customFonts.push(family);
}

const toDataUrl = async (u: string) => {
  if (u.startsWith('data:')) return u;
  const b = await (await fetch(u)).blob();
  return new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(b); });
};
const css = new Map<string, Promise<string>>();
/** @font-face rules with the font data inside, so an exported SVG looks the same anywhere. */
export async function fontCss(fams: Iterable<string>) {
  const out = [...new Set(fams)].map((fam) => {
    if (!css.has(fam)) css.set(fam, Promise.all(Object.entries(urls[fam] ?? {}).map(async ([w, u]) =>
      `@font-face{font-family:"${fam.replace(/["\\<>]/g, '')}";font-weight:${w};src:url(${await toDataUrl(u)})}`)).then((a) => a.join('')));
    return css.get(fam)!;
  });
  return (await Promise.all(out)).join('');
}
