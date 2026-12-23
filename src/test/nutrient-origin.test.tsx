import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { nutrientOrigin } from '@/components/frangometro/nutrient-origin';
import { MicronutrientesSheet } from '@/components/frangometro/micronutrientes-sheet';
import { NutrientOriginSheet } from '@/components/frangometro/nutrient-origin-sheet';

// Pedido do Lucas (23/12): clicar num nutriente diz de onde ele veio.
afterEach(() => cleanup());

describe('origem dos nutrientes', () => {
  it('ordena do maior pro menor, fatia do dia e sem dado fora da soma', () => {
    const o = nutrientOrigin([
      { label: 'Arroz', value: 10 },
      { label: 'Feijão', value: 30, estimated: true },
      { label: 'Suco', value: undefined },
    ]);
    expect(o.total).toBe(40);
    expect(o.rows.map(r => [r.label, r.pct, r.estimated])).toEqual([
      ['Feijão', 75, true],
      ['Arroz', 25, false],
    ]);
    expect(o.semDado).toEqual(['Suco']);
  });

  it('tocar em Ferro na folha de micros mostra os itens que trouxeram', () => {
    render(<MicronutrientesSheet
      open
      close={() => {}}
      date="2026-12-22"
      items={[
        { name: 'Almoço', detail: 'Feijão carioca', time: '12:30', micros: { ferro: 2.6 } },
        { name: 'Jantar', detail: 'Ovo cozido', time: '19:00', micros: { ferro: 1.2 } },
        { name: 'Lanche', detail: 'Suco', time: '16:00' },
      ]}
    />);
    fireEvent.click(screen.getByRole('button', { name: /Ferro: ver de onde veio/ }));
    expect(screen.getByText('De onde veio: Ferro')).toBeTruthy();
    expect(screen.getByText('Almoço')).toBeTruthy();
    expect(screen.getByText(/68% do dia/)).toBeTruthy();
    expect(screen.getByText(/Sem dado \(não conta como zero\): Lanche/)).toBeTruthy();
  });

  it('folha de origem da proteína lista refeições e fatias', () => {
    render(<NutrientOriginSheet
      open
      close={() => {}}
      nome="Proteína"
      unit="g"
      entries={[
        { label: 'Almoço', sub: 'Frango · 150 g · 12:30', value: 45 },
        { label: 'Café da manhã', sub: 'Ovos · 07:00', value: 15 },
      ]}
    />);
    expect(screen.getByText('De onde veio: Proteína')).toBeTruthy();
    expect(screen.getByText(/75% do dia/)).toBeTruthy();
    expect(screen.getByText(/25% do dia/)).toBeTruthy();
  });
});
