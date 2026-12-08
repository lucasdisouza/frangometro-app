import { describe, expect, it } from 'vitest';
import { activityStatus, activitiesOn } from '@/components/frangometro/day-activity';
import { dailyScore } from '@/components/frangometro/meter-levels';

const base = { calories: 0, calorieGoal: 2000, protein: 0, proteinGoal: 150, water: 0, waterGoal: 2500, meals: 0 };
describe('ponto de Atividade do anel', () => {
  it('descanso no plano vale 25 sem registro, e a tela explica o motivo pela mesma regra', () => {
    const st = activityStatus(0, true);
    expect(st).toEqual({ full: true, reason: 'rest' });
    expect(dailyScore({ ...base, activityMinutes: 0, rest: true }).parts.Atividade).toBe(25);
    expect(activitiesOn([], [], '2026-11-28')).toEqual([]);
  });
  it('dia normal sem atividade vale 0; com 20 min vale 25', () => {
    expect(activityStatus(0, false).reason).toBe('none');
    expect(dailyScore({ ...base, activityMinutes: 0, rest: false }).parts.Atividade).toBe(0);
    expect(activityStatus(20, false).reason).toBe('minutes');
    expect(dailyScore({ ...base, activityMinutes: 20, rest: false }).parts.Atividade).toBe(25);
  });
});
