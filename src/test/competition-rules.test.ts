import { describe, expect, it } from 'vitest';
import {
  challengeEnd, challengeStatus, checkinReactionSummary, cleanCheckinComment,
  cleanTeamName, cooperativeProgress,
  expectedWorkouts, standings, teamStandings, validWeeklyGoal,
  type Challenge, type Checkin, type Participant,
} from '@/lib/competition-rules';

const desafio: Challenge = {
  id: 'c1', groupId: 'g1', title: 'Frangada de janeiro', mode: 'constancia',
  startsOn: '2027-01-04', endsOn: '2027-01-17', cooperativeTargetPercent: 80,
}; // 14 dias = 2 semanas
const part = (userId: string, weeklyGoal: number, teamName: string | null = null): Participant =>
  ({ challengeId: 'c1', userId, weeklyGoal, teamName });
let seq = 0;
const check = (userId: string, localDate: string, kind: 'treino' | 'descanso' = 'treino', invalidated = false, hasPhoto = false): Checkin =>
  ({ id: `k${seq++}`, challengeId: 'c1', userId, localDate, kind, source: 'app', invalidated, hasPhoto });
const dias = (userId: string, ds: string[]) => ds.map(d => check(userId, d));

describe('competição: período e meta pessoal', () => {
  it('fim inclusivo, status e esperado pela meta de cada um', () => {
    expect(challengeEnd('2027-01-04', 7)).toBe('2027-01-10');
    expect(challengeEnd('2027-01-04', 30)).toBe('2027-02-02');
    expect(challengeStatus(desafio, '2027-01-03')).toBe('aguardando');
    expect(challengeStatus(desafio, '2027-01-10')).toBe('rolando');
    expect(challengeStatus(desafio, '2027-01-18')).toBe('encerrado');
    expect(expectedWorkouts(3, desafio)).toBe(6);
    expect(expectedWorkouts(6, desafio)).toBe(12);
    expect(validWeeklyGoal(0)).toBe(false);
    expect(validWeeklyGoal(7)).toBe(true);
    expect(validWeeklyGoal(8)).toBe(false);
    expect(cleanTeamName('  Time   Frango ')).toBe('Time Frango');
    expect(cleanTeamName('   ')).toBeNull();
  });
});

describe('competição: ranking por % da meta pessoal', () => {
  it('iniciante que bate a própria meta empata com avançado que bate a dele', () => {
    const rows = standings(desafio, [part('ini', 2), part('ava', 6)], [
      ...dias('ini', ['2027-01-04', '2027-01-06', '2027-01-11', '2027-01-13']),
      ...dias('ava', ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09',
        '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16']),
    ]);
    expect(rows.map(r => [r.userId, r.percent])).toEqual([['ava', 100], ['ini', 100]]);
    expect(rows[1]!.points).toBe(4 * 10 + 2 * 15); // treinos + bônus das 2 semanas
  });
  it('teto anti-excesso: treino além da meta não passa de 100% nem soma ponto', () => {
    const rows = standings(desafio, [part('a', 1)], dias('a',
      ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-11', '2027-01-12', '2027-01-13']));
    expect(rows[0]!.workouts).toBe(6);
    expect(rows[0]!.countedWorkouts).toBe(2);
    expect(rows[0]!.percent).toBe(100);
    expect(rows[0]!.points).toBe(2 * 10 + 2 * 15);
  });
  it('1 check-in por dia, descanso dá ponto sem inflar a meta, invalidado e fora do período fora', () => {
    const rows = standings(desafio, [part('a', 2)], [
      check('a', '2027-01-04', 'descanso'), check('a', '2027-01-04', 'treino'),
      check('a', '2027-01-05', 'descanso'),
      check('a', '2027-01-06', 'treino', true),
      check('a', '2027-02-01', 'treino'),
    ]);
    expect(rows[0]!.workouts).toBe(1);
    expect(rows[0]!.restDays).toBe(1);
    expect(rows[0]!.percent).toBe(25);
    expect(rows[0]!.points).toBe(10 + 5);
  });
});

describe('competição: foto de prova', () => {
  it('+2 por treino contado com foto; além da meta, oculta e descanso não somam', () => {
    const rows = standings(desafio, [part('a', 1)], [
      check('a', '2027-01-04', 'treino', false, true),
      check('a', '2027-01-05', 'treino', false, true),
      check('a', '2027-01-06', 'treino', false, true), // 3ª foto: além da meta do período (2)
      check('a', '2027-01-11', 'treino', false, false), // foto oculta/ausente
      check('a', '2027-01-12', 'descanso', false, true),
    ]);
    expect(rows[0]!.photos).toBe(2);
    expect(rows[0]!.photoBonus).toBe(4);
    expect(rows[0]!.points).toBe(2 * 10 + 5 + 2 * 15 + 4);
  });
});

describe('competição: cooperativo e equipes', () => {
  const rows = standings(desafio,
    [part('a', 2, 'Frangos'), part('b', 2, 'Frangos'), part('c', 2, 'Sofá')],
    [
      ...dias('a', ['2027-01-04', '2027-01-06', '2027-01-11', '2027-01-13']), // 100%
      ...dias('b', ['2027-01-04', '2027-01-11']), // 50%
      ...dias('c', ['2027-01-04', '2027-01-06', '2027-01-11']), // 75%
    ]);
  it('cooperativo é a média dos % e só fecha com gente dentro', () => {
    expect(cooperativeProgress(rows, 70)).toEqual({ percent: 75, targetPercent: 70, reached: true });
    expect(cooperativeProgress(rows, 80).reached).toBe(false);
    expect(cooperativeProgress([], 80).reached).toBe(false);
  });
  it('equipe compete pela média do % pessoal, não pelo volume', () => {
    const teams = teamStandings(rows);
    expect(teams.map(t => [t.teamName, t.percent, t.members])).toEqual([
      ['Frangos', 75, 2], ['Sofá', 75, 1],
    ]);
    expect(teamStandings(standings(desafio, [part('x', 2)], []))).toEqual([]);
  });
});

describe('comentários e reações no check-in', () => {
  it('comentário limpa espaços e corta em 200', () => {
    expect(cleanCheckinComment('  bora   frango \n ')).toBe('bora frango');
    expect(cleanCheckinComment('x'.repeat(300))).toHaveLength(200);
    expect(cleanCheckinComment('   ')).toBe('');
  });
  it('resumo de reações conta por tipo e marca a minha', () => {
    const r = checkinReactionSummary([
      { checkinId: 'k1', userId: 'a', kind: 'frango' },
      { checkinId: 'k1', userId: 'b', kind: 'frango' },
      { checkinId: 'k1', userId: 'me', kind: 'respeito' },
      { checkinId: 'k2', userId: 'a', kind: 'sofa-chorou' },
    ], 'k1', 'me');
    expect(r).toEqual({ counts: { frango: 2, respeito: 1 }, mine: 'respeito' });
    expect(checkinReactionSummary([], 'k1', 'me')).toEqual({ counts: {}, mine: null });
  });
});

describe('furos de borda', () => {
  const c30 = { id: 'c', groupId: 'g', title: 'T', mode: 'constancia' as const, startsOn: '2026-12-01', endsOn: '2026-12-30', cooperativeTargetPercent: 80 };
  it('30 dias: meta 7 espera 30 (não 35), meta 3 espera 13', () => {
    expect(expectedWorkouts(7, c30)).toBe(30);
    expect(expectedWorkouts(3, c30)).toBe(13);
  });
  it('descanso não vira farm de pontos além da folga da meta', () => {
    const p = [{ challengeId: 'c', userId: 'u', weeklyGoal: 1, teamName: null }];
    const ks = Array.from({ length: 7 }, (_, i) => ({
      id: String(i), challengeId: 'c', userId: 'u',
      localDate: `2026-12-0${i + 1}`, kind: i === 0 ? 'treino' as const : 'descanso' as const,
      source: 'manual' as const, invalidated: false,
    }));
    const c7 = { ...c30, endsOn: '2026-12-07' };
    // 1 treino (10) + bônus meta (15) + descanso teto 6×5=30
    expect(standings(c7, p, ks)[0]!.points).toBe(55);
    const p7 = [{ challengeId: 'c', userId: 'u', weeklyGoal: 7, teamName: null }];
    expect(standings(c7, p7, ks)[0]!.points).toBe(10);
  });
  it('equipe fragmentada por caixa/acento junta', () => {
    const rows = [
      { userId: 'a', teamName: 'Frangos', weeklyGoal: 3, workouts: 1, countedWorkouts: 1, expected: 3, percent: 33, points: 10, restDays: 0, lastCheckin: null, photos: 0, photoBonus: 0 },
      { userId: 'b', teamName: 'frangôs', weeklyGoal: 3, workouts: 1, countedWorkouts: 1, expected: 3, percent: 33, points: 10, restDays: 0, lastCheckin: null, photos: 0, photoBonus: 0 },
    ];
    expect(teamStandings(rows)).toHaveLength(1);
    expect(teamStandings(rows)[0]!.members).toBe(2);
  });
});
