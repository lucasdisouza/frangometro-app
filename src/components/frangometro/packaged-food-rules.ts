import { z } from 'zod';
import { coerceNumber } from './gemini-device';
import type { SavedPlate } from './journal-data';

// Alimento industrializado lido do rótulo (foto + IA) ou do código de barras (Open Food Facts).
// Valores sempre por 100 g; a porção serve só para sugerir as gramas.
export type PackagedFood = { nome: string; porcao_g: number; kcal: number; proteina: number; carbo: number; gordura: number; fibra: number; fonte: 'RÓTULO' | 'OPEN FOOD FACTS'; codigo?: string };
export const sourceLabel = (f: Pick<PackagedFood, 'fonte'>) => f.fonte === 'RÓTULO' ? 'do rótulo' : 'Open Food Facts';

const num = (max: number) => z.preprocess(coerceNumber, z.number().nonnegative().max(max));
export const labelSchema = z.object({
  nome: z.string().trim().min(1).max(120).catch('Alimento do rótulo'),
  porcao_g: z.preprocess(coerceNumber, z.number().positive().max(2000)).catch(100),
  kcal_100g: num(950),
  proteina_100g: num(100),
  carbo_100g: num(100),
  gordura_100g: num(100),
  fibra_100g: num(100).catch(0),
});
export const labelPrompt = 'Leia a tabela nutricional desta foto de rótulo brasileiro. Responda só JSON: {"nome":"nome do produto se aparecer, senão o tipo de alimento","porcao_g":porção em gramas ou ml,"kcal_100g":número,"proteina_100g":número,"carbo_100g":número,"gordura_100g":número,"fibra_100g":número}. Se a tabela trouxer só os valores por porção, converta para 100 g (valor ÷ porção × 100). Use ponto como separador decimal. Não invente: se a foto não for uma tabela nutricional, devolva {"erro":"sem tabela"}.';

export function labelToFood(raw: unknown): PackagedFood | null {
  if (raw && typeof raw === 'object' && 'erro' in raw) return null;
  const p = labelSchema.safeParse(raw);
  if (!p.success) return null;
  const d = p.data;
  // Macros acima do peso não existem: leitura errada.
  if (d.proteina_100g + d.carbo_100g + d.gordura_100g > 101) return null;
  return { nome: d.nome, porcao_g: Math.round(d.porcao_g), kcal: Math.round(d.kcal_100g), proteina: r1(d.proteina_100g), carbo: r1(d.carbo_100g), gordura: r1(d.gordura_100g), fibra: r1(d.fibra_100g), fonte: 'RÓTULO' };
}
const r1 = (n: number) => Math.round(n * 10) / 10;

// EAN-8, EAN-13, UPC-A (12) e GTIN-14, com dígito verificador.
export function cleanBarcode(v: string) { return v.replace(/\D/g, ''); }
export function validBarcode(v: string) {
  const d = cleanBarcode(v);
  if (![8, 12, 13, 14].includes(d.length)) return false;
  const digits = d.split('').map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}
export const offUrl = (code: string) => `https://world.openfoodfacts.org/api/v2/product/${cleanBarcode(code)}.json?fields=product_name,product_name_pt,generic_name_pt,brands,nutriments,serving_quantity`;

type Off = { status?: number; product?: { product_name?: string; product_name_pt?: string; generic_name_pt?: string; brands?: string; serving_quantity?: number | string; nutriments?: Record<string, number | string | undefined> } };
export function offToFood(json: unknown, code: string): PackagedFood | null {
  const o = json as Off;
  if (!o || o.status !== 1 || !o.product) return null;
  const n = o.product.nutriments ?? {};
  const v = (k: string) => { const x = Number(coerceNumber(n[k])); return Number.isFinite(x) && x >= 0 ? x : NaN; };
  let kcal = v('energy-kcal_100g');
  if (!Number.isFinite(kcal)) { const kj = v('energy_100g'); if (Number.isFinite(kj)) kcal = kj / 4.184; }
  const prot = v('proteins_100g'), carb = v('carbohydrates_100g'), fat = v('fat_100g');
  if (![kcal, prot, carb, fat].every(Number.isFinite)) return null;
  const fib = v('fiber_100g');
  const name = (o.product.product_name_pt || o.product.product_name || o.product.generic_name_pt || '').trim();
  const brand = (o.product.brands ?? '').split(',')[0]?.trim() ?? '';
  const serving = Number(coerceNumber(o.product.serving_quantity));
  return {
    nome: [name || 'Produto', brand && !name.toLowerCase().includes(brand.toLowerCase()) ? brand : ''].filter(Boolean).join(' · ').slice(0, 120),
    porcao_g: Number.isFinite(serving) && serving > 0 && serving <= 2000 ? Math.round(serving) : 100,
    kcal: Math.round(kcal), proteina: r1(prot), carbo: r1(carb), gordura: r1(fat), fibra: Number.isFinite(fib) ? r1(fib) : 0,
    fonte: 'OPEN FOOD FACTS', codigo: cleanBarcode(code),
  };
}

// Guardado em Meus alimentos: a porção em gramas, com os valores daquela porção.
export function packagedToPlate(f: PackagedFood, id: string): SavedPlate {
  const k = f.porcao_g / 100;
  return { id, name: f.nome, detail: `${sourceLabel(f)}${f.codigo ? ` · código ${f.codigo}` : ''} · ${f.kcal} kcal/100 g`, calories: Math.round(f.kcal * k), protein: r1(f.proteina * k), carbs: r1(f.carbo * k), fat: r1(f.gordura * k), fiber: r1(f.fibra * k), portion: f.porcao_g, unit: 'g', category: 'Alimentos' };
}
