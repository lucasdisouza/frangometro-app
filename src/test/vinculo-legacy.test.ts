import { describe, expect, it } from 'vitest';
import { repairLegacyRefs, type LegacyReport } from '@/components/frangometro/data-repair';
import { matchLibraryExercise, exercises, type Workout, type Exercise } from '@/components/frangometro/complete-data';
import { exerciseNames, previousExercise } from '@/components/frangometro/exercise-match';
import { muscleStats, personalRecords } from '@/components/frangometro/workout-analysis';

// Nomes reais lidos do Strava/Hevy do Lucas (treinos PUSH A, PULL A/B, LEGS, UPPER BÔNUS, TAF).
const nomesReais = ['Supino Reto (Barra)', 'Supino Inclinado (Barra)', 'Crucifixo Reto (Halter)', 'Elevação Lateral (Halter)', 'Tríceps na Polia Unilateral (Cabo)', 'Flexão', 'Remada Curvada (Barra)', 'Remada Serrote (Halter)', 'Pullover (Halter)', 'Remada Sentada (Máquina)', 'Rosca Martelo (Halter)', 'Rosca Direta (Barra W)', 'Desenvolvimento de Ombros (Halter)', 'Extensão de Tríceps Unilateral (Halter)', 'Agachamento (Barra)', 'Levantamento Terra Romeno (Barra)', 'Agachamento Búlgaro (Halter)', 'Elevação Pélvica (Barra)', 'Panturrilha em Pé (Halter)', 'Puxada Alta (Cabo)', 'Barra Fixa Negativa', 'Bicicleta Horizontal'];
const custom = nomesReais.map((nome, i): Exercise => ({ id: 'legacy-c-' + i, nome, grupo_muscular: 'Costas', equipamento: '', tipo: 'carga', musculos: '', como_fazer: [], dica: '', erro_comum: '', imagens: [] }));
const set = (kg: number, reps: number) => ({ kg, reps, done: true, rpe: 0, type: '' as const });
const w = (id: string, start: number, ids: string[]): Workout => ({ id, name: 'PULL A', start, origin: 'Hevy', exercises: ids.map(eid => ({ id: eid, note: '', rest: 90, min: 0, max: 0, sets: [set(54, 14), set(54, 14)] })) } as Workout);

describe('vínculo dos exercícios importados com o catálogo', () => {
  it('todos os exercícios reais das rotinas casam com o catálogo e têm passo a passo', () => {
    const sem = nomesReais.filter(n => !matchLibraryExercise(n));
    expect(sem).toEqual([]);
    for (const n of nomesReais) expect(exercises.find(e => e.id === matchLibraryExercise(n))!.como_fazer.length).toBeGreaterThan(0);
  });
  it('histórico, mapa do corpo, recordes e ANTERIOR voltam a enxergar tudo sob o id do catálogo', () => {
    const remada = custom[6]!, pull = custom[8]!;
    const hist = [w('a', Date.now() - 9 * 864e5, [remada.id, pull.id]), w('b', Date.now() - 2 * 864e5, [remada.id])];
    const antes = muscleStats(hist, [...exercises, ...custom], 'Costas', 30);
    const rep: LegacyReport = { linked: new Map(), unmatched: new Set() };
    const fixed = repairLegacyRefs(hist, custom, matchLibraryExercise, rep);
    expect(fixed[0]!.exercises.map(e => e.id)).toEqual(['remada-curvada', 'pullover']);
    expect(fixed[0]!.exercises[0]!.note).toBe('Remada Curvada (Barra)');
    expect(rep.unmatched.size).toBe(0);
    const depois = muscleStats(fixed, [...exercises, ...custom], 'Costas', 30);
    // antes tudo era "Costas" por palpite do app antigo; agora o grupo vem do catálogo (pullover não é Costas) e nenhuma série some
    expect(antes.series).toBe(6);
    const total = ['Costas', 'Peito'].reduce((n, g) => n + muscleStats(fixed, exercises, g, 30).series, 0);
    expect(total).toBe(6);
    expect(muscleStats(fixed, exercises, 'Costas', 30).series).toBe(depois.series);
    expect(personalRecords(fixed, 'remada-curvada')).toBeTruthy();
    const prev = previousExercise(fixed, { id: 'remada-curvada' }, exerciseNames(custom));
    expect(prev?.sets[0]?.kg).toBe(54);
    // depois de recarregar (JSON ida e volta) e rodar de novo: igual, sem mexer em nada
    const reload = JSON.parse(JSON.stringify(fixed)) as Workout[];
    expect(repairLegacyRefs(reload, custom, matchLibraryExercise)).toBe(reload);
  });
  it('o que não casa fica intacto e é listado', () => {
    const c = [{ ...custom[0]!, id: 'legacy-x', nome: 'Máquina Esquisita X' }];
    const rep: LegacyReport = { linked: new Map(), unmatched: new Set() };
    const h = [w('z', 1, ['legacy-x'])];
    expect(repairLegacyRefs(h, c, matchLibraryExercise, rep)).toBe(h);
    expect([...rep.unmatched]).toEqual(['Máquina Esquisita X']);
  });
});

import { mergeWorkouts } from '@/components/frangometro/complete-data';
describe('treino não é gravado duas vezes', () => {
  it('treino do app já enviado ao Hevy não volta como novo na leitura do Hevy', () => {
    const doApp = { ...w('app1', 1_000_000, ['remada-curvada']), origin: 'App', end: 1_000_000 + 3_600_000, externalIds: { hevy: 'H1' } } as Workout;
    const doHevy = { ...w('hevy-api:H1', 1_000_000 + 4000, ['remada-curvada']), end: 1_000_000 + 3_604_000, externalIds: { hevy: 'H1' } } as Workout;
    expect(mergeWorkouts([doApp], [doHevy])).toEqual([doApp]);
    expect(mergeWorkouts([doApp], [{ ...doHevy, externalIds: { hevy: 'H2' } }]).length).toBe(2);
  });
});

import { closeSessionReason } from '@/components/frangometro/workout-session-rules';
import { workoutDay, dateKey } from '@/components/frangometro/training-plan';
describe('iniciar treino só para testar', () => {
  it('treino iniciado e abandonado não entra no histórico nem marca o dia como treinado', () => {
    const hoje = Date.now();
    const sessao = { id: 's1', start: hoje, exercises: [{ sets: [{ done: false }, { done: false }] }] };
    expect(closeSessionReason(sessao, [], [], hoje + 3600_000)).toBeNull(); // ainda aberto, mas só como banner
    expect(closeSessionReason(sessao, [], [], hoje + 7 * 3600_000)).toBe('stale'); // esquecido vazio sai sozinho
    const d = dateKey(hoje);
    const plan = { start: d, days: [], exceptions: {} };
    expect(workoutDay(plan, [], [], d, d).status).toBe('none'); // só o histórico conta; a sessão aberta não entra
  });
});

import { forgetDeleted, withoutDeleted } from '@/components/frangometro/workout-session-rules';
import { mergeDoc } from '@/components/frangometro/sync-merge';
import { SYNC_KEYS } from '@/components/frangometro/cloud-sync';
describe('apagar treino não volta', () => {
  it('sem a lista de apagados a junta com a nuvem ressuscita o treino; com ela, não', () => {
    const teste = w('t1', Date.now(), ['remada-curvada']);
    const hoje = w('h1', Date.now() - 1, ['supino-reto-barra']);
    const local = [hoje]; // apaguei o teste neste aparelho
    const daNuvem = [hoje, teste]; // a nuvem ainda tem o teste
    const juntado = mergeDoc(local, daNuvem) as Workout[];
    expect(juntado.map(x => x.id)).toContain('t1'); // o bug
    const apagados = forgetDeleted([], ['t1']);
    expect(withoutDeleted(juntado, apagados).map(x => x.id)).toEqual(['h1']); // a correção
    expect(SYNC_KEYS).toContain('deleted-workouts');
    // depois de recarregar (JSON ida e volta) segue apagado
    expect(withoutDeleted(JSON.parse(JSON.stringify(juntado)), JSON.parse(JSON.stringify(apagados))).length).toBe(1);
  });
});
