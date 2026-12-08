import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Download, RefreshCw, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { exportHevy, exportStrava, readHevy, readHevyRoutines } from '@/lib/sports.functions';
import {
  localDateTimeForStrava,
  mergeNewRoutines,
  newRoutinesForHevy,
  newWorkoutsForProvider,
  type SportExerciseInfo,
} from '@/lib/sports-rules';
import { exercises, mergeWorkouts, type Routine, type Workout } from './complete-data';
import { useComplete } from './complete-state';
import { Sheet } from './electric-parts';
import { pl } from '@/lib/plural';

type Props = {
  status: { strava: boolean; hevy: boolean; stravaWrite: boolean };
  onReconnectStrava: () => void;
};

export function SportsSync({ status, onReconnectStrava }: Props) {
  const c = useComplete();
  const readRoutinesFn = useServerFn(readHevyRoutines);
  const readWorkoutsFn = useServerFn(readHevy);
  const exportHevyFn = useServerFn(exportHevy);
  const exportStravaFn = useServerFn(exportStrava);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [remoteRoutines, setRemoteRoutines] = useState<Routine[]>([]);
  const [remoteWorkouts, setRemoteWorkouts] = useState<Workout[]>([]);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);

  const exerciseInfo = Object.fromEntries([...exercises, ...c.customExercises].map(exercise => [exercise.id, {
    title: exercise.nome,
    kind: exercise.tipo,
    equipment: exercise.equipamento,
    muscle: exercise.grupo_muscular,
  }])) as Record<string, SportExerciseInfo>;
  const routinesToHevy = newRoutinesForHevy(c.routines);
  const workoutsToHevy = newWorkoutsForProvider(c.history, 'hevy');
  const workoutsToStrava = newWorkoutsForProvider(c.history, 'strava');
  const mergedRoutines = mergeNewRoutines(c.routines, remoteRoutines);
  const mergedWorkouts = mergeWorkouts(c.history, remoteWorkouts);
  const newRemoteRoutines = mergedRoutines.length - c.routines.length;
  const newRemoteWorkouts = mergedWorkouts.length - c.history.length;

  async function readHevyNews(next = 1) {
    setBusy(true); setMessage('');
    try {
      const [routines, workouts] = await Promise.all([
        readRoutinesFn({ data: { page: next } }),
        readWorkoutsFn({ data: { page: next } }),
      ]);
      if (routines.error || workouts.error) {
        setMessage(routines.error ?? workouts.error ?? 'Não consegui ler o Hevy.');
        return;
      }
      setRemoteRoutines(current => next === 1 ? routines.routines : mergeNewRoutines(current, routines.routines));
      setRemoteWorkouts(current => next === 1 ? workouts.workouts : mergeWorkouts(current, workouts.workouts));
      setMore(routines.hasMore || workouts.hasMore); setPage(next);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não consegui ler o Hevy.');
    } finally { setBusy(false); }
  }

  function importHevyNews() {
    c.setRoutines(mergedRoutines);
    c.setHistory(mergedWorkouts);
    setMessage(`${newRemoteRoutines} rotinas e ${newRemoteWorkouts} treinos importados. Nada existente foi substituído.`);
    setRemoteRoutines([]); setRemoteWorkouts([]); setMore(false);
  }

  async function sendToHevy() {
    const routines = routinesToHevy.slice(0, 5);
    const workouts = workoutsToHevy.slice(0, 5);
    setBusy(true); setMessage('');
    try {
      const result = await exportHevyFn({ data: { routines, workouts, exerciseInfo } });
      c.setRoutines(current => current.map(routine => {
        const hevy = result.routineIds[routine.id];
        return hevy ? { ...routine, externalIds: { ...routine.externalIds, hevy } } : routine;
      }));
      c.setHistory(current => current.map(workout => {
        const hevy = result.workoutIds[workout.id];
        return hevy ? { ...workout, externalIds: { ...workout.externalIds, hevy } } : workout;
      }));
      const sent = Object.keys(result.routineIds).length + Object.keys(result.workoutIds).length;
      setMessage([`${sent} itens enviados ao Hevy.`, ...result.errors, result.error].filter(Boolean).join(' '));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não consegui enviar ao Hevy.');
    } finally { setBusy(false); }
  }

  async function sendToStrava() {
    const workouts = workoutsToStrava.slice(0, 5);
    setBusy(true); setMessage('');
    try {
      const result = await exportStravaFn({ data: {
        items: workouts.map(workout => ({ workout, startDateLocal: localDateTimeForStrava(workout.start) })),
        exerciseInfo,
        weightKg: c.baseData?.weight ?? null,
      } });
      c.setHistory(current => current.map(workout => {
        const strava = result.workoutIds[workout.id];
        return strava ? { ...workout, externalIds: { ...workout.externalIds, strava } } : workout;
      }));
      setMessage([`${pl(Object.keys(result.workoutIds).length,'treino enviado','treinos enviados')} ao Strava como atividades privadas.`, ...result.errors, result.error].filter(Boolean).join(' '));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não consegui enviar ao Strava.');
    } finally { setBusy(false); }
  }

  if (!status.hevy && !status.strava) return null;
  return <>
    <Button variant="tool" size="touch" className="e-wide e-outline" onClick={() => { setOpen(true); setMessage(''); }}>
      <RefreshCw />Sincronizar rotinas e treinos
    </Button>
    <Sheet title="Sincronizar" className="sports-sheet sports-sync-sheet" open={open} close={() => setOpen(false)}>
      <p className="sports-intro">Só itens novos. Nada é apagado nem sobrescrito. Envios são limitados a cinco por vez para você conferir o resultado.</p>
      {status.hevy && <section className="sports-sync-section">
        <h3>Hevy</h3>
        <p>Rotinas e treinos concluídos podem ir nos dois sentidos.</p>
        <Button variant="tool" size="touch" className="e-wide e-outline" disabled={busy} onClick={() => void readHevyNews(1)}>
          <Download />Buscar novidades do Hevy
        </Button>
        {(remoteRoutines.length > 0 || remoteWorkouts.length > 0) && <>
          <p role="status">{newRemoteRoutines} rotinas e {newRemoteWorkouts} treinos novos para importar.</p>
          {more && <Button variant="tool" size="touch" className="e-wide" disabled={busy} onClick={() => void readHevyNews(page + 1)}>Carregar próxima página</Button>}
          <Button variant="app" size="touch" className="e-wide" disabled={busy || newRemoteRoutines + newRemoteWorkouts === 0} onClick={importHevyNews}>
            <Download />Importar apenas os novos
          </Button>
        </>}
        <p>{pl(routinesToHevy.length,'rotina','rotinas')} e {pl(workoutsToHevy.length,'treino ainda não enviado','treinos ainda não enviados')}.</p>
        <Button variant="app" size="touch" className="e-wide" disabled={busy || routinesToHevy.length + workoutsToHevy.length === 0} onClick={() => void sendToHevy()}>
          <Upload />Enviar novos ao Hevy
        </Button>
      </section>}
      {status.strava && <section className="sports-sync-section">
        <h3>Strava</h3>
        <p>O Strava recebe treinos concluídos como atividades privadas. Ele não oferece rotinas com séries e cargas.</p>
        {!status.stravaWrite ? <>
          <p>Para enviar, reconecte e autorize também a gravação de atividades.</p>
          <Button variant="tool" size="touch" className="e-wide e-outline" disabled={busy} onClick={onReconnectStrava}>Reconectar Strava</Button>
        </> : <>
          <p>{pl(workoutsToStrava.length,'treino concluído ainda não enviado','treinos concluídos ainda não enviados')}.</p>
          <Button variant="app" size="touch" className="e-wide" disabled={busy || !workoutsToStrava.length} onClick={() => void sendToStrava()}>
            <Upload />Enviar novos ao Strava
          </Button>
        </>}
      </section>}
      {busy && <p role="status">Sincronizando…</p>}
      {message && <p role="status" className="sports-status">{message}</p>}
    </Sheet>
  </>;
}
