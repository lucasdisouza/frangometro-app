import { describe, expect, it } from 'vitest';
import { atForSelectedDay, dismissedWeightMark, legacyWeightToSeed, weightPromptNeeded } from '@/components/frangometro/weight-rules';
import { dateKey } from '@/components/frangometro/training-plan';

describe('peso único', () => {
  it('registro respeita o dia selecionado, na hora atual', () => {
    const now = new Date(2026, 11, 15, 9, 30, 0);
    expect(dateKey(atForSelectedDay('2026-12-10', now))).toBe('2026-12-10');
    expect(new Date(atForSelectedDay('2026-12-10', now)).getHours()).toBe(9);
    expect(atForSelectedDay('2026-12-15', now)).toBe(now.toISOString());
  });
  it('divergência diário × dados base pede confirmação na hora, sem espera semanal', () => {
    expect(weightPromptNeeded(80, 79, null)).toBe(true);
    expect(weightPromptNeeded(null, 79, null)).toBe(true);
    expect(weightPromptNeeded(79, 79, null)).toBe(false);
    expect(weightPromptNeeded(80, null, null)).toBe(false);
    expect(weightPromptNeeded(80, 0, null)).toBe(false);
  });
  it('"agora não" vale só para aquele peso; peso novo pergunta de novo', () => {
    expect(weightPromptNeeded(80, 79, dismissedWeightMark(79))).toBe(false);
    expect(weightPromptNeeded(80, 78.5, dismissedWeightMark(79))).toBe(true);
    // marca antiga (data da sugestão semanal) não bloqueia
    expect(weightPromptNeeded(80, 79, '2026-12-14T00:00:00.000Z')).toBe(true);
  });
  it('legado só semeia o diário quando não há peso em nenhuma fonte', () => {
    expect(legacyWeightToSeed([], 82, null)).toBe(82);
    expect(legacyWeightToSeed([{ kind: 'weight' }], 82, null)).toBeNull();
    expect(legacyWeightToSeed([], 82, 80)).toBeNull();
    expect(legacyWeightToSeed([], 0, null)).toBeNull();
    expect(legacyWeightToSeed([], 500, null)).toBeNull();
  });
});
