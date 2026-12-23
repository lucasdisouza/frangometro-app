import { fireEvent, render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { foods, foodPortion } from '@/components/frangometro/complete-data';
import { searchFoods, estimateFromFood } from '@/components/frangometro/food-swap-rules';
import { FoodSwap } from '@/components/frangometro/food-swap';
import { foodMicros } from '@/components/frangometro/micronutrientes';
afterEach(cleanup);

describe('food swap rules (real food base)', () => {
  it('finds foods ignoring case and accents', () => {
    const target = foods.find((f) => /[ãáéíóúç]/i.test(f.nome))!;
    const plain = target.nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
    expect(searchFoods(plain).map((f) => f.id)).toContain(target.id);
    expect(searchFoods('   ')).toEqual([]);
    expect(searchFoods('zzzzqq')).toEqual([]);
  });
  it('keeps grams and recalculates macros from the base', () => {
    const f = foods[0]!;
    const item = estimateFromFood(f, 150);
    expect(item).toEqual({ name: f.nome, grams: 150, ...foodPortion(f, 150), micros: foodMicros(f, 150) });
    expect(item.calories).toBe(Math.round(f.kcal_100g * 1.5));
  });
});

describe('FoodSwap', () => {
  it('searches and picks a food', () => {
    const pick = vi.fn();
    render(<FoodSwap name="batata" onPick={pick} onCancel={() => {}} />);
    const f = foods[0]!;
    fireEvent.change(screen.getByRole('textbox'), { target: { value: f.nome.slice(0, 4) } });
    fireEvent.click(screen.getByRole('button', { name: /Buscar/ }));
    fireEvent.click(screen.getAllByRole('button').find((b) => b.textContent?.includes('kcal / 100 g'))!);
    expect(pick).toHaveBeenCalledTimes(1);
  });
  it('says nothing found and can be cancelled', () => {
    const cancel = vi.fn();
    render(<FoodSwap name="x" onPick={() => {}} onCancel={cancel} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'zzzzqq' } });
    fireEvent.click(screen.getByRole('button', { name: /Buscar/ }));
    expect(screen.getByRole('status').textContent).toMatch(/Nada encontrado/);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar troca' }));
    expect(cancel).toHaveBeenCalled();
  });
});
