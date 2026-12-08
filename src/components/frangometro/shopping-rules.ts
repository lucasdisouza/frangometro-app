// Lista de compras a partir do que você comeu nos últimos dias. Só lê as refeições; não muda nada.
import type { Meal } from './state';
import { addDays } from './goal-rules';
import { dateKey } from './training-plan';

export type ShoppingItem = { key: string; name: string; grams: number; times: number };
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
export const itemKey = (name: string) => clean(name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Arroz branco · 150 g" vira um item com gramas; texto livre ("Pão, ovos e café") vira um item por alimento. */
export function mealFoods(detail: string): { name: string; grams: number }[] {
  const text = clean(detail); if (!text) return [];
  const g = text.match(/^(.+?)\s*·\s*([\d.,]+)\s*g$/i);
  if (g) { const grams = Number(g[2]!.replace(',', '.')); return [{ name: cap(clean(g[1]!)), grams: Number.isFinite(grams) ? grams : 0 }]; }
  const body = text.replace(/\s*·\s*[\d.,]+\s*[a-zçãé]+$/i, '');
  return body.split(/,|\s+e\s+|\s*\+\s*/i).map(clean).filter(x => x.length > 1 && x.length <= 60 && !/^\d+$/.test(x)).map(name => ({ name: cap(name), grams: 0 }));
}
export function shoppingList(meals: Meal[], today: string, days = 7): ShoppingItem[] {
  const from = addDays(today, -(days - 1));
  const map = new Map<string, ShoppingItem>();
  for (const m of meals) {
    if (m.id?.startsWith('demo-')) continue;
    const day = m.at ? dateKey(m.at) : today; if (day < from || day > today) continue;
    for (const f of mealFoods(m.detail)) {
      const key = itemKey(f.name); if (!key || /^agua$/.test(key)) continue;
      const cur = map.get(key) ?? { key, name: f.name, grams: 0, times: 0 };
      cur.grams += f.grams; cur.times += 1; map.set(key, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.times - a.times || b.grams - a.grams || a.name.localeCompare(b.name, 'pt-BR'));
}
export const amountText = (i: Pick<ShoppingItem, 'grams' | 'times'>) => i.grams >= 1000 ? `≈${(Math.round(i.grams / 100) / 10).toLocaleString('pt-BR')} kg na semana` : i.grams > 0 ? `≈${Math.round(i.grams)} g na semana` : `${i.times} ${i.times === 1 ? 'vez' : 'vezes'} na semana`;
export function shoppingText(items: { name: string; amount?: string }[]) { return ['Lista de compras · Frangômetro', ...items.map(i => `- ${i.name}${i.amount ? ` (${i.amount})` : ''}`)].join('\n'); }
