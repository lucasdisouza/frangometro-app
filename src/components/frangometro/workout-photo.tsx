import { useEffect, useRef, useState } from 'react';
import { Camera, Download, Image as ImageIcon, Share2, Type, Hash, Smile } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from './electric-parts';
import { useComplete } from './complete-state';
import { workingVolume, type Workout } from './complete-data';
import { shareFormats, workoutAchievements } from './workout-sharing-rules';
import { suppliedRaelImages } from './rael-images';
import { describeError, exportCanvas, loadLocalImage, loadPhotoFile, saveBlob } from './workout-photo-export';

import { setWorkoutCover, shrinkToCover, useWorkoutCover } from './workout-cover';
import { storagePrefix } from './local-state';

// O "modelo" da imagem (formato, Rael, frase, números, zoom) fica guardado neste aparelho por treino,
// para abrir de novo no histórico e baixar outra vez. Nada é enviado.
const MODEL_KEY = storagePrefix + 'workout-photo-models';
const MODEL_MAX = 40;
type Model = { format?: string; pose?: string; raelPos?: { x: number; y: number }; raelSize?: number; text?: string; mets?: { dur: boolean; vol: boolean; ser: boolean; rec: boolean }; zoom?: number; pan?: { x: number; y: number } };
function readModels(): Record<string, Model> { try { const v = JSON.parse(localStorage.getItem(MODEL_KEY) ?? '{}'); return v && typeof v === 'object' ? v as Record<string, Model> : {}; } catch { return {}; } }
export function readModel(id: string): Model { return readModels()[id] ?? {}; }
export function saveModel(id: string, model: Model) {
  const all = readModels(); delete all[id]; all[id] = model;
  for (const old of Object.keys(all).slice(0, Math.max(0, Object.keys(all).length - MODEL_MAX))) delete all[old];
  try { localStorage.setItem(MODEL_KEY, JSON.stringify(all)); } catch { /* sem armazenamento */ }
}

// Foto do treino: foto + Rael + frase + números, em formato feed (4:5, 1:1) ou story (9:16).
// Tudo acontece no aparelho; nada é enviado. A pessoa compartilha quando quiser.
const poses = [
  ['comemorando-com-confete', 'Festa'], ['biceps', 'Bíceps'], ['levantando-halter', 'Halter'],
  ['galo-alfa', 'Galo alfa'], ['correndo', 'Correndo'], ['cansado', 'Cansado'], ['', 'Sem Rael'],
] as const;
const phrases = [
  'Treinei. O sofá ficou ofendido.', 'Hoje o frango virou galo.', 'Suor é só gordura chorando.',
  'Treino feito, fome liberada.', 'Pintinho de ontem, galo de hoje.', 'Minha única meta: voltar amanhã.',
  'Pesou? Levantei mesmo assim.', 'O boné do Rael aprova.',
];
const labels = { '4:5': 'Feed 4:5', '1:1': 'Feed 1:1', '9:16': 'Story 9:16' } as const;
type Fmt = keyof typeof shareFormats;
type Tab = 'foto' | 'rael' | 'texto' | 'numeros';
type Mets = { dur: boolean; vol: boolean; ser: boolean; rec: boolean };

export function WorkoutPhoto({ workout, label = 'Foto do treino', open: forced, onClose }: { workout: Workout; label?: string; open?: boolean; onClose?: () => void }) {
  const [own, setOwn] = useState(false);
  const controlled = forced !== undefined;
  const open = controlled ? forced : own;
  const close = () => { setOwn(false); onClose?.(); };
  return <>
    {!controlled && <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => setOwn(true)}><Camera />{label}</Button>}
    <Sheet title="Foto do treino" open={open} close={close} className="workout-photo-sheet">{open && <Editor workout={workout} />}</Sheet>
  </>;
}

function Editor({ workout }: { workout: Workout }) {
  const c = useComplete();
  const canvas = useRef<HTMLCanvasElement>(null);
  const saved = useRef<Model>(readModel(workout.id)).current;
  const [format, setFormat] = useState<Fmt>((saved.format && saved.format in shareFormats ? saved.format : '4:5') as Fmt);
  const [tab, setTab] = useState<Tab>('foto');
  const [photo, setPhoto] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(saved.zoom ?? 1);
  const [pan, setPan] = useState(saved.pan ?? { x: 0, y: 0 });
  const [pose, setPose] = useState<string>(saved.pose ?? 'levantando-halter');
  const [raelPos, setRaelPos] = useState(saved.raelPos ?? { x: .78, y: .62 });
  const [raelSize, setRaelSize] = useState(saved.raelSize ?? .3);
  const [text, setText] = useState(saved.text ?? phrases[0] ?? '');
  const [mets, setMets] = useState<Mets>(saved.mets ?? { dur: true, vol: true, ser: true, rec: true });
  const [raelImg, setRaelImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const records = workoutAchievements(workout, c.history, c.customExercises);
  // A foto escolhida vira o destaque deste treino (card e detalhe).
  const cover = useWorkoutCover(workout.id);
  const fromCover = useRef(false);
  // Reabrindo depois de salvo: a foto guardada do treino volta como fundo, com o mesmo modelo.
  useEffect(() => {
    if (photo || !cover) return;
    let off = false;
    loadLocalImage(cover).then(im => { if (!off) { fromCover.current = true; setPhoto(im); } }).catch(() => undefined);
    return () => { off = true; };
  }, [cover, photo]);
  useEffect(() => { if (photo && !fromCover.current) setWorkoutCover(workout.id, shrinkToCover(photo)); fromCover.current = false; }, [photo, workout.id]);
  useEffect(() => { saveModel(workout.id, { format, pose, raelPos, raelSize, text, mets, zoom, pan }); }, [workout.id, format, pose, raelPos, raelSize, text, mets, zoom, pan]);

  useEffect(() => {
    let off = false;
    const src = pose ? suppliedRaelImages[pose as keyof typeof suppliedRaelImages] : '';
    if (!src) { setRaelImg(null); return; }
    setNotice('');
    loadLocalImage(src).then(im => { if (!off) setRaelImg(im); }).catch(() => { if (!off) { setRaelImg(null); setNotice('O Rael não carregou. A foto sai sem ele.'); } });
    return () => { off = true; };
  }, [pose]);

  useEffect(() => {
    const el = canvas.current; if (!el) return;
    const g = el.getContext('2d'); if (!g) return;
    const { width: W, height: H } = shareFormats[format];
    el.width = W; el.height = H;
    if (!g.roundRect) g.roundRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) { this.rect(x, y, w, h); } as never;
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    // fundo: foto (cobrindo, com zoom e arraste) ou amarelo de marca
    if (photo) {
      const pw0 = 'naturalWidth' in photo ? photo.naturalWidth : photo.width, ph0 = 'naturalHeight' in photo ? photo.naturalHeight : photo.height;
      const s = Math.max(W / pw0, H / ph0) * zoom, dw = pw0 * s, dh = ph0 * s;
      const mx = Math.max(0, (dw - W) / 2), my = Math.max(0, (dh - H) / 2);
      g.drawImage(photo, (W - dw) / 2 + Math.max(-1, Math.min(1, pan.x)) * mx, (H - dh) / 2 + Math.max(-1, Math.min(1, pan.y)) * my, dw, dh);
    } else { g.fillStyle = '#F6E58D'; g.fillRect(0, 0, W, H); }
    const dark = !!photo;
    const top = format === '9:16' ? 230 : 70, bottom = format === '9:16' ? 300 : 70;
    if (dark) {
      const sh = g.createLinearGradient(0, H * .35, 0, H); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.86)'); g.fillStyle = sh; g.fillRect(0, H * .35, W, H * .65);
      const th = g.createLinearGradient(0, 0, 0, 300); th.addColorStop(0, 'rgba(0,0,0,.55)'); th.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = th; g.fillRect(0, 0, W, 300);
    }
    const ink = dark ? '#ffffff' : '#0a0a0a', accent = dark ? '#F6E58D' : '#0a0a0a';
    // topo: marca e data
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#F6E58D'; const pw = 330, ph = 64; g.beginPath(); g.roundRect(56, top - 8, pw, ph, 32); g.fill();
    g.fillStyle = '#0a0a0a'; g.font = `900 34px ${font}`; g.fillText('FRANGÔMETRO', 56 + 28, top + 36);
    g.fillStyle = ink; g.textAlign = 'right'; g.font = `700 34px ${font}`; g.fillText(new Date(workout.start).toLocaleDateString('pt-BR'), W - 56, top + 36);
    g.textAlign = 'left';
    // blocos de baixo para cima
    let y = H - bottom;
    const maxW = W - 112;
    const lines = (t: string, size: number, max: number) => {
      g.font = `800 ${size}px ${font}`; const out: string[] = []; let cur = '';
      for (const w of t.split(/\s+/)) { const n = cur ? `${cur} ${w}` : w; if (g.measureText(n).width > max && cur) { out.push(cur); cur = w; } else cur = n; }
      if (cur) out.push(cur); return out;
    };
    const msg = text.trim();
    if (msg) {
      const ls = lines(`“${msg}”`, 50, maxW * (raelImg ? .68 : 1)).slice(0, 4);
      g.fillStyle = ink; g.font = `800 50px ${font}`;
      for (let i = ls.length - 1; i >= 0; i--) { g.fillText(ls[i] ?? '', 56, y); y -= 62; }
      y -= 14;
    }
    const items: [string, string][] = [];
    const dur = Math.round(((workout.end ?? workout.start) - workout.start) / 60000);
    if (mets.dur) items.push(['DURAÇÃO', `${dur} min`]);
    if (mets.vol) items.push(['VOLUME', `${workingVolume(workout.exercises).toLocaleString('pt-BR')} kg`]);
    if (mets.ser) items.push(['SÉRIES', String(workout.exercises.reduce((n, e) => n + e.sets.filter(s => s.done && s.type !== 'W').length, 0))]);
    if (mets.rec && records.length) items.push(['RECORDES', String(records.length)]);
    if (items.length) {
      const cols = Math.min(items.length, 4), gap = 16, cw = (maxW - gap * (cols - 1)) / cols, chh = 130;
      y -= chh;
      items.forEach(([k, v], i) => {
        const x = 56 + i * (cw + gap);
        g.fillStyle = dark ? 'rgba(10,10,10,.72)' : '#0a0a0a'; g.beginPath(); g.roundRect(x, y, cw, chh, 26); g.fill();
        g.fillStyle = 'rgba(255,255,255,.7)'; g.font = `800 24px ${font}`; g.fillText(k, x + 20, y + 40);
        g.fillStyle = '#F6E58D'; let fs = 46; g.font = `900 ${fs}px ${font}`; while (g.measureText(v).width > cw - 36 && fs > 24) { fs -= 2; g.font = `900 ${fs}px ${font}`; }
        g.fillText(v, x + 20, y + 98);
      });
      y -= 40;
    }
    g.fillStyle = ink; const nl = lines(workout.name.toUpperCase(), 84, maxW).slice(0, 2);
    g.font = `900 84px ${font}`;
    for (let i = nl.length - 1; i >= 0; i--) { g.fillText(nl[i] ?? '', 56, y); y -= 92; }
    void accent;
    // Rael por cima de tudo, na posição escolhida
    if (raelImg) {
      const size = W * raelSize;
      g.drawImage(raelImg, raelPos.x * W - size / 2, raelPos.y * H - size / 2, size, size);
    }
  }, [format, photo, zoom, pan, pose, raelImg, raelPos, raelSize, text, mets, workout, records.length]);

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    loadPhotoFile(f).then(im => { setPhoto(im); setZoom(1); setPan({ x: 0, y: 0 }); setError(''); }).catch(() => setError('Não consegui abrir essa foto. Tente tirar de novo ou escolha outra.'));
    e.target.value = '';
  }
  function onDown(e: React.PointerEvent<HTMLCanvasElement>) { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }
  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drag.current) return;
    const r = e.currentTarget.getBoundingClientRect(), dx = (e.clientX - drag.current.x) / r.width, dy = (e.clientY - drag.current.y) / r.height;
    drag.current = { x: e.clientX, y: e.clientY };
    if (tab === 'rael') setRaelPos(p => ({ x: Math.max(.1, Math.min(.9, p.x + dx)), y: Math.max(.1, Math.min(.95, p.y + dy)) }));
    else if (tab === 'foto' && photo) setPan(p => ({ x: p.x - dx * 4, y: p.y - dy * 4 }));
  }
  function onUp() { drag.current = null; }
  async function out(share: boolean) {
    setBusy(true); setError('');
    try {
      const el = canvas.current; if (!el) throw new Error('canvas');
      const blob = await exportCanvas(el);
      const name = `frangometro-treino-${format.replace(':', 'x')}.jpg`;
      const file = new File([blob], name, { type: 'image/jpeg' });
      if (share && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; } }
      saveBlob(blob, name);
    } catch (e) { console.error('foto-treino', e); setError(describeError(e)); } finally { setBusy(false); }
  }
  const tabs: [Tab, string, React.ReactNode][] = [['foto', 'Foto', <ImageIcon key="f" />], ['rael', 'Rael', <Smile key="r" />], ['texto', 'Frase', <Type key="t" />], ['numeros', 'Números', <Hash key="n" />]];
  const ratio = shareFormats[format].width / shareFormats[format].height;
  return <div className="wp">
    <div className="wp-stage"><canvas ref={canvas} className="wp-canvas" style={{ aspectRatio: String(ratio) }} aria-label={`Prévia da imagem em ${labels[format]}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} /></div>
    <div className="wp-formats" role="radiogroup" aria-label="Formato">{(Object.keys(shareFormats) as Fmt[]).map(f => <button key={f} type="button" role="radio" aria-checked={f === format} data-active={f === format} onClick={() => setFormat(f)}>{labels[f]}</button>)}</div>
    <div className="wp-tabs" role="tablist">{tabs.map(([k, n, i]) => <button key={k} type="button" role="tab" aria-selected={tab === k} data-active={tab === k} onClick={() => setTab(k)}>{i}<span>{n}</span></button>)}</div>
    <div className="wp-panel">
      {tab === 'foto' && <><label className="wp-pick"><Camera />{photo ? 'Trocar foto' : 'Tirar ou escolher foto'}<input type="file" accept="image/*" onChange={onPickFile} /></label>{photo ? <label className="wp-range">Zoom<input type="range" min="1" max="3" step=".05" value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label> : <p className="wp-hint">Sem foto, fica o fundo amarelo. Com foto, arraste a prévia para enquadrar. Ela também vira o destaque do treino.</p>}</>}
      {tab === 'rael' && <><div className="wp-chips">{poses.map(([k, n]) => <button key={k || 'none'} type="button" data-active={pose === k} onClick={() => setPose(k)}>{n}</button>)}</div><label className="wp-range">Tamanho (arraste o Rael)<input type="range" min=".18" max=".5" step=".01" value={raelSize} onChange={e => setRaelSize(Number(e.target.value))} /></label></>}
      {tab === 'texto' && <><input className="wp-text" aria-label="Frase da foto" maxLength={90} value={text} placeholder="Escreva sua frase" onChange={e => setText(e.target.value)} /><div className="wp-chips"><button type="button" onClick={() => setText(phrases[Math.floor(Math.random() * phrases.length)] ?? '')}>Outra frase do Rael</button><button type="button" onClick={() => setText('')}>Sem frase</button></div></>}
      {tab === 'numeros' && <div className="wp-chips">{([['dur', 'Duração'], ['vol', 'Volume'], ['ser', 'Séries'], ['rec', `Recordes (${records.length})`]] as [keyof Mets, string][]).map(([k, n]) => <button key={k} type="button" aria-pressed={mets[k]} data-active={mets[k]} onClick={() => setMets({ ...mets, [k]: !mets[k] })}>{n}</button>)}</div>}
    </div>
    {notice && !error && <p className="wp-hint">{notice}</p>}
    {error && <p role="alert" className="wp-error">{error}</p>}
    <div className="wp-actions"><Button variant="tool" size="touch" className="e-outline e-wide" disabled={busy} onClick={() => out(false)}><Download />Baixar</Button><Button variant="app" size="touch" className="e-wide" disabled={busy} onClick={() => out(true)}><Share2 />Postar foto</Button></div>
  </div>;
}
