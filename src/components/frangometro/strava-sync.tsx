import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { exportStrava, sportsStatus, startStrava } from '@/lib/sports.functions';
import { localDateTimeForStrava, type SportExerciseInfo } from '@/lib/sports-rules';
import { stravaQueue, stravaBadge, type StravaSyncMap, type StravaBadge } from '@/lib/strava-queue-rules';
import { exercises, type Workout } from './complete-data';
import { useComplete } from './complete-state';
import { useCloud } from './cloud-provider';
import { useLocalState } from './local-state';

// Envio ao Strava como o do Hevy: ao terminar o treino ele vai sozinho, em segundo plano, mesmo com a tela de resumo fechada.
// Falhou? Tenta de novo ao abrir o app, ao voltar para ele e ao voltar a ter internet. O status de cada treino fica visível.
type Connection = '' | 'ok' | 'reconnect';
type StravaSync = {
  connected: Connection;
  auto: boolean;
  setAuto: (v: boolean) => void;
  sync: StravaSyncMap;
  send: (workout: Workout) => Promise<void>;
  reconnect: () => Promise<string>;
  problem: string;
  badge: (workout: Workout) => StravaBadge;
};
const Context = createContext<StravaSync | null>(null);
const AUTO_KEY = 'frangometro:strava-auto';

export function StravaSyncProvider({ children }: { children: ReactNode }) {
  const c = useComplete();
  const cloud = useCloud();
  const statusFn = useServerFn(sportsStatus);
  const exportFn = useServerFn(exportStrava);
  const startFn = useServerFn(startStrava);
  const [problem, setProblem] = useState('');
  const [connected, setConnected] = useState<Connection>('');
  const [sync, setSync] = useLocalState<StravaSyncMap>('strava-sync', {});
  const [auto, setAutoState] = useState(() => { try { return localStorage.getItem(AUTO_KEY) !== 'off'; } catch { return true; } });
  const setAuto = (v: boolean) => { setAutoState(v); try { localStorage.setItem(AUTO_KEY, v ? 'on' : 'off'); } catch { /* storage blocked */ } };
  const busy = useRef(false);
  const latest = useRef({ history: c.history, sync, connected, auto });
  latest.current = { history: c.history, sync, connected, auto };
  const userId = cloud.session?.user.id;
  const [tick, setTick] = useState(0);

  const refreshStatus = useCallback(async () => {
    if (!userId) { setConnected(''); return; }
    try { const s = await statusFn(); const unreadable = s.stravaProblem === 'credencial_ilegivel'; setConnected(s.strava ? (s.stravaWrite || unreadable ? 'ok' : 'reconnect') : ''); setProblem(s.strava ? (s.stravaProblem === 'sem_permissao_envio' ? 'O Strava não deixou o Frangômetro enviar treinos. Toque em Reconectar Strava e deixe marcada a opção de enviar atividades.' : unreadable ? 'Não consegui ler a conexão salva; vou tentar enviar mesmo assim.' : '') : ''); } catch { /* sem rede: mantém o último estado */ }
  }, [userId, statusFn]);
  useEffect(() => { void refreshStatus(); }, [refreshStatus]);

  const send = useCallback(async (workout: Workout) => {
    if (busy.current) return;
    busy.current = true;
    const prior = latest.current.sync[workout.id];
    const tries = (prior?.tries ?? 0) + 1;
    setSync(cur => ({ ...cur, [workout.id]: { status: 'sending', at: Date.now(), tries } }));
    try {
      const info = Object.fromEntries([...exercises, ...c.customExercises].map(e => [e.id, { title: e.nome, kind: e.tipo, equipment: e.equipamento, muscle: e.grupo_muscular }])) as Record<string, SportExerciseInfo>;
      const result = await exportFn({ data: { items: [{ workout, startDateLocal: localDateTimeForStrava(workout.start) }], exerciseInfo: info, weightKg: c.baseData?.weight ?? null } });
      const id = result.workoutIds[workout.id];
      if (id) {
        c.setHistory(cur => cur.map(w => w.id === workout.id ? { ...w, externalIds: { ...w.externalIds, strava: id } } : w));
        if (result.alreadyThere.includes(workout.id)) setSync(cur => ({ ...cur, [workout.id]: { status: 'exists', at: Date.now(), tries } }));
        else setSync(cur => { const { [workout.id]: _gone, ...rest } = cur; return rest; });
      } else {
        const message = [...result.errors, result.error].filter(Boolean).join(' ') || 'não consegui enviar';
        setSync(cur => ({ ...cur, [workout.id]: { status: 'error', at: Date.now(), tries, message } }));
        if (result.needsReconnect) setConnected('reconnect');
      }
    } catch (e) {
      setSync(cur => ({ ...cur, [workout.id]: { status: 'error', at: Date.now(), tries, message: e instanceof Error ? e.message : 'sem conexão' } }));
    } finally { busy.current = false; setTick(t => t + 1); }
  }, [c.customExercises, c.setHistory, exportFn, setSync]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fila: pega o próximo treino pendente (um por vez) sempre que algo muda.
  useEffect(() => {
    if (!userId || connected !== 'ok' || !auto) return;
    const run = () => {
      if (busy.current) return;
      const next = stravaQueue(latest.current.history, latest.current.sync, Date.now())[0];
      if (next) void send(next);
    };
    run();
    const timer = setInterval(run, 60_000);
    const wake = () => { if (document.visibilityState === 'visible') { void refreshStatus(); run(); } };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('online', wake); };
  }, [userId, connected, auto, c.history, tick, send, refreshStatus]);

  const reconnect = async () => { const r = await startFn({ data: { origin: window.location.origin } }); const url = (r as { url?: string }).url; if (!url) throw new Error('Não consegui abrir o Strava.'); window.location.href = url; return url; };
  const badge = (workout: Workout) => stravaBadge(workout, sync, connected !== '', connected === 'reconnect');
  return <Context.Provider value={{ connected, auto, setAuto, sync, send, reconnect, problem, badge }}>{children}</Context.Provider>;
}

export function useStravaSync(): StravaSync {
  const value = useContext(Context);
  if (!value) throw new Error('StravaSyncProvider required');
  return value;
}
