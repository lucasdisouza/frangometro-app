import { describe, expect, it } from 'vitest';
import { getMeterLevel } from '@/components/frangometro/meter-levels';
import { todayRaelForm } from '@/components/frangometro/rael-interaction-rules';

describe('Rael no Hoje segue o nível por padrão', () => {
  it('sem momento ativo mostra a forma do nível; com momento, a imagem do cenário', () => {
    expect(todayRaelForm(getMeterLevel(10, 0, 2000).pose, undefined, false).pose).toBe('pintinho');
    expect(todayRaelForm(getMeterLevel(60, 0, 2000).pose, undefined, false).pose).toBe('frango');
    expect(todayRaelForm(getMeterLevel(90, 0, 2000).pose, undefined, false).pose).toBe('galo-alfa');
  });
  it('reação a uma ação mostra a pose dela', () => {
    expect(todayRaelForm('frango', { pose: 'bebendo', transient: true }, false).pose).toBe('bebendo');
  });
  it('imagem do cenário permanece (não volta ao nível após 1 min)', () => {
    expect(todayRaelForm('frango', { pose: 'pensando' }, false).pose).toBe('pensando');
  });
});

import { momentPoseDuration } from '@/components/frangometro/rael-interaction-rules';
describe('duração da pose do momento', () => {
  it('fica cerca de um minuto antes de voltar ao nível', () => { expect(momentPoseDuration).toBe(60000); });
});
