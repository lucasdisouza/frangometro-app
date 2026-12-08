import { fireEvent, render, screen, cleanup, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
vi.mock('@/components/frangometro/strava-sync', () => ({ StravaSyncProvider: ({ children }: { children: unknown }) => children }));
import { FrangoProvider, useFrango } from '@/components/frangometro/state';
import { EstimatedMeal } from '@/components/frangometro/ai-meal';
import { foods, foodPortion } from '@/components/frangometro/complete-data';
import { storagePrefix } from '@/components/frangometro/local-state';
afterEach(() => { cleanup(); localStorage.clear(); });

const wrong = { name: 'Alimento errado da IA', grams: 150, calories: 999, protein: 99, carbs: 99, fat: 99, fiber: 9 };
const right = foods.find((f) => f.nome.length > 3 && f.kcal_100g > 0)!;
function Meals() { const s = useFrango(); return <ul>{s.meals.map((m, i) => <li key={i} data-testid="meal">{m.detail}|{m.calories}|{m.protein}</li>)}</ul>; }
const app = () => <FrangoProvider><EstimatedMeal items={[wrong]} note="" confidence="alta" /><Meals /></FrangoProvider>;

it('swaps a wrong AI item, recalculates from the real base, registers and survives reload', async () => {
  const first = render(app());
  expect(screen.getByText(/Total · 999 kcal/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Trocar Alimento errado da IA' }));
  fireEvent.change(screen.getByRole('textbox', { name: /Trocar/ }), { target: { value: right.nome } });
  fireEvent.click(screen.getByRole('button', { name: /Buscar/ }));
  fireEvent.click(screen.getAllByRole('button').find((b) => b.textContent?.includes(right.nome) && b.textContent.includes('kcal / 100 g'))!);
  const expected = foodPortion(right, 150);
  expect(screen.getByText(new RegExp(`Total · ${expected.calories} kcal`))).toBeInTheDocument();
  expect(screen.getByDisplayValue('150')).toBeInTheDocument(); // gramas mantidas
  fireEvent.change(screen.getByLabelText(/Quantidade/), { target: { value: '300' } });
  const double = foodPortion(right, 300);
  expect(screen.getByText(new RegExp(`Total · ${double.calories} kcal`))).toBeInTheDocument(); // escala a partir do alimento novo
  fireEvent.change(screen.getByRole('combobox'), { target: { value: (screen.getByRole('combobox') as HTMLSelectElement).options[1]!.value } });
  fireEvent.click(screen.getByRole('button', { name: /Registrar itens/ }));
  await waitFor(() => expect(screen.getAllByTestId('meal')).toHaveLength(1));
  expect(screen.getByTestId('meal').textContent).toBe(`${right.nome} · 300 g|${double.calories}|${double.protein}`);
  await waitFor(() => expect(localStorage.getItem(storagePrefix + 'meals')).toContain(right.nome));
  first.unmount();
  render(<FrangoProvider><Meals /></FrangoProvider>);
  await waitFor(() => expect(screen.getAllByTestId('meal')[0]!.textContent).toBe(`${right.nome} · 300 g|${double.calories}|${double.protein}`));
});
