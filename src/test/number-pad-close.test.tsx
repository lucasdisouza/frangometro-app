import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NumberPad } from '@/components/frangometro/number-pad';

describe('teclado numérico: esconder', () => {
  it('tem botão Fechar visível que esconde o teclado', () => {
    const onClose = vi.fn();
    render(<NumberPad field="kg" onKey={() => undefined} onNext={() => undefined} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Esconder teclado' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Esconder teclado' }).textContent).toContain('Esconder');
  });
  it('mantém + e − e as teclas de dígito', () => {
    const onKey = vi.fn();
    render(<NumberPad field="reps" onKey={onKey} onNext={() => undefined} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Mais um' })); fireEvent.click(screen.getByRole('button', { name: 'Menos um' })); fireEvent.click(screen.getByRole('button', { name: 'Tecla 7' }));
    expect(onKey.mock.calls.map(c => (c[0] as { t: string }).t)).toEqual(['plus', 'minus', 'digit']);
  });
});
