import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Music, Play, Trash2 } from 'lucide-react';
import { loadMedia, mediaUrl } from '../core/media';
import { commit, importImages, placeAsset, useStore } from './store';
import { Slide } from './ui';

/** A playable address for a stored video or sound, once it has loaded. */
export function useMedia(id?: string) {
  const [url, setUrl] = useState(id && mediaUrl(id));
  useEffect(() => { let on = true; setUrl(id && mediaUrl(id)); if (id) void loadMedia([id]).then(() => on && setUrl(mediaUrl(id))); return () => { on = false; }; }, [id]);
  return url;
}
export function Media() {
  const r = useRef<HTMLInputElement>(null), m = useRef<HTMLInputElement>(null), assets = useStore((s) => s.assets), doc = useStore((s) => s.doc)!;
  const list = [...assets.values()].sort((a, b) => b.added - a.added), track = doc.music, url = useMedia(track?.id);
  const take = (e: React.ChangeEvent<HTMLInputElement>) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void importImages(f, true); };
  return <><h2>Media</h2><button className="main-btn" onClick={() => r.current!.click()}><ImagePlus size={17} /> Add photos or video</button>
    <input ref={r} type="file" hidden multiple accept="image/*,video/*" aria-label="Photos or video" onChange={take} />
    <p className="sub">{list.length ? 'Click to place, or drag onto the page or into a photo frame.' : 'JPG, PNG, WebP, SVG, MP4 or WebM. You can also drop or paste files straight onto the page. They stay on this device.'}</p>
    <h3>Music</h3>
    {track ? <div className="stack"><div className="track"><Music size={16} /><span>{track.name}</span><button className="icon" aria-label="Remove music" onClick={() => commit({ ...doc, music: undefined })}><Trash2 size={15} /></button></div>
      {url ? <audio controls src={url} aria-label="Listen to the track" /> : <p className="sub">This track isn’t on this device any more. Add it again to hear it.</p>}
      <Slide label="Volume" min={0} max={1} step={0.05} value={track.vol} show={`${Math.round(track.vol * 100)}%`} onChange={(vol) => commit({ ...doc, music: { ...track, vol } }, 'vol')} />
      <Slide label="Start from" min={0} max={180} value={track.from} show={`${track.from} s`} onChange={(from) => commit({ ...doc, music: { ...track, from } }, 'from')} /></div>
      : <><p className="sub">One track that plays under the whole design, in Present and in video exports.</p><button className="line-btn" onClick={() => m.current!.click()}><Music size={15} /> Add a track</button></>}
    <input ref={m} type="file" hidden accept="audio/*" aria-label="Music" onChange={take} />
    {list.length > 0 && <><h3>On this device</h3><div className="masonry">{list.map((a) => <button key={a.id} className="tile" draggable onDragStart={(e) => e.dataTransfer.setData('offcut/asset', a.id)} onClick={() => placeAsset(a)}><img src={a.url} alt={a.name} loading="lazy" />{a.clip && <span><Play size={12} /> {Math.round(a.clip.dur)} s video</span>}</button>)}</div></>}</>;
}
