import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Lucas (23/12): "a tela de aceitar no frangometro tá meia feinha, espremida".
// Pedido de amizade era avatar + nome + Aceitar/Recusar/bloquear numa linha só.
// Trava: nome na linha de cima, ações largas embaixo, pedido em cartão próprio.
describe('aceitar amigo sem espremer', () => {
  const css = readFileSync('src/components/frangometro/frangada.css', 'utf8');
  const social = readFileSync('src/components/frangometro/social.tsx', 'utf8');

  it('linha de pessoa quebra: ações ocupam a largura toda embaixo do nome', () => {
    expect(css).toContain('.frangada .social-person{display:flex;flex-wrap:wrap');
    expect(css).toContain('.frangada .social-person .social-actions{flex:1 1 100%');
    expect(css).toContain('.frangada .social-person .social-actions>*{flex:1 1 120px;min-height:48px');
  });

  it('nome e @ cortam com reticências, nunca empurram os botões', () => {
    expect(css).toContain('.frangada .social-person-who{flex:1 1 160px;min-width:0');
    expect(social).toContain('className="social-person-who"');
  });

  it('pedido recebido é cartão próprio e iniciais do avatar legíveis', () => {
    expect(social).toContain("'social-person social-person-pedido'");
    expect(css).toContain('.frangada .social-person-pedido{background:var(--card)');
    expect(css).toContain('.frangada .social-person .frangada-avatar{color:#F6E58D}');
  });
});
