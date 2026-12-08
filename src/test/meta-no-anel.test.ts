import { describe, expect, it } from 'vitest';
import { focusGoal, goalRingText, goalRaelLine, goalView, type Goal, type GoalData, type GoalKind } from '../components/frangometro/goal-rules';
import { goalTurn, weekKey, GOAL_SLOT_MS } from '../components/frangometro/goal-rael-rules';

const TODAY = '2026-12-02';
const base = (o: Partial<GoalData> = {}): GoalData => ({ records: [], workouts: [], meals: [], profile: { calories: 2000, protein: 150, water: 3000 }, weightNow: null, exerciseNames: new Map(), metricNames: new Map(), ...o });
const g = (id: string, kind: GoalKind, target: number, o: Partial<Goal> = {}): Goal => ({ id, name: 'n', target, current: 0, unit: '', start: '2026-11-01', end: '2027-03-01', kind, plan: [], ...o });

describe('meta como 6º anel da Hoje', () => {
  it('sem meta ativa não há foco', () => {
    expect(focusGoal([], base(), TODAY)).toBeNull();
  });
  it('escolhe a mais atrasada e conta as outras', () => {
    const weight = g('a', 'weight', 77, { startValue: 82, end: '2027-03-01' });
    const custom = g('b', 'custom', 10, { name: 'Ler', unit: 'livros', mode: 'soma', start: '2026-11-01', end: '2026-12-10' });
    const f = focusGoal([weight, custom], base({ weightNow: 81 }), TODAY);
    expect(f?.others).toBe(1);
    expect(f?.v.status).toBe('behind');
    expect(f?.g.id).toBe('b');
  });
  it('anel mostra 2/4 em metas da semana e % nas demais', () => {
    expect(goalRingText({ ...goalView(g('a', 'custom', 10, { mode: 'soma', log: [{ at: new Date('2026-11-10T10:00:00').toISOString(), value: 5 }] }), base(), TODAY) })).toBe('50%');
    expect(goalRingText({ period: 'week', current: 2, target: 4, fraction: 0.5 } as never)).toBe('2/4');
  });
  it('a fala do Rael diz o que falta e o ritmo', () => {
    expect(goalRaelLine('Treinar 4 dias por semana', { leftText: 'Faltam 2 dias', status: 'on' } as never)).toBe('Treinar 4 dias por semana: faltam 2 dias. Você está no ritmo.');
    expect(goalRaelLine('X', { leftText: 'Faltam 3 kg', status: 'behind' } as never)).toMatch(/apertado/);
  });
  it('Rael fala da meta em metade das janelas e sugere criar só uma vez por semana', () => {
    const even = 10 * GOAL_SLOT_MS, odd = 11 * GOAL_SLOT_MS, wk = weekKey(TODAY);
    expect(goalTurn(even, true, true, '', wk)).toBe('goal');
    expect(goalTurn(odd, true, true, '', wk)).toBeNull();
    expect(goalTurn(odd, false, false, '2026-11-23', wk)).toBe('suggest');
    expect(goalTurn(odd, false, false, wk, wk)).toBeNull();
    expect(goalTurn(even, false, true, '', wk)).toBeNull();
  });
  it('semana começa na segunda', () => {
    expect(weekKey('2026-12-02')).toBe('2026-11-30');
    expect(weekKey('2026-12-06')).toBe('2026-11-30');
  });
});
