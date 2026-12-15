import { describe,it,expect } from 'vitest';
import { burnedKcal, energyBalance, dayElapsed, periodSaldo } from '../components/frangometro/daily-balance-rules';
import { emptyBase } from '../components/frangometro/personal-target-rules';
const day = (at: string | number) => new Date(at).toISOString().slice(0, 10);
describe('balanço = ingerido − (basal + treino líquido)', () => {
  it('kcal bruta perde o repouso; sem kcal estima (MET−1); musculação líquida pela densidade', () => {
    const recs = [
      { kind: 'activity', at: '2026-11-20T10:00:00Z', value: 30, details: JSON.stringify({ kcal: 150 }) },
      { kind: 'activity', at: '2026-11-20T12:00:00Z', value: 20 },
      { kind: 'activity', at: '2026-11-19T12:00:00Z', value: 99 },
    ];
    const w = [{ start: Date.parse('2026-11-20T15:00:00Z'), end: Date.parse('2026-11-20T16:00:00Z'), origin: 'App' }];
    // sem peso: bruta mantida (150) + 5/min líquido (100) + musculação 5/min (300)
    expect(burnedKcal(recs, w, day, '2026-11-20')).toBe(150 + 100 + 300);
    // com 80 kg: 150−40=110; (5−1)×80×20/60=107; musculação sem séries MET 4 → (4−1)×80×1=240
    expect(burnedKcal(recs, w, day, '2026-11-20', 80)).toBe(110 + 107 + 240);
  });
  it('atividade de força que repete treino do histórico não conta 2×; esporte legítimo conta', () => {
    const w = [{ start: Date.parse('2026-11-20T15:00:00Z'), end: Date.parse('2026-11-20T16:00:00Z'), origin: 'App', name: 'Push' }];
    const recs = [
      { kind: 'activity', at: '2026-11-20T15:05:00Z', value: 55, name: 'Push', details: JSON.stringify({ kcal: 300, sport: 'WeightTraining' }) },
      { kind: 'activity', at: '2026-11-20T16:10:00Z', value: 30, name: 'Patinação', details: JSON.stringify({ kcal: 200, sport: 'InlineSkate' }) },
    ];
    // só patinação líquida (200−40=160) + musculação líquida 240
    expect(burnedKcal(recs, w, day, '2026-11-20', 80)).toBe(160 + 240);
  });
  it('sem dados de base não inventa saldo', () => {
    expect(energyBalance(500, emptyBase, 200)).toEqual({ ingested: 500, basal: null, basalDay: null, burned: 200, spent: null, balance: null });
  });
  it('saldo do período usa a mesma definição do dia', () => {
    const base = { ...emptyBase, weight: 80, height: 180, age: 30, formula: 'Masculina' as const, activity: 'Sedentário' as const, objective: 'Manter' as const };
    // basal = 800+1125−150+5 = 1780
    expect(periodSaldo([{ ingested: 2000, burned: 220 }, { ingested: 1500, burned: 0 }], base)).toBe(0 + (1500 - 1780));
    expect(periodSaldo([], base)).toBeNull();
    expect(periodSaldo([{ ingested: 2000, burned: 0 }], emptyBase)).toBeNull();
  });
});

describe('gasto basal cresce ao longo do dia', () => {
  const base = { ...emptyBase, weight: 80, height: 180, age: 30, formula: 'Masculina' as const, activity: 'Sedentário' as const, objective: 'Manter' as const };
  it('meio-dia conta metade; dia passado conta tudo; futuro zero', () => {
    expect(dayElapsed('2026-11-20', '2026-11-20', new Date(2026, 10, 20, 12, 0))).toBe(0.5);
    expect(dayElapsed('2026-11-19', '2026-11-20', new Date(2026, 10, 20, 12, 0))).toBe(1);
    expect(dayElapsed('2026-11-21', '2026-11-20', new Date(2026, 10, 20, 12, 0))).toBe(0);
    const full = energyBalance(0, base, 0, 1);
    const half = energyBalance(0, base, 0, 0.5);
    expect(half.basal).toBe(Math.round((full.basalDay as number) * 0.5));
    expect(half.basalDay).toBe(full.basalDay);
  });
});
