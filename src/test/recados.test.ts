import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { cleanRecado, recadoPath } from '@/lib/recados';

describe('recados pelo app', () => {
  it('limpa o texto, limita tamanho e recusa recado vazio', () => {
    expect(cleanRecado({ texto: '  oi  ' })).toBeNull();
    const r = cleanRecado({ texto: 'x'.repeat(2000), contato: 'Ana', tela: 'perfil', extra: 'ignorado' }, new Date('2026-12-01T10:00:00Z'))!;
    expect(r.texto.length).toBe(1500);
    expect(r).toEqual({ texto: 'x'.repeat(1500), contato: 'Ana', tela: 'perfil', em: '2026-12-01T10:00:00.000Z' });
  });
  it('arquivo fica na pasta de recados, em ordem de data e sem caracteres estranhos', () => {
    const p = recadoPath(Date.parse('2026-12-01T10:00:00Z'), 'ab/../c');
    expect(p).toBe('recados/2026-12-01T10-00-00-000Z-abc.json');
  });
  it('o Perfil não mostra mais o e-mail no botão de recado', () => {
    const src = readFileSync('src/components/frangometro/profile-hub.tsx', 'utf8');
    expect(src).not.toMatch(/mailto:[^"]*Feedback/);
    expect(src).toContain("setSub('Recado')");
  });
});
