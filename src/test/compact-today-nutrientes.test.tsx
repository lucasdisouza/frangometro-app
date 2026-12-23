import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock('@/components/frangometro/today-meter', () => ({ TodayMeter: () => null }));
vi.mock('@/components/frangometro/daily-balance', () => ({ DailyBalance: () => null }));
vi.mock('@/components/frangometro/workout-suggestion', () => ({ WorkoutSuggestion: () => null }));
vi.mock('@/components/frangometro/account-invite', () => ({ AccountInvite: () => null }));
vi.mock('@/components/frangometro/electric-parts', () => ({
  Sheet: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { CompactToday } from '@/components/frangometro/compact-today';

describe('Hoje: sem card de nutrientes', () => {
  it('não mostra nutrientes na inicial; detalhe fica em Refeições', () => {
    render(<CompactToday open={() => {}} moment={null as never} />);
    expect(screen.queryByLabelText('Nutrientes do dia')).toBeNull();
    expect(screen.queryByText('micronutrientes ›')).toBeNull();
    for (const nome of ['Proteína', 'Carbo', 'Gordura', 'Fibra'])
      expect(screen.queryByText(nome)).toBeNull();
    expect(screen.getByLabelText('Lançar registro')).toBeTruthy();
  });
});
