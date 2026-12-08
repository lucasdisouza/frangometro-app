import { useState } from 'react';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Workout } from './complete-data';
import { useComplete } from './complete-state';
import { useStravaSync } from './strava-sync';

// Selo de status do Strava de um treino (resumo, histórico e detalhe). O envio em si roda em segundo plano (strava-sync.tsx).
export function StravaStatus({ workout, compact = false }: { workout: Workout; compact?: boolean }) {
  const [note, setNote] = useState('');
  const c = useComplete();
  const strava = useStravaSync();
  const current = c.history.find(w => w.id === workout.id) ?? workout;
  const badge = strava.badge(current);
  if (badge.tone === 'none') return null;
  const entry = strava.sync[current.id];
  const onReconnect = () => void strava.reconnect().catch(e => setNote(e instanceof Error ? e.message : 'Não consegui abrir o Strava.'));
  const action = compact || badge.tone === 'ok' ? null
    : strava.connected === 'reconnect' ? <button type="button" className="strava-retry" onClick={onReconnect}>Reconectar Strava</button>
    : <button type="button" className="strava-retry" disabled={entry?.status === 'sending'} onClick={() => void strava.send(current)}>{badge.tone === 'bad' ? 'Tentar de novo' : 'Enviar agora'}</button>;
  return <span className="strava-badge" data-tone={badge.tone} role="status">{badge.text}{action}{!compact && strava.connected === 'reconnect' && strava.problem && <small className="strava-why">{strava.problem}</small>}{note && <small className="strava-why">{note}</small>}</span>;
}

// Depois de terminar o treino: mostra o andamento do envio (automático, como no Hevy) e o botão manual quando precisar.
export function StravaSend({ workout }: { workout: Workout }) {
  const c = useComplete();
  const strava = useStravaSync();
  const current = c.history.find(w => w.id === workout.id) ?? workout;
  if (!strava.connected) return null;
  if (strava.connected === 'reconnect') return <p className="strava-sent"><StravaStatus workout={current} /></p>;
  const sent = !!current.externalIds?.strava;
  const entry = strava.sync[current.id];
  const toggle = <label className="strava-auto"><input type="checkbox" checked={strava.auto} onChange={e => strava.setAuto(e.target.checked)} />Enviar sozinho ao terminar o treino</label>;
  return <>
    <p className="strava-sent"><StravaStatus workout={current} compact /></p>
    {!sent && (!strava.auto || entry?.status === 'error') && <Button variant="tool" size="touch" className="e-wide e-outline" disabled={entry?.status === 'sending'} onClick={() => void strava.send(current)}><Upload />{entry?.status === 'sending' ? 'Enviando…' : entry?.status === 'error' ? 'Tentar de novo' : 'Enviar ao Strava'}</Button>}
    {toggle}
  </>;
}
