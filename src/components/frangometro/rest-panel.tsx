import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronDown, GripVertical, Timer } from 'lucide-react';

// Cartão de descanso flutuante e compacto (como o do Hevy): progresso, tempo, −15, +15 e Pular.
// Dá para arrastar para qualquer lugar e minimizar; posição e estado ficam salvos neste aparelho e nunca saem da tela.
const POS_KEY = 'frangometro:rest-pos';
const MIN_KEY = 'frangometro:rest-min';
type Pos = { x: number; y: number };
const read = <T,>(key: string, fallback: T): T => { try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } };
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* sem armazenamento */ } };
export const clampPos = (p: Pos, w: number, h: number, vw: number, vh: number): Pos => ({ x: Math.min(Math.max(p.x, 4), Math.max(4, vw - w - 4)), y: Math.min(Math.max(p.y, 48), Math.max(48, vh - h - 4)) });

export const lateText = (since: number, now = Date.now()) => { const sec = Math.max(0, Math.round((now - since) / 1000)); return sec < 60 ? `${Math.max(5, sec)} s` : `${Math.round(sec / 60)} min`; };

type Props = { seconds: number; total: number; late: number; pushNote: string; pushAction?: { label: string; onClick: () => void } | undefined; onAdjust: (deltaSeconds: number) => void; onSkip: () => void; onDismissLate: () => void };
export function RestPanel({ seconds, total, late, pushNote, pushAction, onAdjust, onSkip, onDismissLate }: Props) {
  const ref = useRef<HTMLElement | null>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const [mini, setMini] = useState(false);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  useEffect(() => { setPos(read<Pos | null>(POS_KEY, null)); setMini(read(MIN_KEY, false)); }, []);
  const fit = () => { const el = ref.current; if (!el) return; setPos(p => { if (!p) return p; const r = el.getBoundingClientRect(); return clampPos(p, r.width, r.height, window.innerWidth, window.innerHeight); }); };
  useLayoutEffect(fit, [mini, seconds > 0, late > 0]);
  useEffect(() => { window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, []);
  const active = seconds > 0;
  if (!active && !late) return null;
  const down = (e: RPointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const r = e.currentTarget.getBoundingClientRect();
    drag.current = { px: e.clientX, py: e.clientY, x: r.left, y: r.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: RPointerEvent<HTMLElement>) => {
    const d = drag.current; if (!d) return;
    const r = e.currentTarget.getBoundingClientRect();
    setPos(clampPos({ x: d.x + e.clientX - d.px, y: d.y + e.clientY - d.py }, r.width, r.height, window.innerWidth, window.innerHeight));
  };
  const up = () => { if (drag.current && pos) write(POS_KEY, pos); drag.current = null; };
  const style = pos ? { left: pos.x, top: pos.y, right: 'auto' } : undefined;
  const toggle = (value: boolean) => { setMini(value); write(MIN_KEY, value); };
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  if (!active) return <section ref={ref} className="rest-panel rest-panel-late" role="alert" aria-label="Descanso acabou" style={style} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><GripVertical className="rest-grip" aria-hidden="true" /><strong>Descanso acabou há {lateText(late)}</strong><button type="button" className="rest-btn rest-skip" onClick={onDismissLate}>Ok</button></section>;
  const pct = total > 0 ? Math.min(100, (seconds / total) * 100) : 0;
  if (mini) return <section ref={ref} className="rest-panel rest-panel-mini" aria-label="Descanso" style={style} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}><GripVertical className="rest-grip" aria-hidden="true" /><Timer aria-hidden="true" /><strong>{time}</strong><button type="button" className="rest-btn" aria-label="Expandir descanso" onClick={() => toggle(false)}><ChevronDown className="rest-flip" /></button><div className="rest-progress" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div></section>;
  return <section ref={ref} className="rest-panel" aria-label="Descanso" style={style} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
    <GripVertical className="rest-grip" aria-hidden="true" />
    <strong>{time}</strong>
    <button type="button" className="rest-btn" aria-label="Menos 15 segundos" onClick={() => onAdjust(-15)}>−15</button>
    <button type="button" className="rest-btn" aria-label="Mais 15 segundos" onClick={() => onAdjust(15)}>+15</button>
    <button type="button" className="rest-btn rest-skip" onClick={onSkip}>Pular</button>
    <button type="button" className="rest-btn" aria-label="Minimizar descanso" onClick={() => toggle(true)}><ChevronDown /></button>
    <div className="rest-progress" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
    {pushNote && <small className="rest-note">{pushNote}{pushAction && <> <button type="button" className="rest-note-btn" onClick={pushAction.onClick}>{pushAction.label}</button></>}</small>}
  </section>;
}
