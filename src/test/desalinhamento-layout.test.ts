import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Print do Lucas (23/12): Perfil com nome cortado no cartão amarelo e
// seções de 1 linha recuadas (Amigos/Treino e aplicativos/Avisos), e
// sub-aba cortada na borda (Treino "Mapa", Evolução "Humor").
// Trava as três correções de alinhamento.
describe('desalinhamentos do print de 23/12', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  const fix = css.slice(css.indexOf('Desalinhamentos (print do Lucas'));

  it('cabeça do Perfil: caixa e foto do mesmo tamanho, nome sem corte', () => {
    expect(fix).toContain('.ph-head .e-profile-icon{width:64px;height:64px;min-width:64px}');
    expect(fix).toContain('.ph-head .avatar-button,.ph-head .avatar-button img{width:64px!important;height:64px!important');
    expect(fix).toContain('.ph-id h2{line-height:1.3');
  });

  it('seção de 1 linha: título acima, cartão na largura toda igual às outras', () => {
    expect(fix).toContain('.ph-group:has(>.ph-card>.ph-row:only-child){display:grid}');
  });

  it('sub-abas cabem inteiras, nenhuma cortada na borda', () => {
    expect(fix).toContain('.e-tabs{width:100%;overflow-x:visible}');
    expect(fix).toContain('.e-tabs button{flex:1 1 0!important;min-width:0');
    expect(fix).toContain('.electric-app[data-page=evolucao] .evolution-tabs-row>.e-tabs{flex-wrap:wrap');
    expect(fix).toContain('.electric-app[data-page=evolucao] .evolution-tabs-row>.e-tabs button{flex:1 0 21%!important');
  });
});
