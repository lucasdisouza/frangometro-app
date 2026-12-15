import { describe, expect, it } from 'vitest';
import { aggregateMicros, foodMicros, raelMicroLine, rescaleSnapshot, scaleMicros } from '@/components/frangometro/micronutrientes';
import { foods } from '@/components/frangometro/complete-data';
import { labelToFood, offToFood, packagedToPlate } from '@/components/frangometro/packaged-food-rules';
import { reconcileMealRecords } from '@/components/frangometro/meal-record-rules';
import type { Meal } from '@/components/frangometro/state';

describe('micronutrientes: biblioteca TACO', () => {
  it('594 dos 604 itens TACO casaram; estimativa nunca ganha micro', () => {
    const taco = foods.filter(f => f.fonte === 'TACO');
    expect(taco).toHaveLength(604);
    expect(taco.filter(f => 'taco_codigo' in f)).toHaveLength(594);
    expect(foods.filter(f => f.fonte !== 'TACO' && 'micros_100g' in f)).toHaveLength(0);
    // Sem casamento confiável fica sem micro (ausente != zero).
    for (const nome of ['Filé mignon grelhado', 'Vagem cozida', 'Quiabo cozido'])
      expect(foods.find(f => f.nome === nome)).not.toHaveProperty('micros_100g');
  });
  it('snapshot escala pelas gramas e preserva ausência', () => {
    const feijao = foods.find(f => f.nome === 'Feijão carioca cozido')!;
    const snap = foodMicros(feijao, 200)!;
    expect(snap.ferro).toBeCloseTo(2.58, 2);
    expect(snap).not.toHaveProperty('vita'); // TACO não analisou: ausente, não 0
    expect(foodMicros({ micros_100g: undefined }, 100)).toBeUndefined();
    expect(scaleMicros({ ferro_mg: 1 }, 0)).toBeUndefined();
    expect(rescaleSnapshot({ ferro: 2 }, 100, 50)).toEqual({ ferro: 1 });
  });
});

describe('micronutrientes: agregação honesta', () => {
  it('selo de cobertura e %VD só com cobertura >= 70% daquele micro', () => {
    const items = [
      { micros: { ferro: 7, calcio: 500 } },
      { micros: { ferro: 7 } },
      { micros: { ferro: 0 } },
      {}, // sem snapshot: não conta como zero
    ];
    const day = aggregateMicros(items);
    expect(day.itensTotal).toBe(4);
    expect(day.itensComDado).toBe(3);
    const ferro = day.linhas.find(l => l.key === 'ferro')!;
    expect(ferro.total).toBe(14);
    expect(ferro.itensComDado).toBe(3);
    expect(ferro.vdPercent).toBe(100); // 3/4 = 75% de cobertura, VD ferro 14 mg
    const calcio = day.linhas.find(l => l.key === 'calcio')!;
    expect(calcio.total).toBe(500);
    expect(calcio.vdPercent).toBeNull(); // 1/4: parcial não vira % do dia
    const zinco = day.linhas.find(l => l.key === 'zinco')!;
    expect(zinco.total).toBeNull(); // nenhum dado != 0
  });
  it('fala do Rael é qualitativa, sem carência nem suplemento', () => {
    const items = [{ micros: { ferro: 2, vitc: 30 } }];
    const line = raelMicroLine(items, aggregateMicros(items));
    expect(line).toMatch(/vitamina C/i);
    expect(line).not.toMatch(/carente|suplement|% absorvido/i);
    expect(raelMicroLine([], aggregateMicros([]))).toMatch(/Nada lançado/);
    expect(raelMicroLine([{}], aggregateMicros([{}]))).toMatch(/não invento/);
  });
});

describe('micronutrientes: industrializado', () => {
  it('Open Food Facts lê micros quando presentes (g -> mg/mcg) e descarta implausível', () => {
    const f = offToFood({ status: 1, product: { product_name: 'Iogurte', serving_quantity: 170, nutriments: {
      'energy-kcal_100g': 63, proteins_100g: 3.9, carbohydrates_100g: 5.4, fat_100g: 2.9,
      calcium_100g: 0.12, sodium_100g: 0.05, 'vitamin-a_100g': 0.00003, iron_100g: 5,
    } } }, '7891000100103')!;
    expect(f.micros_100g).toEqual({ calcio_mg: 120, sodio_mg: 50, vita_mcg: 30 }); // ferro 5000 mg/100g: fora
    const plate = packagedToPlate(f, 'id1');
    expect(plate.micros?.calcio).toBe(204); // snapshot da porção de 170 g
    const sem = offToFood({ status: 1, product: { product_name: 'X', nutriments: { 'energy-kcal_100g': 10, proteins_100g: 1, carbohydrates_100g: 1, fat_100g: 1 } } }, '1')!;
    expect(sem.micros_100g).toBeUndefined();
  });
  it('rótulo só guarda micro impresso; omitido continua ausente', () => {
    const f = labelToFood({ nome: 'Granola', porcao_g: 40, kcal_100g: 420, proteina_100g: 9, carbo_100g: 64, gordura_100g: 14, fibra_100g: 7, ferro_mg_100g: 2.1, sodio_mg_100g: 120 })!;
    expect(f.micros_100g).toEqual({ ferro_mg: 2.1, sodio_mg: 120 });
    const sem = labelToFood({ nome: 'Granola', porcao_g: 40, kcal_100g: 420, proteina_100g: 9, carbo_100g: 64, gordura_100g: 14, fibra_100g: 7 })!;
    expect(sem.micros_100g).toBeUndefined();
  });
});

describe('micronutrientes: snapshot no histórico', () => {
  it('espelho em records carrega o snapshot; registro antigo sem micro não é reescrito', () => {
    const nova: Meal = { id: 'm1', name: 'Almoço', detail: 'Feijão · 100 g', calories: 76, time: '12:00', at: '2026-12-15T15:00:00.000Z', micros: { ferro: 1.29 } };
    const records = reconcileMealRecords([nova], []);
    expect(JSON.parse(records[0]!.details!)).toMatchObject({ micros: { ferro: 1.29 } });
    const antiga: Meal = { id: 'm2', name: 'Almoço', detail: 'Arroz', calories: 128, time: '12:00', at: '2026-12-01T15:00:00.000Z' };
    const before = reconcileMealRecords([antiga], []);
    expect(reconcileMealRecords([antiga], before)).toBe(before); // idempotente, sem reescrever
    expect(JSON.parse(before[0]!.details!)).not.toHaveProperty('micros');
  });
});
