import { useEffect, useRef, useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Aba deslizante: pílula que desliza atrás do item ativo da navegação inferior. */
export function SlidingNavPill({ activeIndex }: { activeIndex: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const pill = ref.current;
    const nav = pill?.parentElement;
    if (!pill || !nav) return;
    const place = () => {
      const active = nav.querySelector<HTMLElement>('.nav-button[data-active="true"]');
      if (!active) return;
      pill.style.left = `${active.offsetLeft}px`;
      pill.style.width = `${active.offsetWidth}px`;
      pill.style.top = `${active.offsetTop}px`;
      pill.style.height = `${active.offsetHeight}px`;
      pill.dataset['ready'] = 'true';
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(nav);
    return () => ro.disconnect();
  }, [activeIndex]);
  return <span ref={ref} className="nav-pill" aria-hidden="true" />;
}

/** Segurar pra confirmar: ação destrutiva só acontece com o dedo/tecla segurando.
 *  Soltar antes cancela. O preenchimento é o relógio — sem ele, nada acontece. */
export function HoldButton({ onConfirm, children, className = '', holdMs = 900 }: {
  onConfirm: () => void;
  children: React.ReactNode;
  className?: string;
  holdMs?: number;
}) {
  const [progress, setProgress] = useState(0);
  const raf = useRef(0);
  const start = useRef(0);
  const done = useRef(false);

  const cancel = () => {
    cancelAnimationFrame(raf.current);
    if (!done.current) setProgress(0);
  };
  const begin = () => {
    if (done.current) return;
    start.current = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start.current) / holdMs);
      setProgress(p);
      if (p >= 1) {
        done.current = true;
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(30);
        onConfirm();
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return (
    <Button
      variant="app"
      size="touch"
      className={`hold-button ${className}`}
      aria-label="Segure para confirmar. Soltar antes cancela."
      onPointerDown={(e) => { e.preventDefault(); begin(); }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); begin(); } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); cancel(); } }}
      onClick={(e) => e.preventDefault()}
    >
      <span className="hold-fill" style={{ width: `${progress * 100}%` }} aria-hidden="true" />
      <span className="hold-label">{progress > 0 && progress < 1 ? 'Segura… quase lá' : children}</span>
    </Button>
  );
}

/** Botão que vira progresso: encolhe pra círculo girando e volta com check. */
export function ProgressButton({ onAction, children, className = '' }: {
  onAction: () => Promise<unknown> | unknown;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const run = async () => {
    if (state !== 'idle') return;
    setState('loading');
    try { await onAction(); } catch { /* o erro aparece no aviso da tela; aqui só volta */ }
    setState('done');
    timers.current.push(window.setTimeout(() => setState('idle'), 1400));
  };

  return (
    <span className="progress-button-wrap">
      <Button
        variant="tool"
        size="touch"
        className={`progress-button e-outline ${className}`}
        data-state={state}
        aria-busy={state === 'loading'}
        aria-label={state === 'loading' ? 'Salvando' : state === 'done' ? 'Salvo' : undefined}
        onClick={() => void run()}
      >
        {state === 'loading' ? <RefreshCw className="progress-spin" /> : state === 'done' ? <Check /> : children}
      </Button>
    </span>
  );
}

/** Coração líquido: enche de amarelo como líquido quando o humor é "Bem demais". */
export function LiquidHeart({ active }: { active: boolean }) {
  return (
    <svg className="liquid-heart" data-active={active} viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <defs>
        <clipPath id="liquid-heart-clip">
          <path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6.2a5 5 0 1 1 7.5 6.4z" />
        </clipPath>
      </defs>
      <g clipPath="url(#liquid-heart-clip)">
        <g className="liquid-heart-liquid">
          <path className="liquid-heart-wave" d="M-12 3q3-2.6 6 0t6 0 6 0 6 0 6 0 6 0v24H-12z" />
        </g>
      </g>
      <path className="liquid-heart-outline" d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6.2a5 5 0 1 1 7.5 6.4z" fill="none" strokeWidth="1.8" />
    </svg>
  );
}
