import type { Routine, Workout } from './complete-data';
import { plannedRoutine, type TrainingPlan } from './training-plan';

// Qual treino sugerir ao tocar em "Iniciar treino", e por quê.
export function suggestRoutine(routines: Routine[], history: Workout[], plan: TrainingPlan, today: string): { routine: Routine | null; reason: string } {
  if (!routines.length) return { routine: null, reason: 'Você ainda não tem rotinas. Comece um treino livre ou crie uma.' };
  const planned = plannedRoutine(plan, today);
  const fromPlan = routines.find(r => r.id === planned);
  if (fromPlan) return { routine: fromPlan, reason: 'É o treino do seu plano para hoje.' };
  const last = [...history].filter(w => w.routineId).sort((a, b) => b.start - a.start)[0];
  const lastIndex = last ? routines.findIndex(r => r.id === last.routineId) : -1;
  const next = routines[(lastIndex + 1) % routines.length] ?? routines[0] ?? null;
  const rest = planned === 'rest' ? 'Hoje é Descanso no seu plano, mas você pode treinar. ' : '';
  if (last && lastIndex >= 0 && next) return { routine: next, reason: `${rest}Seu último treino foi ${last.name}, então a próxima da sua lista é ${next.name}.` };
  return { routine: next, reason: `${rest}Ainda sem histórico: começa pela primeira rotina da sua lista.` };
}
