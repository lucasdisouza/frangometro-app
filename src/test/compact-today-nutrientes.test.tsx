import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock('@/components/frangometro/state', () => ({
  useFrango: () => ({
    meals: [{ calories: 500, protein: 40, carbs: 50, fat: 15, fiber: 8 }],
    water: 1000,
  }),
}));
vi.mock('@/components/frangometro/complete-state', () => ({
  useComplete: () => ({ profile: { calories: 2000, protein: 150, carbs: 220, fat: 65, fiber: 28, water: 2500 } }),
}));
vi.mock('@/components/frangometro/today-meter', () => ({ TodayMeter: () => null }));
vi.mock('@/components/frangometro/daily-balance', () => ({ DailyBalance: () => null }));
vi.mock('@/components/frangometro/workout-suggestion', () => ({ WorkoutSuggestion: () => null }));
vi.mock('@/components/frangometro/account-invite', () => ({ AccountInvite: () => null }));
vi.mock('@/components/frangometro/electric-parts', () => ({
  Sheet: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { CompactToday } from '@/components/frangometro/compact-today';

describe('Hoje: nutrientes visíveis', () => {
  it('mostra calorias e os 4 macros sem precisar tocar em nada', () => {
    render(<CompactToday open={() => {}} moment={null as never} />);
    expect(screen.getByLabelText('Nutrientes do dia')).toBeTruthy();
    expect(screen.getByText(/500/)).toBeTruthy();
    for (const nome of ['Proteína', 'Carbo', 'Gordura', 'Fibra'])
      expect(screen.getByText(nome)).toBeTruthy();
    expect(screen.getByText('micronutrientes ›')).toBeTruthy();
  });
});
