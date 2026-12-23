import { describe, expect, it } from 'vitest';
import {
  enrichEstimateItem, estimateMealNutrients, estimateMicrosForMeal,
  matchFoodByName, microsLine, parseMealDetail, sanitizeMicros, sumMicros,
} from '@/components/frangometro/nutrient-estimate';
import { scaleEstimate } from '@/components/frangometro/estimate-rules';
import { estimateFromFood } from '@/components/frangometro/food-swap-rules';
import { foods } from '@/components/frangometro/complete-data';
import { mealPrompt, mealSchema } from '@/components/frangometro/gemini-device';
import { sanitizeMeal } from '@/components/frangometro/meal-sanitize';

describe('nutrientes estimados: casamento com a base', () => {
  it('casa nome da IA com alimento da base, sem trocar o alimento', () => {
    expect(matchFoodByName('arroz branco cozido')?.nome).toBe('Arroz branco cozido');
    expect(matchFoodByName('frango grelhado')?.nome).toBe('Peito de frango grelhado');
    expect(matchFoodByName('ovo cozido')?.nome).toBe('Ovo inteiro cozido');
    expect(matchFoodByName('maçã')?.nome).toContain('Maçã'); // nunca macarrão por prefixo
    expect(matchFoodByName('queijo mussarela')?.nome).toBe('Queijo muçarela');
    expect(matchFoodByName('amendoim')?.nome).toBe('Amendoim torrado'); // não pasta de amendoim
    expect(matchFoodByName('pão de forma')?.nome).toBe('Pão de forma tradicional');
    // Token que muda o alimento sem a pessoa pedir: não casa.
    expect(matchFoodByName('bife grelhado')).toBeNull();
    expect(matchFoodByName('prato misterioso da casa')).toBeNull();
  });

  it('item da IA ganha proteína/macros/micros da base nas gramas estimadas', () => {
    const item = enrichEstimateItem({
      name: 'feijão carioca cozido', grams: 200,
      calories: 999, protein: 99, carbs: 99, fat: 99, fiber: 99,
      micros: { vitc: 5, ferro: 50 },
    });
    expect(item.calories).toBe(152); // 76 kcal/100 g × 2, não o chute da IA
    expect(item.protein).toBe(9.6);
    expect(item.micros?.ferro).toBeCloseTo(2.58, 2); // TACO manda
    expect(item.micros?.potassio).toBeCloseTo(509.2, 1);
    expect(item.micros?.vitc).toBe(0); // TACO analisou: 0 é dado, não ausência
  });

  it('sem casamento, ficam macros e micros estimados pela IA, com teto', () => {
    const item = enrichEstimateItem({
      name: 'prato misterioso da casa', grams: 300,
      calories: 600, protein: 30, carbs: 50, fat: 25, fiber: 4,
      micros: { ferro: 3.2, calcio: 99999, sodio: -5 },
    });
    expect(item.protein).toBe(30);
    expect(item.micros).toEqual({ ferro: 3.2 }); // implausível/negativo fora
  });

  it('mudar gramas reescala macros e micros juntos', () => {
    const item = enrichEstimateItem({ name: 'banana prata', grams: 100, calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
    const dobro = scaleEstimate(item, 200);
    expect(dobro.protein).toBeCloseTo(item.protein * 2, 1);
    expect(dobro.micros?.potassio).toBeCloseTo((item.micros?.potassio ?? 0) * 2, 1);
    const trocado = estimateFromFood(foods.find(f => f.nome === 'Feijão carioca cozido')!, 100);
    expect(trocado.micros?.ferro).toBeCloseTo(1.29, 2);
  });
});

describe('nutrientes estimados: refeição lançada', () => {
  it('refeição zerada ganha proteína/macros/micros pelo nome e gramas', () => {
    const meal = estimateMealNutrients({
      detail: 'Peito de frango grelhado · 150 g', calories: 0,
      protein: 0, carbs: 0, fat: 0, fiber: 0,
    });
    expect(meal.protein).toBeGreaterThan(40);
    expect(meal.calories).toBeGreaterThan(200);
    expect(meal.micros?.potassio).toBeGreaterThan(0);
  });

  it('valor informado nunca é sobrescrito; micros ausentes são completados', () => {
    const meal = estimateMealNutrients({
      detail: 'Arroz branco cozido · 100 g', calories: 200,
      protein: 10, carbs: 30, fat: 5, fiber: 2,
    });
    expect(meal.protein).toBe(10);
    expect(meal.calories).toBe(200);
    expect(meal.micros?.zinco).toBeCloseTo(0.49, 2);
  });

  it('item antigo sem snapshot estima micros pelo detalhe; sem gramas, sem inventar', () => {
    expect(parseMealDetail('Feijão carioca cozido · 80 g')).toEqual({ name: 'Feijão carioca cozido', grams: 80 });
    expect(estimateMicrosForMeal({ detail: 'Feijão carioca cozido · 80 g' })?.ferro).toBeCloseTo(1.03, 2);
    expect(estimateMicrosForMeal({ detail: 'Almoço na rua' })).toBeUndefined();
    // Snapshot parcial é completado pela base, sem perder o que só a IA estimou.
    const merged = estimateMicrosForMeal({ detail: 'Arroz branco cozido · 100 g', micros: { vita: 12 } });
    expect(merged?.vita).toBe(12);
    expect(merged?.zinco).toBeCloseTo(0.49, 2);
  });

  it('retroativo: formatos antigos de detalhe também estimam (ontem não fica 0/16)', () => {
    // Sem separador, com traço, favorito com porção e porção ajustada pelo Papo.
    expect(parseMealDetail('Feijão carioca cozido 80g')).toEqual({ name: 'Feijão carioca cozido', grams: 80 });
    expect(parseMealDetail('Feijão carioca cozido - 80 g')).toEqual({ name: 'Feijão carioca cozido', grams: 80 });
    expect(parseMealDetail('Feijão carioca cozido · 80 g · 1 porção')).toEqual({ name: 'Feijão carioca cozido', grams: 80 });
    expect(parseMealDetail('Feijão carioca cozido · 80 g · Porção ajustada × 1,5')).toEqual({ name: 'Feijão carioca cozido', grams: 120 });
    expect(estimateMicrosForMeal({ detail: 'Feijão carioca cozido · 80 g · 1 porção' })?.ferro).toBeCloseTo(1.03, 2);
    // Sem gramas: porção inferida pela caloria registrada do próprio item.
    const semGramas = estimateMicrosForMeal({ detail: 'Feijão carioca cozido', calories: 61 });
    expect(semGramas?.ferro).toBeGreaterThan(0.5);
    // Sem âncora nenhuma (sem gramas e sem caloria) continua sem inventar.
    expect(estimateMicrosForMeal({ detail: 'Feijão carioca cozido' })).toBeUndefined();
    expect(estimateMicrosForMeal({ detail: 'Arroz + feijão', calories: 400 })).toBeUndefined();
  });

  it('sanitize trava micros implausíveis e soma preserva ausência', () => {
    expect(sanitizeMicros({ ferro: 3, calcio: 99999, lixo: 1 })).toEqual({ ferro: 3 });
    const clean = sanitizeMeal({ name: 'Almoço', detail: 'x', calories: 100, micros: { ferro: 2, sodio: 999999 } });
    expect(clean.micros).toEqual({ ferro: 2 });
    expect(sumMicros([{ micros: { ferro: 1 } }, {}])).toEqual({ ferro: 1 });
    expect(microsLine({ ferro: 2.58, calcio: 53 })).toContain('ferro');
    expect(microsLine(undefined)).toBe('');
  });
});

describe('nutrientes estimados: IA pede e devolve micros', () => {
  it('prompt pede micros da porção e schema aceita, sem derrubar sem eles', () => {
    expect(mealPrompt).toContain('micros:{ferro,calcio,potassio,magnesio,zinco,sodio,vitc,vita}');
    const com = mealSchema.parse({
      items: [{ name: 'Ovo cozido', grams: 50, calories: 78, protein: 6.3, carbs: 0.6, fat: 5.3, fiber: 0, micros: { ferro: '0,9', calcio: 28, vita: 80 } }],
      confidence: 'alta', note: '',
    });
    expect(com.items[0]?.micros).toMatchObject({ ferro: 0.9, calcio: 28, vita: 80 });
    const sem = mealSchema.parse({
      items: [{ name: 'Ovo cozido', grams: 50, calories: 78, protein: 6.3, carbs: 0.6, fat: 5.3, fiber: 0, micros: 'muito ferro' }],
      confidence: 'alta', note: '',
    });
    expect(sem.items[0]?.protein).toBe(6.3); // micro malformado não derruba o item
  });
});
