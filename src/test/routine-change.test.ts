import { describe, expect, it } from 'vitest';
import { applyRoutineFromSession, routineChanges } from '@/components/frangometro/routine-change-rules';
import type { Routine, WorkoutExercise } from '@/components/frangometro/complete-data';

const ex = (id: string, sets = 3, patch: Partial<WorkoutExercise> = {}): WorkoutExercise => ({
  id, rest: 90, min: 6, max: 10, note: '',
  sets: Array.from({ length: sets }, () => ({ kg: 60, reps: 8, done: false, type: '' as const, rpe: 8 })),
  ...patch,
});
const routine: Routine = { id: 'r1', name: 'PUSH A', exercises: [ex('supino'), ex('crucifixo')] };
const names: Record<string, string> = { supino: 'Supino reto', crucifixo: 'Crucifixo', 'supino-halter': 'Supino com halter', elevacao: 'Elevação lateral' };
const nameOf = (e: WorkoutExercise) => names[e.id] ?? e.id;
const session = (exercises: WorkoutExercise[], name = 'PUSH A') => ({ name, exercises });

describe('perguntar pra salvar a rotina ao finalizar', () => {
  it('carga, reps executadas e série marcada não disparam', () => {
    const done = [ex('supino'), ex('crucifixo')].map(e => ({ ...e, sets: e.sets.map(s => ({ ...s, kg: 80, reps: 12, done: true, rpe: 10 })) }));
    expect(routineChanges(routine, session(done), nameOf)).toEqual([]);
  });

  it('trocar exercício dispara com os nomes', () => {
    expect(routineChanges(routine, session([ex('supino-halter'), ex('crucifixo')]), nameOf))
      .toEqual(['trocou Supino reto por Supino com halter']);
  });

  it('adicionar, remover e reordenar disparam', () => {
    expect(routineChanges(routine, session([ex('supino'), ex('crucifixo'), ex('elevacao')]), nameOf)).toEqual(['adicionou Elevação lateral']);
    expect(routineChanges(routine, session([ex('supino')]), nameOf)).toEqual(['removeu Crucifixo']);
    expect(routineChanges(routine, session([ex('crucifixo'), ex('supino')]), nameOf)).toEqual(['ordem dos exercícios mudou']);
  });

  it('série a mais, tipo de série, descanso, faixa e superset disparam', () => {
    const changed = [
      ex('supino', 4),
      { ...ex('crucifixo'), rest: 60, min: 10, max: 15, superset: true, sets: ex('crucifixo').sets.map((s, i) => i === 2 ? { ...s, type: 'D' as const } : s) },
    ];
    const out = routineChanges(routine, session(changed), nameOf);
    expect(out).toContain('Supino reto: 3 → 4 séries');
    expect(out.some(c => c.includes('tipo de série mudou') && c.includes('drop set'))).toBe(true);
    expect(out).toContain('descanso de Crucifixo: 90s → 60s');
    expect(out).toContain('faixa de reps de Crucifixo: 6–10 → 10–15');
    expect(out).toContain('Crucifixo entrou em superset com o próximo');
  });

  it('salvar aplica a estrutura, desmarca séries e não transforma carga executada em meta', () => {
    const swapped = session([
      { ...ex('supino-halter'), sets: ex('supino-halter').sets.map(s => ({ ...s, kg: 30, reps: 9, done: true })) },
      { ...ex('crucifixo', 4), sets: ex('crucifixo', 4).sets.map(s => ({ ...s, kg: 99, reps: 20, done: true })) },
    ]);
    const saved = applyRoutineFromSession(routine, swapped);
    expect(saved.exercises.map(e => e.id)).toEqual(['supino-halter', 'crucifixo']);
    expect(saved.exercises[1]!.sets).toHaveLength(4);
    expect(saved.exercises.every(e => e.sets.every(s => !s.done))).toBe(true);
    // crucifixo já existia: mantém carga/reps da rotina; o trocado entra com o usado
    expect(saved.exercises[1]!.sets[0]).toMatchObject({ kg: 60, reps: 8 });
    expect(saved.exercises[0]!.sets[0]).toMatchObject({ kg: 30, reps: 9 });
    // e depois de salvar, finalizar igual não pergunta de novo
    expect(routineChanges(saved, swapped, nameOf)).toEqual([]);
  });
});
