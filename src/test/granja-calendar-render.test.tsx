import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GranjaCalendar } from '@/components/frangometro/granja-calendar';

// Regressão do pedido do Lucas (23/12): calendário com foto de quem fez
// check-in no dia e quem ainda não fez, sem derrubar a tela.
afterEach(() => cleanup());

describe('Calendário da Granja (render)', () => {
  it('mostra foto de quem fez, iniciais de quem não fez e troca de dia', () => {
    render(<GranjaCalendar
      startsOn="2026-12-21" endsOn="2026-12-27" today="2026-12-23" meId="u1"
      people={[
        { userId: 'u1', displayName: 'Lucas Nunes' },
        { userId: 'u2', displayName: 'Amiga' },
      ]}
      checkins={[
        { userId: 'u1', localDate: '2026-12-23', kind: 'treino', invalidated: false, photoUrl: 'https://x/foto.jpg' },
        { userId: 'u2', localDate: '2026-12-22', kind: 'descanso', invalidated: false, photoUrl: null },
      ]} />);
    expect(screen.getByText('Calendário da Granja')).toBeTruthy();
    expect(screen.getByText(/Só quem é deste grupo privado vê/)).toBeTruthy();
    expect(screen.getAllByAltText('Foto do check-in de Lucas Nunes').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Ainda não fez — dá tempo/)).toBeTruthy();
    expect(screen.getByText(/meta é semanal/)).toBeTruthy();
    // Tocar em ontem mostra o descanso da amiga e o Lucas sem registro.
    fireEvent.click(screen.getAllByRole('button', { name: /1 de 2 fizeram check-in/ })[0]!);
    expect(screen.getAllByText(/descanso planejado/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Sem registro neste dia/)).toBeTruthy();
  });

  it('sem participantes não renderiza nada (não quebra)', () => {
    const { container } = render(<GranjaCalendar
      startsOn="2026-12-21" endsOn="2026-12-27" today="2026-12-23" meId="u1"
      people={[]} checkins={[]} />);
    expect(container.textContent).toBe('');
  });
});
