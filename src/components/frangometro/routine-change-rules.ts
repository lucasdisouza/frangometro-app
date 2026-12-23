import type { Routine, Workout, WorkoutExercise } from './complete-data';

// Ao finalizar um treino que veio de uma rotina, qualquer mudança ESTRUTURAL
// (trocar/adicionar/remover/reordenar exercício, nº ou tipo de séries,
// descanso, faixa de reps, superset, nota, nome) pergunta se salva na rotina.
// Carga, reps executadas, RPE e séries marcadas NÃO disparam: isso é o treino
// do dia, não a rotina. O diff usa a sessão ativa (antes de descartar séries
// pendentes), senão série não feita pareceria série removida.

const typeLabel = (t: string) => (t === 'W' ? 'aquecimento' : t === 'D' ? 'drop set' : t === 'F' ? 'falha' : 'normal');
const restLabel = (sec: number) => (sec ? `${sec}s` : 'sem descanso');

/** Exercícios da rotina casados com os da sessão pelo id, na ordem de aparição. */
function matched(routine: Routine, session: WorkoutExercise[]) {
  const pool = new Map<string, WorkoutExercise[]>();
  for (const e of routine.exercises) pool.set(e.id, [...(pool.get(e.id) ?? []), e]);
  return session.map(e => {
    const list = pool.get(e.id);
    return list?.length ? list.shift()! : undefined;
  });
}

/** Mudanças estruturais da sessão em relação à rotina, em texto pra pessoa. */
export function routineChanges(routine: Routine, session: Pick<Workout, 'name' | 'exercises'>, nameOf: (e: WorkoutExercise) => string): string[] {
  const changes: string[] = [];
  if (session.name.trim() && session.name !== routine.name) changes.push(`nome: “${routine.name}” → “${session.name}”`);

  const beforeIds = routine.exercises.map(e => e.id);
  const afterIds = session.exercises.map(e => e.id);
  if (beforeIds.join('\n') !== afterIds.join('\n')) {
    const count = (ids: string[]) => ids.reduce((m, id) => m.set(id, (m.get(id) ?? 0) + 1), new Map<string, number>());
    const before = count(beforeIds); const after = count(afterIds);
    const removed = routine.exercises.filter(e => { const n = (before.get(e.id) ?? 0) - (after.get(e.id) ?? 0); if (n > 0) { before.set(e.id, (before.get(e.id) ?? 0) - 1); return true; } return false; });
    const added = session.exercises.filter(e => { const n = (after.get(e.id) ?? 0) - (count(beforeIds).get(e.id) ?? 0); if (n > 0) { after.set(e.id, (after.get(e.id) ?? 0) - 1); return true; } return false; });
    if (!removed.length && !added.length) changes.push('ordem dos exercícios mudou');
    const pairs = Math.min(removed.length, added.length);
    for (let i = 0; i < pairs; i++) changes.push(`trocou ${nameOf(removed[i]!)} por ${nameOf(added[i]!)}`);
    for (const e of added.slice(pairs)) changes.push(`adicionou ${nameOf(e)}`);
    for (const e of removed.slice(pairs)) changes.push(`removeu ${nameOf(e)}`);
    if ((removed.length || added.length) && beforeIds.filter(id => afterIds.includes(id)).join('\n') !== afterIds.filter(id => beforeIds.includes(id)).join('\n')) changes.push('ordem dos exercícios mudou');
  }

  const pairs = matched(routine, session.exercises);
  session.exercises.forEach((e, i) => {
    const old = pairs[i];
    if (!old) return;
    const nome = nameOf(e);
    if (e.sets.length !== old.sets.length) changes.push(`${nome}: ${old.sets.length} → ${e.sets.length} séries`);
    else if (e.sets.map(s => s.type).join() !== old.sets.map(s => s.type).join()) changes.push(`${nome}: tipo de série mudou (${old.sets.map(s => typeLabel(s.type)).join(', ')} → ${e.sets.map(s => typeLabel(s.type)).join(', ')})`);
    if (e.rest !== old.rest) changes.push(`descanso de ${nome}: ${restLabel(old.rest)} → ${restLabel(e.rest)}`);
    if (e.min !== old.min || e.max !== old.max) changes.push(`faixa de reps de ${nome}: ${old.min}–${old.max} → ${e.min}–${e.max}`);
    if (!!e.superset !== !!old.superset) changes.push(e.superset ? `${nome} entrou em superset com o próximo` : `${nome} saiu do superset`);
    if ((e.note ?? '') !== (old.note ?? '')) changes.push(`nota de ${nome} mudou`);
  });
  return changes;
}

/**
 * Rotina atualizada a partir da sessão: estrutura nova, séries desmarcadas.
 * Carga/reps da rotina são preservadas onde o exercício já existia (o que foi
 * executado hoje não vira meta); exercício novo/trocado entra com o que foi usado.
 */
export function applyRoutineFromSession(routine: Routine, session: Pick<Workout, 'name' | 'exercises'>): Routine {
  const pairs = matched(routine, session.exercises);
  return {
    ...routine,
    name: session.name.trim() || routine.name,
    exercises: session.exercises.map((e, i) => {
      const old = pairs[i];
      return {
        ...structuredClone(e),
        sets: e.sets.map((s, j) => {
          const oldSet = old?.sets[j];
          return { ...s, done: false, kg: oldSet?.kg ?? s.kg, reps: oldSet?.reps ?? s.reps, rpe: oldSet?.rpe ?? s.rpe };
        }),
      };
    }),
  };
}
