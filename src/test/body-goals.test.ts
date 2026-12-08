import { describe, expect, it } from 'vitest';
import { bodyGoalProgress, bodySeries, bodyValueProblem } from '../components/frangometro/body-goal-rules';
import { dailyBalance } from '../components/frangometro/daily-balance-rules';
import { emptyBase, type BaseData } from '../components/frangometro/personal-target-rules';
import type { JournalRecord } from '../components/frangometro/journal-data';

const record = (id: string, kind: JournalRecord['kind'], name: string, value: number, unit: string, at: string, details?: string): JournalRecord => ({ id, kind, name, value, unit, at, source: 'registro manual', ...(details ? { details } : {}) });

describe('metas corporais', () => {
 it('ordena os registros pela data e separa gordura de massa magra', () => {
  const records = [
   record('2', 'metric', 'Gordura corporal', 24, '%', '2026-11-17T12:00:00.000Z', 'body-fat'),
   record('1', 'metric', 'Gordura corporal', 25, '%', '2026-11-10T12:00:00.000Z', 'body-fat'),
   record('3', 'metric', 'Massa magra', 60, 'kg', '2026-11-17T12:00:00.000Z', 'lean-mass'),
  ];
  expect(bodySeries(records, 'fat').map(entry => entry.value)).toEqual([25, 24]);
  expect(bodySeries(records, 'lean').map(entry => entry.value)).toEqual([60]);
 });

 it('calcula 60% de progresso na redução de 90 para 75 kg', () => {
  expect(bodyGoalProgress(90, 81, 75)).toEqual({ percent: 60, remaining: 6 });
 });

 it('calcula 50% de progresso no ganho de massa magra de 50 para 56 kg', () => {
  expect(bodyGoalProgress(50, 53, 56)).toEqual({ percent: 50, remaining: 3 });
 });

 it('não inventa progresso sem ponto inicial, atual ou objetivo', () => {
  expect(bodyGoalProgress(null, 80, 75)).toBeNull();
  expect(bodyGoalProgress(80, null, 75)).toBeNull();
  expect(bodyGoalProgress(80, 80, null)).toBeNull();
 });

 it('valida os limites de cada indicador', () => {
  expect(bodyValueProblem('weight', 29)).not.toBeNull();
  expect(bodyValueProblem('fat', 25)).toBeNull();
  expect(bodyValueProblem('fat', 71)).not.toBeNull();
  expect(bodyValueProblem('lean', 60)).toBeNull();
 });
});

describe('peso e balanço', () => {
 it('atualiza o gasto e o saldo quando o peso muda de 80 para 70 kg', () => {
  const base: BaseData = { ...emptyBase, weight: 80, height: 175, age: 30, formula: 'Masculina', activity: 'Sedentário', objective: 'Manter', targetWeight: 75 };
  expect(dailyBalance(1800, base)).toEqual({ ingested: 1800, spent: 2099, balance: -299 });
  expect(dailyBalance(1800, { ...base, weight: 70 })).toEqual({ ingested: 1800, spent: 1979, balance: -179 });
 });
});
