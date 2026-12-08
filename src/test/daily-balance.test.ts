import { describe,it,expect } from 'vitest';
import { dailyBalance } from '../components/frangometro/daily-balance-rules';
import { emptyBase } from '../components/frangometro/personal-target-rules';
describe('balanço do dia',()=>{
 it('compara ingerido com gasto, não com a meta de perda',()=>{
  const result=dailyBalance(1800,{...emptyBase,weight:80,height:180,age:30,formula:'Masculina',activity:'Sedentário',objective:'Perder',pace:.25});
  expect(result).toEqual({ingested:1800,spent:2136,balance:-336});
 });
 it('não inventa gasto ou saldo quando faltam os dados',()=>{
  expect(dailyBalance(500,emptyBase)).toEqual({ingested:500,spent:null,balance:null});
 });
});
import { burnedKcal, energyBalance, dayElapsed } from '../components/frangometro/daily-balance-rules';
describe('balanço = ingerido − (basal + treino)', () => {
  const day = (at: string | number) => new Date(at).toISOString().slice(0, 10);
  it('usa kcal do Strava, senão 5 kcal/min, e soma treinos do app', () => {
    const recs = [
      { kind: 'activity', at: '2026-11-20T10:00:00Z', value: 30, details: JSON.stringify({ kcal: 150 }) },
      { kind: 'activity', at: '2026-11-20T12:00:00Z', value: 20 },
      { kind: 'activity', at: '2026-11-19T12:00:00Z', value: 99 },
    ];
    const w = [{ start: Date.parse('2026-11-20T15:00:00Z'), end: Date.parse('2026-11-20T16:00:00Z'), origin: 'App' }];
    expect(burnedKcal(recs, w, day, '2026-11-20')).toBe(150 + 100 + 300);
  });
  it('sem dados de base não inventa saldo', () => {
    expect(energyBalance(500, emptyBase, 200)).toEqual({ ingested: 500, basal: null, basalDay: null, burned: 200, spent: null, balance: null });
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
