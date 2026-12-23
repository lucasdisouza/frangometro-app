// Nutrientes estimados a partir da refeição: a IA identifica alimento e gramas,
// a base (TACO + estimativas curadas) preenche proteína/macros/micros quando o
// nome casa com confiança; sem casamento, valem os micros estimados pela IA.
// Estimativa sempre rotulada como estimativa nas telas — nunca dado de exame.
import { foods, foodPortion, type FoodItem } from './complete-data';
import { foodMicros, MICRO_INFO, type MicroKey, type MicroSnapshot } from './micronutrientes';
import type { MealEstimateItem } from './rael-ai.types';

const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'sem', 'e', 'a', 'o', 'em', 'no', 'na', 'ao', 'a', 'para', 'tipo']);
// Grafias e flexões que a IA usa e a base escreve de outro jeito.
const SYN: Record<string, string> = {
  mussarela: 'mucarela', mocarela: 'mucarela', muzarela: 'mucarela',
  grelhada: 'grelhado', cozida: 'cozido', assada: 'assado', frita: 'frito',
  refogada: 'refogado', torrada: 'torrado', crua: 'cru', desfiada: 'desfiado',
  moida: 'moido', mexida: 'mexido', mexidos: 'mexido', cozidos: 'cozido',
  ovos: 'ovo', claras: 'clara', file: 'file', bife: 'bife',
  aipim: 'mandioca', macaxeira: 'mandioca', jerimum: 'abobora',
  refrigerante: 'refrigerante', suco: 'suco',
};
// Token extra que muda o alimento: se a base tem e a pessoa não pediu, não casa.
const HARD_PENALTY = new Set([
  'figado', 'clara', 'pasta', 'light', 'diet', 'zero', 'soja', 'vegano', 'vegana',
  'desnatado', 'desnatada', 'semidesnatado', 'instantaneo', 'chips', 'pate',
  'recheado', 'recheada', 'empanado', 'empanada', 'xarope', 'condensado',
]);
// Token extra que só afasta: ingrediente/preparo não pedido perde pro alimento comum.
const SOFT_PENALTY = new Set([
  'integral', 'sem', 'molho', 'frito', 'cru', 'po', 'concentrado', 'isolado',
  'aveia', 'chocolate', 'queijo', 'presunto', 'frango', 'carne', 'atum',
  'banana', 'cenoura', 'brocolis', 'coco', 'leite', 'ovo', 'bacon', 'calabresa',
  'cobertura', 'achocolatado', 'granola', 'acucar', 'mel', 'canela', 'codorna',
  'peru', 'pato', 'cabra', 'bufala', 'gluten', 'aveia',
]);

export function foodTokens(name: string): string[] {
  return name
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !STOP.has(t))
    .map((t) => SYN[t] ?? t);
}

const searchable = foods.map((food) => ({ food, tokens: foodTokens(food.nome) }));

/**
 * Casa o nome que a IA/pessoa deu com um alimento da base.
 * Exige todas as palavras do pedido no nome da base (palavra inteira, nunca
 * prefixo: "maçã" não vira "macarrão") e prefere o nome mais curto e sem
 * token que muda o alimento ("bife grelhado" não vira fígado).
 */
export function matchFoodByName(name: string): FoodItem | null {
  const query = foodTokens(name.replace(/\d+(?:[.,]\d+)?\s*(g|kg|ml|un|unidades?|fatias?|colheres?)\b/gi, ' '));
  if (!query.length || query.length > 6) return null;
  let best: { food: FoodItem; score: number } | null = null;
  for (const { food, tokens } of searchable) {
    if (!query.every((t) => tokens.includes(t))) continue;
    const extras = tokens.filter((t) => !query.includes(t));
    if (extras.some((t) => HARD_PENALTY.has(t))) continue;
    // Nome exato e curto ganha; TACO com micros desempata a favor do dado.
    let score = 100 - extras.reduce((n, t) => n + (SOFT_PENALTY.has(t) ? 25 : 12), 0) - tokens.length;
    if (tokens.length === query.length) score += 40;
    if (tokens[0] === query[0]) score += 8;
    // Curado é o alimento comum brasileiro; TACO invertido ("Pão, glúten, forma") é tabela crua.
    if (food.fonte === 'ESTIMATIVA') score += 6;
    if (food.fonte === 'TACO') score += 2;
    if ('micros_100g' in food && food.micros_100g) score += 2;
    if (!best || score > best.score) best = { food, score };
  }
  return best && best.score >= 55 ? best.food : null;
}

// Tetos plausíveis por item lançado (totais da porção, não por 100 g).
export const MICRO_CAPS: Record<MicroKey, number> = {
  ferro: 60, calcio: 4000, potassio: 12000, magnesio: 2000,
  zinco: 80, sodio: 15000, vitc: 2000, vita: 10000,
};

/** Limpa micros vindos da IA/registro: só chave conhecida, número finito, dentro do teto. */
export function sanitizeMicros(micros: unknown): MicroSnapshot | undefined {
  if (!micros || typeof micros !== 'object') return undefined;
  const out: MicroSnapshot = {};
  for (const { key } of MICRO_INFO) {
    const v = (micros as Record<string, unknown>)[key];
    const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(',', '.')) : NaN;
    if (Number.isFinite(n) && n >= 0 && n <= MICRO_CAPS[key]) out[key] = Math.round(n * 100) / 100;
  }
  return Object.keys(out).length ? out : undefined;
}

/** Base manda onde tem dado; IA completa só o que falta (ex.: vitamina A/C fora da TACO). */
export function mergeMicros(base: MicroSnapshot | undefined, fallback: MicroSnapshot | undefined): MicroSnapshot | undefined {
  const merged = { ...sanitizeMicros(fallback), ...sanitizeMicros(base) };
  return Object.keys(merged).length ? merged : undefined;
}

/**
 * Item da IA com nutrientes completos: casando com a base, proteína/macros e
 * micros saem da tabela nas gramas estimadas; sem casamento, ficam os valores
 * da IA (macros + micros estimados por ela).
 */
export function enrichEstimateItem(item: MealEstimateItem): MealEstimateItem {
  const grams = Number.isFinite(item.grams) && item.grams > 0 ? item.grams : 100;
  const food = matchFoodByName(item.name);
  const aiMicros = sanitizeMicros(item.micros);
  if (!food) return { ...item, grams, ...(aiMicros ? { micros: aiMicros } : { micros: undefined }) };
  const micros = mergeMicros(foodMicros(food, grams), aiMicros);
  return {
    ...item,
    grams,
    ...foodPortion(food, grams),
    ...(micros ? { micros } : { micros: undefined }),
  };
}

export function enrichEstimateItems(items: MealEstimateItem[]): MealEstimateItem[] {
  return items.map(enrichEstimateItem);
}

/**
 * "Arroz branco cozido · 150 g" -> { name, grams }. Aceita os formatos que os
 * registros antigos realmente têm: sem separador ("Feijão 80g"), com traço,
 * favorito ("Arroz · 150 g · 1 porção") e porção ajustada pelo Papo
 * ("... · 150 g · Porção ajustada × 1,5", gramas multiplicadas). Sem gramas
 * no texto, null — quem chama pode inferir pelas calorias registradas.
 */
export function parseMealDetail(detail: string): { name: string; grams: number } | null {
  let text = detail.trim();
  let factor = 1;
  const adjusted = /\s*·\s*por[çc][ãa]o ajustada\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*$/i.exec(text);
  if (adjusted) {
    factor = Number(adjusted[1]!.replace(',', '.')) || 1;
    text = text.slice(0, adjusted.index).trim();
  }
  // Sufixo de favorito sem gramas ("· 1 porção", "· 2 unidades") não é peso.
  text = text.replace(/\s*·\s*\d+(?:[.,]\d+)?\s*(por[çc][ãa]o|por[çc][õo]es|unidade|unidades|fatia|fatias|colher|colheres)\s*$/i, '').trim();
  const m = /^(.*?)(?:\s*·\s*|\s*[-–]\s*|\s+)(\d+(?:[.,]\d+)?)\s*(g|kg|ml)\s*$/i.exec(text);
  if (!m) return null;
  const name = m[1]!.trim();
  const amount = Number(m[2]!.replace(',', '.'));
  const grams = (m[3]!.toLowerCase() === 'kg' ? amount * 1000 : amount) * factor;
  return name && grams > 0 && grams <= 10000 ? { name, grams } : null;
}

export type MealNutrients = {
  detail: string; name?: string; calories: number;
  protein?: number | undefined; carbs?: number | undefined; fat?: number | undefined; fiber?: number | undefined;
  micros?: MicroSnapshot | undefined;
};

/**
 * Micros de um item já lançado (retroativo): snapshot guardado, ou estimativa
 * da base pelo nome+gramas do detalhe. Sem gramas no detalhe, infere a porção
 * pelas calorias que a própria pessoa registrou (kcal do item ÷ kcal/100 g da
 * base), só com casamento confiante e porção plausível — é estimativa rotulada
 * na tela, nunca dado inventado sem âncora.
 */
export function estimateMicrosForMeal(meal: Pick<MealNutrients, 'detail' | 'micros'> & { calories?: number | undefined }): MicroSnapshot | undefined {
  const saved = sanitizeMicros(meal.micros);
  const parsed = parseMealDetail(meal.detail);
  if (parsed) {
    const food = matchFoodByName(parsed.name);
    // Base completa snapshot parcial/antigo; o que só a IA estimou continua.
    return food ? mergeMicros(foodMicros(food, parsed.grams), saved) : saved;
  }
  const calories = meal.calories ?? 0;
  if (!(calories > 0)) return saved;
  // Nome candidato: detalhe sem sufixo de porção; prato composto ("a + b") não casa.
  const name = meal.detail.replace(/\s*·\s*\d+(?:[.,]\d+)?\s*(por[çc][ãa]o|por[çc][õo]es|unidade|unidades|fatia|fatias|colher|colheres)\s*$/i, '').trim();
  if (!name || name.includes('+')) return saved;
  const food = matchFoodByName(name);
  if (!food || !(food.kcal_100g > 0)) return saved;
  const grams = (calories / food.kcal_100g) * 100;
  if (grams < 5 || grams > 3000) return saved;
  return mergeMicros(foodMicros(food, grams), saved);
}

/**
 * Refeição nova sem nutrientes (ou tudo zerado) ganha estimativa da base pelo
 * nome e gramas do detalhe. Valor que a pessoa/IA informou nunca é sobrescrito;
 * micros ausentes são completados pela base.
 */
export function estimateMealNutrients<T extends MealNutrients>(meal: T): T & MealNutrients {
  const micros = estimateMicrosForMeal(meal);
  const microsChanged = JSON.stringify(micros) !== JSON.stringify(sanitizeMicros(meal.micros));
  const macrosMissing = [meal.protein, meal.carbs, meal.fat, meal.fiber].every((v) => v === undefined || v === 0);
  if (!macrosMissing) return micros && microsChanged ? { ...meal, micros } : meal;
  const parsed = parseMealDetail(meal.detail);
  const food = parsed ? matchFoodByName(parsed.name) : null;
  if (!parsed || !food) return micros && microsChanged ? { ...meal, micros } : meal;
  const portion = foodPortion(food, parsed.grams);
  return {
    ...meal,
    calories: meal.calories > 0 ? meal.calories : portion.calories,
    protein: portion.protein, carbs: portion.carbs, fat: portion.fat, fiber: portion.fiber,
    ...(micros ? { micros } : {}),
  };
}

/** Linha curta de micros pra tela de conferência (só os que têm dado). */
export function microsLine(micros: MicroSnapshot | undefined): string {
  const clean = sanitizeMicros(micros);
  if (!clean) return '';
  const fmt = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: v < 10 ? 1 : 0 });
  return MICRO_INFO
    .filter(({ key }) => clean[key] !== undefined)
    .map(({ key, nome, unidade }) => `${nome.toLowerCase()} ${fmt(clean[key]!)} ${unidade}`)
    .join(' · ');
}

/** Soma snapshots de micros (total da refeição); chave ausente não vira zero. */
export function sumMicros(items: { micros?: MicroSnapshot | undefined }[]): MicroSnapshot | undefined {
  const out: MicroSnapshot = {};
  for (const item of items) {
    const clean = sanitizeMicros(item.micros);
    if (!clean) continue;
    for (const { key } of MICRO_INFO) {
      const v = clean[key];
      if (v !== undefined) out[key] = Math.round(((out[key] ?? 0) + v) * 100) / 100;
    }
  }
  return Object.keys(out).length ? out : undefined;
}
