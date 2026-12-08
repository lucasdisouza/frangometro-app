import { describe, expect, it } from 'vitest';
import { goalView, goalSentence, goalPace, newGoalProblem, dayCountTarget, defaultPlan, planFromAi, activeGoals, currentValue, type Goal, type GoalData, type GoalKind } from '../components/frangometro/goal-rules';
import { isNewGoal } from '../components/frangometro/goals-taf';
import type { JournalRecord } from '../components/frangometro/journal-data';

const TODAY = '2026-12-02';
const at = (d: string) => new Date(`${d}T10:00:00`).toISOString();
const rec = (kind: JournalRecord['kind'], d: string, value: number, name = 'x', details?: string): JournalRecord => ({ id: `${kind}${d}${value}${name}`, at: at(d), kind, name, value, unit: '', source: 'registro manual', ...(details ? { details } : {}) });
const base = (o: Partial<GoalData> = {}): GoalData => ({ records: [], workouts: [], meals: [], profile: { calories: 2000, protein: 150, water: 3000 }, weightNow: null, exerciseNames: new Map(), metricNames: new Map([['braco', 'Braço direito']]), ...o });
const g = (kind: GoalKind, target: number, o: Partial<Goal> = {}): Goal & { kind: GoalKind } => ({ id: '1', name: 'n', target, current: 0, unit: '', start: '2026-11-01', end: '2027-03-01', kind, plan: [], ...o });

describe('objetivos com número, prazo e plano', () => {
  it('a meta vira uma frase clara', () => {
    expect(goalSentence(g('weight', 77, { startValue: 82 }), base())).toBe('Perder 5 kg até 01/03/2027 (de 82 para 77 kg)');
    expect(goalSentence(g('measure', 40, { startValue: 38, metricId: 'braco' }), base())).toBe('Ganhar 2 cm de braço direito até 01/03/2027 (para 40 cm)');
    expect(goalSentence(g('activity', 50, { sport: 'corrida', count: 'km' }), base())).toMatch(/50 km no total até 01\/03\/2027/);
    expect(goalSentence(g('custom', 6, { name: 'Ler livros', unit: 'livros', mode: 'soma' }), base())).toBe('Ler livros: 6 livros até 01/03/2027');
  });
  it('corrida conta só atividades de corrida, em km, desde o início da meta', () => {
    const d = base({ records: [rec('activity', '2026-11-05', 30, 'Corrida', JSON.stringify({ sport: 'Run', distance: 5.2 })), rec('activity', '2026-11-10', 40, 'Patins', JSON.stringify({ sport: 'InlineSkate', distance: 12 })), rec('activity', '2026-10-20', 30, 'Corrida', JSON.stringify({ sport: 'Run', distance: 8 }))] });
    expect(currentValue(g('activity', 50, { sport: 'corrida', count: 'km' }), d, TODAY)).toBe(5.2);
    expect(currentValue(g('activity', 10, { sport: 'patins', count: 'vezes' }), d, TODAY)).toBe(1);
  });
  it('meta livre mede de verdade: soma os registros ou vale o último', () => {
    expect(currentValue(g('custom', 6, { mode: 'soma', unit: 'livros', log: [{ at: at('2026-11-10'), value: 1 }, { at: at('2026-11-20'), value: 2 }] }), base(), TODAY)).toBe(3);
    expect(currentValue(g('custom', 120, { mode: 'valor', unit: 's', startValue: 40, log: [{ at: at('2026-11-10'), value: 60 }, { at: at('2026-11-20'), value: 75 }] }), base(), TODAY)).toBe(75);
  });
  it('medida usa o último registro dela', () => {
    const d = base({ records: [rec('metric', '2026-11-02', 38, 'Braço', 'braco'), rec('metric', '2026-11-25', 39, 'Braço', 'braco')] });
    const v = goalView(g('measure', 40, { startValue: 38, metricId: 'braco', unit: 'cm' }), d, TODAY);
    expect(v.current).toBe(39); expect(v.fraction).toBeCloseTo(0.5);
  });
  it('ritmo semanal e aviso quando o peso cai rápido demais', () => {
    expect(goalPace('weight', 82, 77, TODAY, '2027-03-01', 'kg')?.warning).toBe('');
    expect(goalPace('weight', 82, 72, TODAY, '2026-12-30', 'kg')?.warning).toMatch(/Ritmo puxado/);
    expect(goalPace('activity', 0, 50, TODAY, '2026-12-30', 'km')?.text).toBe('≈12,5 km por semana');
  });
  it('não salva sem prazo, sem número ou sem valor de partida', () => {
    expect(newGoalProblem({ ...g('weight', 77, { startValue: 82 }), end: '' }, TODAY)).toMatch(/prazo/);
    expect(newGoalProblem(g('weight', 77), TODAY)).toMatch(/valor de hoje/);
    expect(newGoalProblem(g('custom', 6, { name: '', unit: 'livros', mode: 'soma' }), TODAY)).toMatch(/alcançar/);
    expect(newGoalProblem(g('custom', 6, { name: 'Ler', unit: '', mode: 'soma' }), TODAY)).toMatch(/como mede/);
    expect(newGoalProblem(g('weight', 77, { startValue: 82 }), TODAY)).toBeNull();
  });
  it('dias por semana viram um total até o prazo', () => { expect(dayCountTarget(5, '2026-12-01', '2026-12-28')).toBe(20); });
  it('plano de ação: padrão sem IA e resposta do Rael validada', () => {
    expect(defaultPlan(g('weight', 77, { startValue: 82 }), '≈0,4 kg por semana').length).toBeGreaterThanOrEqual(3);
    expect(planFromAi({ passos: ['Correr terça e quinta', 'Longão no sábado'] })).toEqual(['Correr terça e quinta', 'Longão no sábado']);
    expect(planFromAi({ passos: ['só um'] })).toBeNull();
    expect(planFromAi('lixo')).toBeNull();
  });
  it('Hoje mostra só metas ativas, a de prazo mais perto primeiro', () => {
    const list = activeGoals([g('custom', 6, { id: 'a', name: 'Ler', unit: 'livros', mode: 'soma', end: '2027-05-01' }), g('custom', 6, { id: 'b', name: 'Meditar', unit: 'vezes', mode: 'soma', end: '2026-12-20' }), g('custom', 6, { id: 'c', name: 'Velha', unit: 'x', mode: 'soma', end: '2026-11-20' })], base(), TODAY);
    expect(list.map(x => x.g.id)).toEqual(['b', 'a']);
  });
  it('objetivos antigos continuam como estavam (sem plano nem edição nova)', () => {
    expect(isNewGoal(g('workouts_week', 4))).toBe(false);
    expect(isNewGoal(g('custom', 10))).toBe(false);
    const { plan: _p, ...oldWeight } = g('weight', 77, { startValue: 82 }); void _p;
    expect(isNewGoal(oldWeight)).toBe(false);
    expect(isNewGoal(g('weight', 77, { startValue: 82 }))).toBe(true);
    expect(isNewGoal(g('activity', 50, { sport: 'corrida', count: 'km' }))).toBe(true);
  });
});

import { buildMetas, metasDays, todayIn } from '../lib/painel-metas';
describe('metas no Painel (só leitura)', () => {
  it('manda frase, progresso de 0 a 1, prazo e plano; ignora vencidas', () => {
    const goals = [g('custom', 6, { id: 'a', name: 'Ler livros', unit: 'livros', mode: 'soma', plan: ['Ler 20 min por dia'], log: [{ at: at('2026-11-10'), value: 3 }] }), g('custom', 6, { id: 'b', name: 'Velha', unit: 'x', mode: 'soma', end: '2026-10-01' })];
    const out = buildMetas(goals, base(), TODAY);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: 'a', tipo: 'custom', frase: 'Ler livros: 6 livros até 01/03/2027', alvo: 6, unidade: 'livros', prazo: '2027-03-01', atual: 3, progresso: 0.5, plano: ['Ler 20 min por dia'] });
  });
  it('pede histórico desde a meta ativa mais antiga, até 400 dias', () => {
    expect(metasDays([g('weight', 77, { start: '2026-11-02' })], TODAY)).toBe(31);
    expect(metasDays([], TODAY)).toBe(0);
    expect(todayIn('America/Bahia', new Date('2026-12-03T01:00:00Z'))).toBe('2026-12-02');
  });
});
