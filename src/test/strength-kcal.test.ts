import { describe, expect, it } from 'vitest';
import { strengthKcal, strengthMet } from '@/components/frangometro/activity-rules';
import { stravaActivityDescription } from '@/lib/sports-rules';

describe('calorias da musculação', () => {
  it('dados reais do LEGS de 02/12: 70 min, 12 séries, peso 105 kg (estimado)', () => {
    expect(strengthMet(12, 70)).toBeCloseTo(4.03, 2);
    expect(strengthKcal({ minutes: 70, workSets: 12, weightKg: 105 })).toBe(494);
  });
  it('sem peso mantém 5 kcal/min; densidade alta sobe até MET 6', () => {
    expect(strengthKcal({ minutes: 70, workSets: 12 })).toBe(350);
    expect(strengthMet(30, 60)).toBe(6);
    expect(strengthMet(5, 60)).toBe(4);
    expect(strengthKcal({ minutes: 0, workSets: 5, weightKg: 100 })).toBe(0);
  });
  it('descrição do Strava usa a nova conta', () => {
    const set = (done = true) => ({ kg: 60, reps: 12, done, type: 'N' }) as never;
    const w = { id: 'x', name: 'LEGS', start: 0, end: 70 * 60000, exercises: [{ id: 'a', sets: Array.from({ length: 12 }, () => set()) }] } as never;
    expect(stravaActivityDescription(w, {}, 105)).toContain('~494 kcal');
    expect(stravaActivityDescription(w, {})).toContain('~350 kcal');
  });
});
