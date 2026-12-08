import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles.css', 'utf8');

describe('treino em andamento: barra do topo e teclado', () => {
  it('a barra fixa do treino não fica empurrada 40px para baixo', () => {
    expect(css).toContain('.electric-app[data-workout=active] .hv-sticky-top,.electric-app[data-workout=active] .hv-session-bar{top:0!important}');
  });
  it('o rodapé de direitos some enquanto o teclado numérico está aberto', () => {
    expect(css).toContain('body:has(.hv-pad) .copyright-footer{display:none}');
  });
});

describe('aviso flutuante de treino', () => {
  it('Hoje, Evolução e Perfil reservam espaço para o aviso', () => {
    expect(css).toMatch(/body:has\(\.workout-pill\) \.electric-app:is\(\[data-page=hoje\],\[data-page=evolucao\],\[data-page=perfil\]\)>\.app-paged-main\{margin-bottom:64px\}/);
  });
});
