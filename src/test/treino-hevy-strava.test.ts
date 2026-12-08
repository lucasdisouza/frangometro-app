import { describe, expect, it } from 'vitest';
import type { Workout, WorkoutExercise } from '@/components/frangometro/complete-data';
import { doneSetCount, dropPendingSets, finishWorkout, fromLocalInput, moveWorkoutStart, pendingSetCount, setWorkoutMinutes, toLocalInput, workoutMinutes } from '@/components/frangometro/workout-finish-rules';
import { existingStravaId, stravaBadge, stravaQueue } from '@/lib/strava-queue-rules';

const set = (kg: number, reps: number, done: boolean, type: '' | 'W' | 'D' | 'F' = '') => ({ kg, reps, done, type, rpe: 8 });
const ex = (id: string, sets: ReturnType<typeof set>[], superset = false): WorkoutExercise => ({ id, sets, rest: 90, min: 8, max: 12, note: '', superset });
const base = (over: Partial<Workout> = {}): Workout => ({ id: 'w1', name: 'PUSH A', start: 1_000_000, end: 1_000_000 + 3_600_000, origin: 'App', note: '', exercises: [ex('a', [set(40, 10, true), set(40, 9, false)]), ex('b', [set(10, 10, false)])], ...over });

describe('finalizar treino como o Hevy', () => {
  it('conta séries pendentes e feitas', () => {
    const w = base();
    expect(pendingSetCount(w.exercises)).toBe(2);
    expect(doneSetCount(w.exercises)).toBe(1);
  });
  it('descartar pendentes remove séries e exercícios vazios', () => {
    const out = dropPendingSets(base().exercises);
    expect(out).toHaveLength(1);
    expect(out[0]?.sets).toHaveLength(1);
  });
  it('superset do último exercício é desfeito', () => {
    const out = dropPendingSets([ex('a', [set(1, 1, true)], true), ex('b', [set(1, 1, false)])]);
    expect(out[0]?.superset).toBe(false);
  });
  it('finalizar nunca marca série que não foi tocada como feita', () => {
    const w = { ...base(), exercises: [ex('a', [set(1, 1, true), set(2, 2, false)]), ex('b', [set(3, 3, false)])] };
    const out = finishWorkout((({ end: _end, ...rest }) => rest)(w), 'discard-pending', 5_000_000);
    expect(out.exercises.map(e => e.sets.length)).toEqual([1]);
    expect(out.exercises.every(e => e.sets.every(x => x.done))).toBe(true);
    expect(out.end).toBe(5_000_000);
  });
});

describe('editar treino concluído', () => {
  it('muda duração mantendo o início e limita 1 min a 24 h', () => {
    expect(workoutMinutes(setWorkoutMinutes(base(), 45))).toBe(45);
    expect(workoutMinutes(setWorkoutMinutes(base(), 0))).toBe(1);
    expect(workoutMinutes(setWorkoutMinutes(base(), 99999))).toBe(1440);
  });
  it('muda o início mantendo a duração', () => {
    const moved = moveWorkoutStart(base(), 2_000_000);
    expect(moved.end! - moved.start).toBe(3_600_000);
  });
  it('ciclo datetime-local', () => {
    const t = new Date(2026, 10, 22, 19, 15).getTime();
    expect(fromLocalInput(toLocalInput(t))).toBe(t);
    expect(fromLocalInput('lixo')).toBeNull();
  });
});

describe('fila do Strava', () => {
  const now = 10 * 86400000;
  const w = (id: string, endAgo: number, over: Partial<Workout> = {}): Workout => base({ id, start: now - endAgo - 3_600_000, end: now - endAgo, ...over });
  it('só treinos recentes do app e ainda fora do Strava', () => {
    const history = [w('novo', 3_600_000), w('velho', 5 * 86400000), w('enviado', 1000, { externalIds: { strava: '9' } }), w('hevy', 1000, { origin: 'Hevy' })];
    expect(stravaQueue(history, {}, now).map(x => x.id)).toEqual(['novo']);
  });
  it('espera o tempo de nova tentativa após falha e para depois de 5 falhas', () => {
    const history = [w('a', 1000)];
    expect(stravaQueue(history, { a: { status: 'error', at: now - 10_000, tries: 1 } }, now)).toHaveLength(0);
    expect(stravaQueue(history, { a: { status: 'error', at: now - 120_000, tries: 1 } }, now)).toHaveLength(1);
    expect(stravaQueue(history, { a: { status: 'error', at: now - 86400000, tries: 5 } }, now)).toHaveLength(0);
  });
  it('não reenvia quando já estava no Strava', () => {
    expect(stravaQueue([w('a', 1000)], { a: { status: 'exists', at: now, tries: 1 } }, now)).toHaveLength(0);
  });
  it('detecta musculação no mesmo horário (inclusive a do Hevy) e ignora corrida', () => {
    const rows = [{ id: 1, start_date: '2026-11-22T22:00:00Z', type: 'Run' }, { id: 2, start_date: '2026-11-22T22:10:00Z', sport_type: 'WeightTraining' }];
    expect(existingStravaId(rows, Date.parse('2026-11-22T22:00:00Z'))).toBe('2');
    expect(existingStravaId(rows, Date.parse('2026-11-22T23:00:00Z'))).toBeNull();
    expect(existingStravaId('lixo', 0)).toBeNull();
  });
  it('selo mostra o estado', () => {
    const a = w('a', 1000);
    expect(stravaBadge(a, {}, true).text).toBe('Strava: na fila');
    expect(stravaBadge(a, { a: { status: 'error', at: 1, tries: 1, message: 'x' } }, true).tone).toBe('bad');
    expect(stravaBadge({ ...a, externalIds: { strava: '1' } }, {}, true).text).toBe('Strava: enviado');
    expect(stravaBadge(a, {}, false).tone).toBe('none');
  });
});

describe('descrição no formato do Hevy', () => {
  it('lista exercício e séries numeradas com Warm-up e resumo no fim', async () => {
    const { stravaActivityDescription } = await import('@/lib/sports-rules');
    const w = base({ exercises: [ex('a', [set(8, 10, true, 'W'), set(15, 15, true), set(15, 15, false)])] });
    const text = stravaActivityDescription(w, { a: { title: 'Pullover (Halter)', kind: 'carga', equipment: '', muscle: '' } });
    expect(text.split('\n').slice(0, 5)).toEqual(['Registrado com Frangômetro', '', 'Pullover (Halter)', 'Série 1: 8 kg x 10 [Warm-up]', 'Série 2: 15 kg x 15']);
    expect(text).toContain('Volume: 225 kg · Séries: 1 · Repetições: 15');
  });
  it('limite de 4000 caracteres preserva o resumo', async () => {
    const { stravaActivityDescription } = await import('@/lib/sports-rules');
    const many = Array.from({ length: 80 }, (_, i) => ex(`e${i}`, [set(10, 10, true), set(10, 10, true)]));
    const text = stravaActivityDescription(base({ exercises: many }), {});
    expect(text.length).toBeLessThanOrEqual(4000);
    expect(text).toContain('Calorias (estimativa)');
  });
});

describe('sugestão de aumentar a carga', () => {
  it('2 treinos seguidos no topo da faixa e mesma carga sugerem subir; aquecimento é ignorado', async () => {
    const { progressionSuggestion, loadIncrement, applyProgression } = await import('@/components/frangometro/progression-rules');
    const wk = (id: string, start: number, sets: ReturnType<typeof set>[]): Workout => base({ id, start, end: start + 3_600_000, exercises: [ex('a', sets)] });
    const full = [set(20, 10, true, 'W'), set(30, 12, true), set(30, 12, true), set(30, 12, true)];
    const spec = { id: 'a', min: 8, max: 12 };
    const hist = [wk('h1', 1_000_000, full), wk('h2', 90_000_000, full)];
    const p = progressionSuggestion(hist, spec, 'Halter', 2);
    expect(p).toMatchObject({ kg: 32, from: 30, reps: 8, ref: 'h2' });
    expect(progressionSuggestion([hist[1]!], spec, 'Halter', 2)).toBeNull();
    expect(progressionSuggestion([wk('h1', 1_000_000, full), wk('h2', 90_000_000, [set(30, 12, true), set(30, 11, true)])], spec, 'Halter', 2)).toBeNull();
    expect(progressionSuggestion([wk('h1', 1_000_000, full), wk('h2', 90_000_000, [set(32, 12, true)])], spec, 'Halter', 2)).toBeNull();
    expect(loadIncrement('Máquina', 2)).toBe(5);
    expect(loadIncrement('Barra', 2)).toBe(2.5);
    const applied = applyProgression(ex('a', [set(20, 10, false, 'W'), set(30, 12, false), set(30, 12, true)]), p!);
    expect(applied.sets.map(s => s.kg)).toEqual([20, 32, 30]);
  });
});

describe('ANTERIOR casa o mesmo exercício entre origens do Hevy', () => {
  it('rotina da API (hevy-ex:) casa com histórico do CSV (hv-) pelo nome e alinha aquecimento/trabalho', async () => {
    const { previousExercise, alignedPrevious, exerciseNames } = await import('@/components/frangometro/exercise-match');
    const names = exerciseNames([]);
    const routineEx = { ...ex('hevy-ex:ABC', [set(30, 15, false, 'W'), set(0, 0, false), set(0, 0, false)]), note: 'Remada Curvada (Barra)' };
    const histEx = { ...ex('hv-remadacurvadabarra', [set(20, 12, true, 'W'), set(40, 12, true), set(42, 10, true)]), note: 'Remada Curvada (Barra)' };
    const hist = [base({ id: 'h', origin: 'Hevy', exercises: [histEx] })];
    const prev = previousExercise(hist, routineEx, names);
    expect(prev).toBeDefined();
    expect(alignedPrevious(prev, routineEx.sets, 0)).toMatchObject({ kg: 20, reps: 12 });
    expect(alignedPrevious(prev, routineEx.sets, 1)).toMatchObject({ kg: 40, reps: 12 });
    expect(alignedPrevious(prev, routineEx.sets, 2)).toMatchObject({ kg: 42, reps: 10 });
  });
  it('exercícios diferentes não se confundem e o treino aberto é ignorado', async () => {
    const { previousExercise, exerciseNames } = await import('@/components/frangometro/exercise-match');
    const names = exerciseNames([]);
    const a = { ...ex('hv-supino', [set(10, 10, true)]), note: 'Supino Fechado (Barra)' };
    const cur = { ...ex('hevy-ex:Z', [set(0, 0, false)]), note: 'Remada Alta (Barra)' };
    expect(previousExercise([base({ exercises: [a] })], cur, names)).toBeUndefined();
    expect(previousExercise([base({ id: 'open', exercises: [a] })], { ...a }, names, 'open')).toBeUndefined();
  });
  it('reparo liga hevy-ex: à biblioteca quando o nome casa', async () => {
    const { repairHevyRefs } = await import('@/components/frangometro/data-repair');
    const out = repairHevyRefs([{ exercises: [{ id: 'hevy-ex:ABC', note: 'Remada Curvada (Barra)' }] }], () => 'remada-curvada');
    expect(out[0]?.exercises[0]?.id).toBe('remada-curvada');
  });
});

describe('teclado numérico do treino', () => {
  it('digitar substitui o valor, ponto só em kg, apagar e +/− com passo', async () => {
    const { padPress, padNext } = await import('@/components/frangometro/number-pad-rules');
    const d = (n: string) => ({ t: 'digit' as const, d: n });
    let r = padPress(30, null, d('5'), 'kg', 2.5);
    expect(r).toEqual({ value: 5, text: '5' });
    r = padPress(r.value, r.text, d('0'), 'kg', 2.5);
    expect(r.value).toBe(50);
    r = padPress(r.value, r.text, { t: 'dot' }, 'kg', 2.5);
    r = padPress(r.value, r.text, d('5'), 'kg', 2.5);
    expect(r.value).toBe(50.5);
    expect(padPress(10, null, { t: 'dot' }, 'reps', 1).value).toBe(10);
    expect(padPress(12, null, { t: 'back' }, 'reps', 1).value).toBe(1);
    expect(padPress(30, null, { t: 'plus' }, 'kg', 2.5).value).toBe(32.5);
    expect(padPress(1, null, { t: 'minus' }, 'reps', 5).value).toBe(0);
    const exs = [ex('a', [set(1, 1, false), set(1, 1, false)]), ex('b', [set(1, 1, false)])];
    expect(padNext(exs, { ei: 0, si: 0, f: 'kg' })).toEqual({ ei: 0, si: 0, f: 'reps' });
    expect(padNext(exs, { ei: 0, si: 0, f: 'reps' })).toEqual({ ei: 0, si: 1, f: 'kg' });
    expect(padNext(exs, { ei: 0, si: 1, f: 'reps' })).toEqual({ ei: 1, si: 0, f: 'kg' });
    expect(padNext(exs, { ei: 1, si: 0, f: 'reps' })).toBeNull();
  });
});

describe('medalha de recorde só na primeira série que supera', () => {
  const hist = (kg: number, reps: number): Workout[] => [base({ id: 'old', exercises: [ex('a', [set(kg, reps, true)])] })];
  it('3 séries iguais acima do histórico: só a primeira ganha medalha', async () => {
    const { sessionSetRecords } = await import('@/components/frangometro/workout-analysis');
    const sets = [set(60, 8, true), set(60, 8, true), set(60, 8, true)];
    const medal = (i: number) => Object.values(sessionSetRecords(sets, i, hist(50, 8), 'a')).some(Boolean);
    expect([medal(0), medal(1), medal(2)]).toEqual([true, false, false]);
  });
  it('série menor, igual ao recorde ou aquecimento não ganham medalha; sem histórico também não', async () => {
    const { sessionSetRecords } = await import('@/components/frangometro/workout-analysis');
    const any = (sets: ReturnType<typeof set>[], i: number, h: Workout[]) => Object.values(sessionSetRecords(sets, i, h, 'a')).some(Boolean);
    expect(any([set(40, 8, true)], 0, hist(50, 8))).toBe(false);
    expect(any([set(50, 8, true)], 0, hist(50, 8))).toBe(false);
    expect(any([set(100, 10, true, 'W')], 0, hist(50, 8))).toBe(false);
    expect(any([set(100, 10, true)], 0, [])).toBe(false);
    expect(any([set(100, 10, false)], 0, hist(50, 8))).toBe(false);
  });
  it('sobe de novo só quando supera a série anterior do mesmo treino', async () => {
    const { sessionSetRecords } = await import('@/components/frangometro/workout-analysis');
    const sets = [set(60, 8, true), set(62, 8, true), set(62, 8, true)];
    const medal = (i: number) => Object.values(sessionSetRecords(sets, i, hist(50, 8), 'a')).some(Boolean);
    expect([medal(0), medal(1), medal(2)]).toEqual([true, true, false]);
  });
});
