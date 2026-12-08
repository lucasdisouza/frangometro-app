export const HEALTH_SHORTCUT_NAME = 'Frangometro Treino';

import { strengthKcal } from '@/components/frangometro/activity-rules';

type Finished = { id: string; name: string; start: number; end?: number; exercises?: { sets: { done: boolean; type: string }[] }[] };

/** Minutos do treino concluído (0 se ainda não terminou). */
export function healthMinutes(workout: Finished): number {
  return workout.end && workout.end > workout.start ? Math.max(1, Math.round((workout.end - workout.start) / 60000)) : 0;
}

/** Mesma estimativa da descrição do Strava (MET por densidade de séries × peso; sem peso, 5 kcal por minuto). */
export function healthKcal(workout: Finished, weightKg?: number | null): number {
  const workSets = (workout.exercises ?? []).reduce((n, e) => n + e.sets.filter(s => s.done && s.type !== 'W').length, 0);
  return strengthKcal({ minutes: healthMinutes(workout), workSets, weightKg });
}

/** Endereço que abre o Atalho do iPhone só com os minutos (ex.: "66"). Com `back`, o Atalho volta ao app dizendo se deu certo ou erro. */
export function healthShortcutUrl(workout: Finished, back?: { origin: string }): string | null {
  const minutos = healthMinutes(workout);
  if (!minutos) return null;
  const run = `name=${encodeURIComponent(HEALTH_SHORTCUT_NAME)}&input=text&text=${minutos}`;
  if (!back) return `shortcuts://run-shortcut?${run}`;
  const ret = (status: string) => encodeURIComponent(`${back.origin}/?health=${status}&w=${encodeURIComponent(workout.id)}`);
  return `shortcuts://x-callback-url/run-shortcut?${run}&x-success=${ret('ok')}&x-error=${ret('erro')}&x-cancel=${ret('erro')}`;
}

/** Lê o retorno do Atalho (?health=ok|erro&w=id). */
export function healthReturn(search: string): { status: 'ok' | 'erro'; id: string } | null {
  const q = new URLSearchParams(search);
  const status = q.get('health'); const id = q.get('w') ?? '';
  return (status === 'ok' || status === 'erro') && id ? { status, id } : null;
}
