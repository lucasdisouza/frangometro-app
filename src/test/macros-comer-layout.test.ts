import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Print do Lucas (23/12 09:43): macros do Comer sobrepostos
// ("79,5 / 184,6 g144,9 / 288,3..."). Grade de 4 colunas + nowrap.
// Trava a grade 2x2 e o numero quebrando dentro da celula.
describe('macros do Comer sem sobreposicao', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  const fix = css.slice(css.indexOf('Macros do Comer compactos'));

  it('uma linha so, 4 colunas, sem cartao gigante', () => {
    expect(fix).toContain('.food-macro-line{grid-template-columns:repeat(4,minmax(0,1fr))!important');
    expect(fix).toContain('border:0!important');
    expect(fix).toContain('font-size:12.5px!important');
  });

  it('numero compacto nao vaza pro vizinho', () => {
    expect(fix).toContain('.food-macro-line>button{min-width:0');
    expect(fix).toContain('white-space:nowrap;letter-spacing:-.02em');
  });

  it('auditoria: grades de numero da Hoje tambem nao vazam', () => {
    expect(fix).toContain('.today-progress-row strong,.today-progress-row>span{white-space:normal;overflow-wrap:anywhere}');
    expect(fix).toContain('.part-ring span{white-space:normal;overflow-wrap:anywhere');
  });
});
