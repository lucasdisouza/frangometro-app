import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { novidades } from '@/components/frangometro/novidades-data';

// Print do Lucas (23/12): "FrangadaEvolução" encostadas na barra de baixo e
// novidade com a caixa da imagem vazia. Trava os dois consertos.
describe('barra de baixo com 7 abas', () => {
  const css = readFileSync('src/components/frangometro/frangada.css', 'utf8');
  it('7 colunas iguais, rótulo menor que a célula e corte com reticências', () => {
    expect(css).toContain('grid-template-columns:repeat(7,minmax(0,1fr))');
    expect(css).toContain('font-size:10px!important');
    expect(css).toContain('text-overflow:ellipsis');
    expect(css).toContain('width:calc(100% - 16px)!important');
  });
});

describe('novidade sempre com desenho da tela', () => {
  const tela = readFileSync('src/components/frangometro/novidades-tela.tsx', 'utf8');
  it('toda novidade anunciada tem case próprio no desenho', () => {
    for (const n of novidades) expect(tela, n.id).toContain(`case '${n.id}':`);
  });
  it('caixa da miniatura não fica vazia com altura fixa', () => {
    const styles = readFileSync('src/styles.css', 'utf8');
    expect(styles).toContain('.nv-screen{min-height:0}');
    expect(styles).toContain('.nv-tabbar{');
  });
});
