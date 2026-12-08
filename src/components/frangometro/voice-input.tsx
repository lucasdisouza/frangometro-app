import { useEffect, useRef, useState } from 'react';
import { Mic, Square, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Falar no lugar de digitar: o navegador transcreve (pt-BR) e o texto cai no campo.
// Enquanto grava, aparece um painel claro: ponto vermelho, tempo, o que já ouviu e os botões Parar e Cancelar.
// Some sozinho onde o navegador não oferece reconhecimento de voz.
type Result = ArrayLike<{ transcript: string }> & { isFinal: boolean };
type Recognition = { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort?(): void; onresult: ((e: { results: ArrayLike<Result> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null };
function ctor(): (new () => Recognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
export const voiceError = (code: string) => code === 'not-allowed' || code === 'service-not-allowed' ? 'Libere o microfone para o Frangômetro nas permissões do navegador.' : code === 'no-speech' ? 'Não ouvi nada. Toque em Falar e tente de novo.' : code === 'network' ? 'O reconhecimento de voz precisa de internet.' : 'Não deu para ouvir agora. Tente de novo ou digite.';
// Alguns celulares repetem a frase inteira a cada pedaço reconhecido ("arroz", "arroz e feijão"). Fica só a versão mais completa.
export function joinSpeech(parts: string[]) {
  const out: string[] = [];
  for (const raw of parts) {
    const t = raw.trim(); if (!t) continue;
    const prev = out.at(-1)?.toLowerCase() ?? '';
    if (prev && t.toLowerCase().startsWith(prev)) out[out.length - 1] = t;
    else if (!prev.endsWith(t.toLowerCase())) out.push(t);
  }
  return out.join(' ');
}
export const MAX_SECONDS = 90;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function MicButton({ onText, disabled = false }: { onText: (text: string) => void; disabled?: boolean }) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [live, setLive] = useState('');
  const [secs, setSecs] = useState(0);
  const [error, setError] = useState('');
  const rec = useRef<Recognition | null>(null);
  const heard = useRef('');
  const cancelled = useRef(false);
  const ended = useRef(true);
  const send = useRef(onText); send.current = onText;
  useEffect(() => { setSupported(!!ctor()); return () => { cancelled.current = true; halt(true); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!listening) return; const t = setInterval(() => setSecs(s => s + 1), 1000); return () => clearInterval(t); }, [listening]);
  useEffect(() => { if (listening && secs >= MAX_SECONDS) stop(); }, [secs, listening]); // eslint-disable-line react-hooks/exhaustive-deps
  function halt(hard: boolean) { const r = rec.current; if (!r) return; try { if (hard && r.abort) r.abort(); else r.stop(); } catch { /* já parou */ } }
  // Termina uma vez só: pelo fim normal do navegador ou, se ele não avisar (o iPhone às vezes não avisa), pelo tempo de folga.
  function finish() {
    if (ended.current) return; ended.current = true;
    setListening(false); setLive('');
    const text = heard.current.trim();
    if (!cancelled.current && text) send.current(text);
  }
  function stop() { halt(false); setTimeout(finish, 1500); }
  function cancel() { cancelled.current = true; halt(true); finish(); }
  function start() {
    const C = ctor(); if (!C) return;
    const r = new C(); r.lang = 'pt-BR'; r.interimResults = true; r.continuous = true;
    r.onresult = e => { const text = joinSpeech(Array.from(e.results).map(x => x[0]?.transcript ?? '')); heard.current = text; setLive(text); };
    r.onerror = e => { if (e.error !== 'aborted' && !(e.error === 'no-speech' && heard.current)) setError(voiceError(e.error)); };
    r.onend = finish;
    rec.current = r; heard.current = ''; cancelled.current = false; ended.current = false;
    setError(''); setLive(''); setSecs(0);
    try { r.start(); setListening(true); } catch { ended.current = true; setError(voiceError('')); }
  }
  if (!supported) return null;
  if (listening) return <div className="mic-live" role="status" aria-live="polite">
    <p className="mic-live-head"><span className="mic-dot" aria-hidden="true" /><strong>Gravando</strong><span className="mic-time">{clock(secs)}</span></p>
    <p className="mic-live-text">{live || 'Pode falar…'}</p>
    <div className="mic-live-actions">
      <Button type="button" variant="app" size="touch" onClick={stop}><Square />Parar</Button>
      <Button type="button" variant="tool" size="touch" className="e-outline" onClick={cancel}><X />Cancelar</Button>
    </div>
  </div>;
  return <>
    <Button type="button" variant="tool" size="touch" className="e-outline mic-button" disabled={disabled} onClick={start}><Mic />Falar</Button>
    {error && <p role="alert" className="mic-error">{error}</p>}
  </>;
}
