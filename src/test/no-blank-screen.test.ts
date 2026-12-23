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
  // 23/12/2026: deploy novo chegou antes dos assets e a tela inicial quebrou
  // (HTML novo + chunk/CSS 404). Asset do próprio app falhando recarrega uma
  // vez, com trava anti-loop; o build confere os assets citados pelo servidor.
  it('recarrega uma vez se asset do app falhar no carregamento', () => {
    expect(root).toContain("src.indexOf('/assets/')<0");
    expect(root).toContain('frangometro:chunk-reload-at');
    expect(root).toContain('Date.now()-last<60000');
  });
  it('build trava se asset citado pelo servidor não estiver no output', () => {
    const pkg = readFileSync('package.json', 'utf8');
    const script = readFileSync('scripts/verificar-assets-build.mjs', 'utf8');
    expect(pkg).toContain('verificar-assets-build.mjs');
    expect(script).toContain('.output/public');
    expect(script).toContain('process.exit(1)');
  });
});
