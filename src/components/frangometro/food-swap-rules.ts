// Troca de alimento identificado pela IA: só usa a base `foods` já existente.
import { foods, foodPortion, normalize, type FoodItem } from './complete-data';
import type { MealEstimateItem } from './rael-ai.types';
import { foodMicros } from './micronutrientes';

const searchable = foods.map((f) => ({ f, full: normalize(f.nome), words: f.nome.split(/[\s,/()-]+/).map(normalize).filter(Boolean) }));

// Busca: primeiro quem tem o texto inteiro no nome; depois quem tem todas as palavras,
// em qualquer ordem (assim "frango grelhado" acha "Frango, peito, sem pele, grelhado").
export function searchFoods(query: string, limit = 5): FoodItem[] {
  const q = normalize(query.trim());
  if (!q) return [];
  const terms = query.split(/[\s,/()-]+/).map(normalize).filter(Boolean);
  const whole = searchable.filter((x) => x.full.includes(q));
  const byWords = terms.length > 1 ? searchable.filter((x) => !x.full.includes(q) && terms.every((t) => x.words.some((w) => w.startsWith(t)))) : [];
  return [...whole, ...byWords].slice(0, limit).map((x) => x.f);
}

export function estimateFromFood(food: FoodItem, grams: number): MealEstimateItem {
  const micros = foodMicros(food, grams);
  return { name: food.nome, grams, ...foodPortion(food, grams), ...(micros ? { micros } : {}) };
}
