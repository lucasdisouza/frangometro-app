import { describe, expect, it } from 'vitest';
import { emptyNutrientsNotice, previousDayKey } from '@/components/frangometro/nutrients-empty';

describe('nutrientes zerados: estado vazio explicado', () => {
  it('dia novo sem refeição explica o zero e mostra ontem', () => {
    const text = emptyNutrientsNotice({ selectedDate: '2026-12-23', today: '2026-12-23', yesterdayCalories: 1840 });
    expect(text).toContain('nenhuma refeição registrada hoje ainda');
    expect(text).toContain('Ontem fechou em 1.840 kcal');
  });
  it('sem ontem registrado, explica sem inventar número', () => {
    const text = emptyNutrientsNotice({ selectedDate: '2026-12-23', today: '2026-12-23', yesterdayCalories: null });
    expect(text).toContain('por isso está zerado');
    expect(text).not.toContain('Ontem');
  });
  it('outro dia sem registro não fala de dia novo', () => {
    expect(emptyNutrientsNotice({ selectedDate: '2026-12-20', today: '2026-12-23', yesterdayCalories: 900 }))
      .toBe('Nenhuma refeição registrada neste dia.');
  });
  it('ontem atravessa virada de mês e ano', () => {
    expect(previousDayKey('2026-12-23')).toBe('2026-12-22');
    expect(previousDayKey('2027-01-01')).toBe('2026-12-31');
  });
});
