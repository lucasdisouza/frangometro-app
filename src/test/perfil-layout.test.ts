import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Print do Lucas (23/12): Perfil desalinhado — título de seção de 1 linha só
// (Amigos, Treino e aplicativos, Avisos) ao lado do cartão, e nome cortado no
// topo do cartão amarelo porque a foto (84px forçados) vazava da caixa (56px).
describe('Perfil alinhado', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  it('título de seção sempre acima do cartão, nunca ao lado', () => {
    expect(css).not.toContain('.ph-group:has(>.ph-card>.ph-row:only-child){display:flex');
  });
  it('foto da cabeça do Perfil cabe na caixa, sem vazar nem cortar o nome', () => {
    expect(css).toContain('.ph-head .e-profile-icon{width:64px;height:64px;min-width:64px}');
    expect(css).toContain('.ph-head .avatar-button,.ph-head .avatar-button img{width:64px!important;height:64px!important');
    expect(css).toContain('.ph-id h2{line-height:1.3');
  });
});
