import { describe, expect, it } from 'vitest';
import { safeNext } from '@/components/frangometro/cloud-provider';

// O destino depois de entrar só pode ser uma página do próprio app.
describe('destino depois de entrar', () => {
  it('aceita caminhos do próprio app', () => {
    expect(safeNext('/comer')).toBe('/comer');
    expect(safeNext('/')).toBe('/');
    expect(safeNext('/treino?dia=2026-02-01')).toBe('/treino?dia=2026-02-01');
  });

  it('recusa endereços de fora', () => {
    expect(safeNext(null)).toBeNull();
    expect(safeNext('')).toBeNull();
    expect(safeNext('https://exemplo.com/x')).toBeNull();
    expect(safeNext('//exemplo.com')).toBeNull();
    expect(safeNext('/\\exemplo.com')).toBeNull();
    expect(safeNext('exemplo.com')).toBeNull();
  });
});
