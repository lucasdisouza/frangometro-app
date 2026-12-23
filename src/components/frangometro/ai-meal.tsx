// Itens estimados pela IA: a pessoa confere, corrige e registra.
import { scaleEstimate } from './estimate-rules';
import { useState } from 'react';
import { Check, Repeat2, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NutritionEditor } from './nutrition-editor';
import { useFrango } from './state';
import { useJournal } from './journal-state';
import type { MealEstimateItem } from './rael-ai.types';
import type { FoodItem } from './complete-data';
import { FoodSwap } from './food-swap';
import { estimateFromFood } from './food-swap-rules';
import { microsLine, sumMicros } from './nutrient-estimate';

type Row = MealEstimateItem & { estimateIndex: number; origin?: MealEstimateItem; food?: FoodItem };
const confidenceLabel = { alta: 'a IA viu com clareza', 'média': 'a porção é incerta', baixa: 'a foto ou o texto ficou confuso' };

export function EstimatedMeal({ items, note, confidence, slotId, onLogged }: {
  items: MealEstimateItem[];
  note: string;
  confidence: string;
  slotId?: string | undefined;
  onLogged?: (() => void) | undefined;
}) {
  const s = useFrango();
  const j = useJournal();
  const [rows, setRows] = useState<Row[]>(items.map((row,index)=>({...row,estimateIndex:index}))); 
  const [swapping, setSwapping] = useState<number | null>(null);
  const [chosen, setChosen] = useState(slotId ?? j.slots.find((slot) => !slot.hidden)?.id ?? '');
  const total = rows.reduce((sum, row) => ({
    calories: sum.calories + row.calories,
    protein: Math.round((sum.protein + row.protein) * 10) / 10,
    carbs: Math.round((sum.carbs + row.carbs) * 10) / 10,
    fat: Math.round((sum.fat + row.fat) * 10) / 10,
    fiber: Math.round((sum.fiber + row.fiber) * 10) / 10,
  }), { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });

  const update = (index: number, patch: Partial<MealEstimateItem>) =>
    setRows((current) => current.map((row, position) => (position === index ? { ...row, ...patch } : row)));

  const register = () => {
    const slot = j.slots.find((item) => item.id === chosen && !item.hidden);
    if (!slot || !rows.length) return;
    const time = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    for (const row of rows) {
      s.logMeal({
        slotId: slot.id,
        name: slot.name,
        detail: `${row.name} · ${row.grams} g`,
        calories: row.calories,
        protein: row.protein,
        carbs: row.carbs,
        fat: row.fat,
        fiber: row.fiber,
        ...(row.micros ? { micros: row.micros } : {}),
        time,
      });
    }
    setRows([]);
    onLogged?.();
  };

  return (
    <div className="quick-meal">
      <p className="e-muted"><Sparkles /> {note || 'A IA descreveu os itens abaixo.'} Estimativa {confidenceLabel[confidence as keyof typeof confidenceLabel] ?? confidence}.</p>
      {!rows.length && <p className="c-empty">Nada para registrar. Descreva ou fotografe outra coisa.</p>}
      {rows.map((row, index) => (
        <article className="quick-food-row" key={`${row.name}-${index}`}>
          <header><strong>{row.name}</strong><Button variant="tool" size="touch" aria-label={`Remover ${row.name}`} onClick={() => setRows((current) => current.filter((_, position) => position !== index))}><Trash2 /></Button></header>
          <label className="e-field">Quantidade · g<input type="number" min="0.1" step="any" value={row.grams || ''} onChange={(event) => update(index, row.food && Number(event.target.value) > 0 ? estimateFromFood(row.food, Number(event.target.value)) : scaleEstimate((row.origin ?? items[row.estimateIndex] ?? row), Number(event.target.value)))} /></label>
          <p>{row.calories} kcal · Proteína {row.protein} g · Carboidrato {row.carbs} g · Gordura {row.fat} g · Fibra {row.fiber} g</p>{microsLine(row.micros) && <p className="e-muted">Micros estimados: {microsLine(row.micros)}</p>}
          <NutritionEditor values={row} change={(key, value) => update(index, { [key]: value === undefined ? 0 : value } as Partial<MealEstimateItem>)} reset={() => update(index, (row.origin ?? items[row.estimateIndex] ?? row))} />
        <Button variant="tool" size="touch" className="e-outline" aria-label={`Trocar ${row.name}`} onClick={() => setSwapping(swapping === index ? null : index)}><Repeat2 />Trocar alimento</Button>
        {swapping === index && <FoodSwap name={row.name} onCancel={() => setSwapping(null)} onPick={(food) => { const next = estimateFromFood(food, row.grams > 0 ? row.grams : 100); setRows((current) => current.map((r, position) => position === index ? { ...next, estimateIndex: r.estimateIndex, origin: next, food } : r)); setSwapping(null); }} />}
        <Button variant="tool" size="touch" className="e-outline" onClick={()=>update(index,(row.origin ?? items[row.estimateIndex] ?? row))}>Voltar ao estimado</Button></article>
      ))}
      {rows.length > 0 && (
        <>
          <div className="quick-meal-total"><strong>Total · {total.calories} kcal</strong><p>Proteína {total.protein} g · Carboidrato {total.carbs} g · Gordura {total.fat} g · Fibra {total.fiber} g</p>{microsLine(sumMicros(rows)) && <p className="e-muted">Micros estimados: {microsLine(sumMicros(rows))}</p>}</div>
          {!slotId && (
            <label className="e-field">Refeição
              <select value={chosen} onChange={(event) => setChosen(event.target.value)}>
                <option value="">Escolher refeição</option>
                {j.slots.filter((slot) => !slot.hidden).map((slot) => <option key={slot.id} value={slot.id}>{slot.name}</option>)}
              </select>
            </label>
          )}
          <Button variant="app" size="touch" className="e-wide" disabled={!rows.length || !chosen} onClick={register}><Check />Registrar itens</Button>
        </>
      )}
    </div>
  );
}
