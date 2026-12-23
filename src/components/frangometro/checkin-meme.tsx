import { useEffect, useRef, useState } from 'react';
import { Camera, Download, Laugh, Share2, Shuffle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from './electric-parts';
import { suppliedRaelImages } from './rael-images';
import { describeError, exportCanvas, loadLocalImage, loadPhotoFile, saveBlob } from './workout-photo-export';
import {
  MEME_POSES, MEME_REACTIONS, MEME_TEMPLATES, defaultTemplate, memeCaption,
  memeContextLine, memeTemplate, nextPhrase, pickPhrase, type MemeContext,
} from './meme-rules';

// Meme do check-in: template + Rael + frase + selo de reação, foto opcional da pessoa.
// Tudo no aparelho; compartilhar é ação explícita. Sem peso, carga ou localização.
const FORMATS = { '4:5': { width: 1080, height: 1350, label: 'Feed 4:5' }, '9:16': { width: 1080, height: 1920, label: 'Story 9:16' } } as const;
type Fmt = keyof typeof FORMATS;

export function CheckinMeme({ context, seed }: { context: MemeContext; seed: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button variant="tool" size="touch" onClick={() => setOpen(true)}><Laugh />Fazer meme do check-in</Button>
    <Sheet title="Meme do check-in" open={open} close={() => setOpen(false)} className="workout-photo-sheet">
      {open && <Editor context={context} seed={seed} />}
    </Sheet>
  </>;
}

function Editor({ context, seed }: { context: MemeContext; seed: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [format, setFormat] = useState<Fmt>('4:5');
  const [templateId, setTemplateId] = useState(defaultTemplate(context.kind));
  const template = memeTemplate(templateId);
  const [pose, setPose] = useState(template.pose);
  const [phrase, setPhrase] = useState(() => pickPhrase(context.kind, seed));
  const [reaction, setReaction] = useState<string>('sofa-chorou');
  const [photo, setPhoto] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [raelImg, setRaelImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let off = false;
    const src = pose ? suppliedRaelImages[pose as keyof typeof suppliedRaelImages] : '';
    if (!src) { setRaelImg(null); return; }
    loadLocalImage(src).then(im => { if (!off) setRaelImg(im); }).catch(() => { if (!off) setRaelImg(null); });
    return () => { off = true; };
  }, [pose]);

  useEffect(() => {
    const el = canvas.current; if (!el) return;
    const g = el.getContext('2d'); if (!g) return;
    const { width: W, height: H } = FORMATS[format];
    el.width = W; el.height = H;
    if (!g.roundRect) g.roundRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) { this.rect(x, y, w, h); } as never;
    const font = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    const dark = !!photo || template.layout === 'provocacao';
    if (photo) {
      const pw = 'naturalWidth' in photo ? photo.naturalWidth : photo.width;
      const ph = 'naturalHeight' in photo ? photo.naturalHeight : photo.height;
      const s = Math.max(W / pw, H / ph), dw = pw * s, dh = ph * s;
      g.drawImage(photo, (W - dw) / 2, (H - dh) / 2, dw, dh);
      const sh = g.createLinearGradient(0, H * .3, 0, H);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.88)');
      g.fillStyle = sh; g.fillRect(0, H * .3, W, H * .7);
    } else { g.fillStyle = template.bg; g.fillRect(0, 0, W, H); }
    const ink = photo ? '#ffffff' : template.ink;
    const top = format === '9:16' ? 210 : 64;
    const bottom = format === '9:16' ? 280 : 64;
    const wrap = (t: string, size: number, max: number, weight = 900) => {
      g.font = `${weight} ${size}px ${font}`; const out: string[] = []; let cur = '';
      for (const w of t.split(/\s+/)) { const n = cur ? `${cur} ${w}` : w; if (g.measureText(n).width > max && cur) { out.push(cur); cur = w; } else cur = n; }
      if (cur) out.push(cur); return out;
    };
    // marca
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#F6E58D'; g.beginPath(); g.roundRect(56, top - 8, 330, 64, 32); g.fill();
    g.fillStyle = '#0a0a0a'; g.font = `900 34px ${font}`; g.fillText('FRANGÔMETRO', 84, top + 36);
    // Rael grande no meio (atrás da frase de baixo, acima do fundo)
    if (raelImg) {
      const size = W * (template.layout === 'balao' ? .52 : .62);
      const cy = template.layout === 'topo' ? H * .58 : template.layout === 'balao' ? H * .62 : H * .42;
      g.drawImage(raelImg, W / 2 - size / 2, cy - size / 2, size, size);
    }
    // frase
    const msg = phrase.trim();
    if (msg) {
      const size = template.layout === 'provocacao' ? 92 : 76;
      const ls = wrap(msg.toUpperCase(), size, W - 112).slice(0, 4);
      g.textAlign = 'center';
      if (template.layout === 'balao' && !photo) {
        const bh = ls.length * (size + 14) + 56;
        g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(72, top + 110, W - 144, bh, 44); g.fill();
        g.beginPath(); g.moveTo(W / 2 - 30, top + 110 + bh - 4); g.lineTo(W / 2 + 46, top + 110 + bh - 4); g.lineTo(W / 2 + 6, top + 110 + bh + 64); g.closePath(); g.fill();
        g.fillStyle = '#0a0a0a'; g.font = `900 ${size}px ${font}`;
        ls.forEach((l, i) => g.fillText(l, W / 2, top + 110 + 44 + (i + 1) * (size + 8) - 14));
      } else {
        const startY = template.layout === 'topo' ? top + 190 : H - bottom - 150 - (ls.length - 1) * (size + 14);
        g.font = `900 ${size}px ${font}`;
        ls.forEach((l, i) => {
          const y = startY + i * (size + 14);
          if (dark) { g.lineWidth = 14; g.strokeStyle = 'rgba(0,0,0,.85)'; g.strokeText(l, W / 2, y); }
          g.fillStyle = ink; g.fillText(l, W / 2, y);
        });
      }
    }
    // selo de reação, tortinho como carimbo
    const label = MEME_REACTIONS.find(r => r.id === reaction)?.label;
    if (label) {
      g.save();
      g.translate(W - 250, top + 150); g.rotate(-.14);
      g.font = `900 44px ${font}`;
      const tw = g.measureText(label.toUpperCase()).width + 64;
      g.fillStyle = '#0a0a0a'; g.beginPath(); g.roundRect(-tw / 2, -46, tw, 84, 42); g.fill();
      g.fillStyle = '#F6E58D'; g.textAlign = 'center';
      g.fillText(label.toUpperCase(), 0, 14);
      g.restore();
    }
    // contexto do check-in
    g.textAlign = 'center'; g.fillStyle = ink; g.globalAlpha = .85;
    g.font = `700 34px ${font}`;
    wrap(memeContextLine(context), 34, W - 112, 700).slice(0, 2)
      .forEach((l, i, a) => g.fillText(l, W / 2, H - bottom + 8 - (a.length - 1 - i) * 44));
    g.globalAlpha = 1;
  }, [format, template, pose, raelImg, phrase, reaction, photo, context]);

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    loadPhotoFile(f).then(im => { setPhoto(im); setError(''); })
      .catch(() => setError('Não consegui abrir essa foto. Tente outra.'));
    e.target.value = '';
  }
  async function out(share: boolean) {
    setBusy(true); setError('');
    try {
      const el = canvas.current; if (!el) throw new Error('canvas');
      const blob = await exportCanvas(el);
      const name = `frangometro-meme-${format.replace(':', 'x')}.jpg`;
      const file = new File([blob], name, { type: 'image/jpeg' });
      const text = memeCaption(context, phrase, MEME_REACTIONS.find(r => r.id === reaction)?.label);
      if (share && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], text }); return; }
        catch (e) { if ((e as Error).name === 'AbortError') return; }
      }
      saveBlob(blob, name);
    } catch (e) { console.error('meme-checkin', e); setError(describeError(e)); }
    finally { setBusy(false); }
  }
  const ratio = FORMATS[format].width / FORMATS[format].height;
  return <div className="wp">
    <div className="wp-stage"><canvas ref={canvas} className="wp-canvas" style={{ aspectRatio: String(ratio) }}
      aria-label={`Prévia do meme em ${FORMATS[format].label}`} /></div>
    <div className="wp-formats" role="radiogroup" aria-label="Formato">
      {(Object.keys(FORMATS) as Fmt[]).map(f => <button key={f} type="button" role="radio" aria-checked={f === format}
        data-active={f === format} onClick={() => setFormat(f)}>{FORMATS[f].label}</button>)}
      <label className="wp-pick"><Camera />{photo ? 'Trocar foto' : 'Minha foto'}
        <input type="file" accept="image/*" onChange={onPickFile} /></label>
    </div>
    <div className="wp-chips" role="radiogroup" aria-label="Template">
      {MEME_TEMPLATES.map(t => <button key={t.id} type="button" role="radio" aria-checked={t.id === templateId}
        data-active={t.id === templateId}
        onClick={() => { setTemplateId(t.id); setPose(t.pose); }}>{t.label}</button>)}
    </div>
    <input className="wp-text" maxLength={90} value={phrase} aria-label="Frase do meme"
      placeholder="Escreva sua frase" onChange={e => setPhrase(e.target.value)} />
    <div className="wp-chips">
      <button type="button" onClick={() => setPhrase(nextPhrase(context.kind, phrase))}><Shuffle />Outra frase do Rael</button>
      {MEME_REACTIONS.map(r => <button key={r.id} type="button" aria-pressed={reaction === r.id}
        data-active={reaction === r.id} onClick={() => setReaction(reaction === r.id ? '' : r.id)}>{r.label}</button>)}
    </div>
    <div className="wp-chips" role="radiogroup" aria-label="Pose do Rael">
      {MEME_POSES.map(([k, n]) => <button key={k || 'none'} type="button" role="radio" aria-checked={pose === k}
        data-active={pose === k} onClick={() => setPose(k)}>{n}</button>)}
    </div>
    {photo && <div className="wp-chips"><button type="button" onClick={() => setPhoto(null)}>Tirar minha foto</button></div>}
    {error && <p role="alert" className="wp-error">{error}</p>}
    <div className="wp-actions">
      <Button variant="tool" size="touch" className="e-outline e-wide" disabled={busy} onClick={() => out(false)}><Download />Baixar</Button>
      <Button variant="app" size="touch" className="e-wide" disabled={busy} onClick={() => out(true)}><Share2 />Compartilhar meme</Button>
    </div>
    <Button variant="tool" size="touch" className="e-wide e-outline"
      onClick={() => void navigator.clipboard?.writeText(
        memeCaption(context, phrase, MEME_REACTIONS.find(r => r.id === reaction)?.label))
        .then(() => setCopied(true))}>
      {copied ? 'Legenda copiada' : 'Copiar legenda'}
    </Button>
  </div>;
}
