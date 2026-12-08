import { describe, expect, it } from 'vitest';
import { pl } from '@/lib/plural';
describe('pl', () => {
  it('concorda no singular e no plural', () => {
    expect(pl(1, 'treino', 'treinos')).toBe('1 treino');
    expect(pl(0, 'treino', 'treinos')).toBe('0 treinos');
    expect(pl(2, 'refeição', 'refeições')).toBe('2 refeições');
  });
});
