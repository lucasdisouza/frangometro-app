import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Tela branca no iPhone (26/11): um <link rel="stylesheet"> externo no head bloqueia a primeira pintura
// até carregar; com sinal fraco a pessoa via só branco. Fontes entram por script, sem bloquear.
describe('abertura sem tela branca', () => {
  const root = readFileSync('src/routes/__root.tsx', 'utf8');
  it('não há stylesheet externo bloqueante em links do head', () => {
    const links = root.slice(root.indexOf('links: ['), root.indexOf('shellComponent'));
    expect(links).not.toMatch(/rel:\s*["']stylesheet["'][^}]*href:\s*["']https?:/);
  });
  it('mantém o erro do app com botão de tentar de novo', () => {
    expect(root).toContain('errorComponent: ErrorComponent');
    expect(root).toContain('Tentar de novo');
  });
});
