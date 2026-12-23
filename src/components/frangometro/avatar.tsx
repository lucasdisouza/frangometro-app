import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet } from './electric-parts';
import { uploadAvatarPhoto } from './frangada-photo';
import { updateSocialAvatar } from '@/lib/social.functions';

// Foto de perfil pessoal: fica neste aparelho e, com perfil social ativo,
// sincroniza pra amigos e pra granja verem (bucket privado, URL assinada).
// Sem social, nada sobe. Fora das chaves que exportam.
const KEY = 'frangometro:avatar';
const EVENT = 'frango-avatar';
export function readAvatar(): string { try { return localStorage.getItem(KEY) ?? ''; } catch { return ''; } }
export function writeAvatar(v: string) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* storage blocked */ } window.dispatchEvent(new Event(EVENT)); }
export function useAvatar() {
  const [url, setUrl] = useState('');
  useEffect(() => { const u = () => setUrl(readAvatar()); u(); window.addEventListener(EVENT, u); window.addEventListener('storage', u); return () => { window.removeEventListener(EVENT, u); window.removeEventListener('storage', u); }; }, []);
  return url;
}
const SIZE = 320;
function load(src: string) { return new Promise<HTMLImageElement>((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('img')); im.src = src; }); }

export function ProfilePhotoButton({ fallback, size = 84 }: { fallback: string; size?: number }) {
  const url = useAvatar();
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="avatar-button" aria-label="Trocar foto de perfil" onClick={() => setOpen(true)}>
      <img src={url || fallback} alt={url ? 'Sua foto de perfil' : 'Rael'} width={size} height={size} draggable={false} className={url ? 'avatar-photo' : undefined} />
      <span className="avatar-badge" aria-hidden="true"><Camera /></span>
    </button>
    <Sheet title="Foto de perfil" open={open} close={() => setOpen(false)} className="avatar-sheet">{open && <Editor fallback={fallback} done={() => setOpen(false)} />}</Sheet>
  </>;
}

function Editor({ fallback, done }: { fallback: string; done: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = readAvatar();
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const drag = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => { if (current && !img) load(current).then(setImg).catch(() => undefined); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const el = canvas.current; if (!el) return; const g = el.getContext('2d'); if (!g) return;
    el.width = SIZE; el.height = SIZE; g.fillStyle = '#F6E58D'; g.fillRect(0, 0, SIZE, SIZE);
    if (!img) { load(fallback).then(r => { const s = SIZE * .9; g.drawImage(r, (SIZE - s) / 2, (SIZE - s) / 2, s, s); }).catch(() => undefined); return; }
    const s = Math.max(SIZE / img.width, SIZE / img.height) * zoom, dw = img.width * s, dh = img.height * s;
    const mx = Math.max(0, (dw - SIZE) / 2), my = Math.max(0, (dh - SIZE) / 2);
    g.drawImage(img, (SIZE - dw) / 2 + Math.max(-1, Math.min(1, pan.x)) * mx, (SIZE - dh) / 2 + Math.max(-1, Math.min(1, pan.y)) * my, dw, dh);
  }, [img, zoom, pan, fallback]);
  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    if (!f.type.startsWith('image/')) { setError('Escolha uma imagem.'); return; }
    if (f.size > 15 * 1024 * 1024) { setError('Foto muito grande. Use uma com até 15 MB.'); return; }
    const u = URL.createObjectURL(f);
    load(u).then(im => { setImg(im); setZoom(1); setPan({ x: 0, y: 0 }); setError(''); }).catch(() => setError('Não consegui abrir essa foto.')).finally(() => setTimeout(() => URL.revokeObjectURL(u), 5000));
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drag.current || !img) return; const r = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - drag.current.x) / r.width, dy = (e.clientY - drag.current.y) / r.height; drag.current = { x: e.clientX, y: e.clientY };
    setPan(p => ({ x: p.x - dx * 4, y: p.y - dy * 4 }));
  }
  async function syncSocial(dataUrl: string | null): Promise<boolean> {
    // Foto única Perfil = Granja. Sem perfil social (ou sem internet),
    // fica local e sobe na próxima abertura da Granja — mas nunca em
    // silêncio: quem salvou fica sabendo.
    try {
      const path = dataUrl ? await uploadAvatarPhoto(dataUrl) : null;
      await updateSocialAvatar({ data: { avatarPath: path } });
      return true;
    } catch { return false; }
  }
  async function save() {
    const el = canvas.current; if (!el || !img) return;
    try {
      const dataUrl = el.toDataURL('image/jpeg', .85);
      writeAvatar(dataUrl);
      if (await syncSocial(dataUrl)) done();
      else setError('Foto salva neste aparelho. Ela sobe pra Granja na próxima abertura dela (confere a internet e o perfil social ativo).');
    } catch { setError('Não consegui guardar a foto neste aparelho.'); }
  }
  return <div className="avatar-editor">
    <div className="avatar-stage"><canvas ref={canvas} className="avatar-canvas" aria-label="Prévia da foto de perfil" onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} /></div>
    <p className="wp-hint">{img ? 'Arraste para enquadrar.' : 'Hoje é o Rael. Escolha uma foto sua se quiser.'}</p>
    {img && <label className="wp-range">Zoom<input type="range" min="1" max="3" step=".05" value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>}
    <label className="wp-pick"><Camera />{img ? 'Trocar foto' : 'Tirar ou escolher foto'}<input type="file" accept="image/*" onChange={pick} /></label>
    {error && <p role="alert" className="wp-error">{error}</p>}
    <p className="wp-hint">É a mesma foto do Perfil e da Granja: trocou aqui ou lá, muda nos dois. Com perfil social ativo, amigos e sua granja veem essa foto. Sem social, fica só neste aparelho.</p>
    <div className="wp-actions">
      <Button variant="tool" size="touch" className="e-outline e-wide" disabled={!current} onClick={() => { writeAvatar(''); void syncSocial(null).then(ok => { if (ok) done(); else setError('Foto tirada deste aparelho. Na Granja ela sai na próxima abertura dela.'); }); }}><Trash2 />Usar o Rael</Button>
      <Button variant="app" size="touch" className="e-wide" disabled={!img} onClick={() => void save()}>Salvar foto</Button>
    </div>
  </div>;
}
