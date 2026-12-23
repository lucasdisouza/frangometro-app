// Trava central da refeição: nenhum caminho (manual, IA, rótulo, favorito,
// cópia) grava NaN/Infinity/negativo/enorme nem nome vazio.
export const MEAL_CAPS = { calories: 20000, macro: 2000, grams: 10000 } as const;
const num = (v: unknown, cap: number): number | undefined => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, cap) : undefined;
};
export function sanitizeMeal<T extends Record<string, unknown>>(meal: T): T {
  const out: Record<string, unknown> = { ...meal };
  out['name'] = String(meal['name'] ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Refeição';
  out['calories'] = num(meal['calories'], MEAL_CAPS.calories) ?? 0;
  for (const k of ['protein', 'carbs', 'fat', 'fiber']) {
    const v = num(meal[k], MEAL_CAPS.macro);
    if (v === undefined) delete out[k]; else out[k] = v;
  }
  if ('micros' in out) {
    const caps: Record<string, number> = { ferro: 60, calcio: 4000, potassio: 12000, magnesio: 2000, zinco: 80, sodio: 15000, vitc: 2000, vita: 10000 };
    const rawMicros = meal['micros'] && typeof meal['micros'] === 'object' ? meal['micros'] as Record<string, unknown> : {};
    const micros: Record<string, number> = {};
    for (const [k, cap] of Object.entries(caps)) {
      const v = num(rawMicros[k], cap);
      if (v !== undefined && (rawMicros[k] as number) <= cap) micros[k] = Math.round(v * 100) / 100;
    }
    if (Object.keys(micros).length) out['micros'] = micros; else delete out['micros'];
  }
  if ('grams' in out) {
    const g = num(meal['grams'], MEAL_CAPS.grams);
    if (g === undefined) delete out['grams']; else out['grams'] = g;
  }
  return out as T;
}
