import { describe, expect, it } from 'vitest';
import {
  buildGranjaCalendar, initialCalendarDay,
} from '@/components/frangometro/granja-calendar-rules';

const people = [
  { userId: 'u1', displayName: 'Lucas Nunes' },
  { userId: 'u2', displayName: 'Amiga' },
  { userId: 'u3', displayName: 'Amigo' },
];

describe('calendário da Granja', () => {
  it('monta os dias do desafio com quem fez, quem não fez e a foto', () => {
    const { days, weeks } = buildGranjaCalendar({
      startsOn: '2026-12-21', endsOn: '2026-12-27', today: '2026-12-23',
      people,
      checkins: [
        { userId: 'u1', localDate: '2026-12-23', kind: 'treino', invalidated: false, photoUrl: 'https://x/foto.jpg' },
        { userId: 'u2', localDate: '2026-12-23', kind: 'descanso', invalidated: false, photoUrl: null },
        { userId: 'u1', localDate: '2026-12-22', kind: 'treino', invalidated: true, photoUrl: 'https://x/oculta.jpg' },
      ],
    });
    expect(days).toHaveLength(7);
    expect(weeks.every(w => w.length === 7)).toBe(true);
    const hoje = days.find(d => d.date === '2026-12-23')!;
    expect(hoje.when).toBe('hoje');
    expect(hoje.done).toBe(2);
    expect(hoje.total).toBe(3);
    expect(hoje.entries.map(e => e.state)).toEqual(['treino', 'descanso', 'sem-registro']);
    expect(hoje.entries[0]!.photoUrl).toBe('https://x/foto.jpg');
    // Invalidado não conta e nunca expõe foto no calendário.
    const ontem = days.find(d => d.date === '2026-12-22')!;
    expect(ontem.done).toBe(0);
    expect(ontem.entries[0]).toMatchObject({ state: 'invalidado', photoUrl: null });
    expect(days.find(d => d.date === '2026-12-24')!.when).toBe('futuro');
  });

  it('ignora check-in de quem não está no desafio e fora do período', () => {
    const { days } = buildGranjaCalendar({
      startsOn: '2026-12-21', endsOn: '2026-12-27', today: '2026-12-23',
      people,
      checkins: [
        { userId: 'estranho', localDate: '2026-12-23', kind: 'treino', invalidated: false, photoUrl: 'https://x/e.jpg' },
        { userId: 'u1', localDate: '2026-12-20', kind: 'treino', invalidated: false, photoUrl: null },
        { userId: 'u1', localDate: '2026-12-28', kind: 'treino', invalidated: false, photoUrl: null },
      ],
    });
    expect(days.every(d => d.done === 0)).toBe(true);
  });

  it('duplicado: válido vence invalidado', () => {
    const { days } = buildGranjaCalendar({
      startsOn: '2026-12-23', endsOn: '2026-12-23', today: '2026-12-23',
      people: [people[0]!],
      checkins: [
        { userId: 'u1', localDate: '2026-12-23', kind: 'treino', invalidated: true, photoUrl: null },
        { userId: 'u1', localDate: '2026-12-23', kind: 'descanso', invalidated: false, photoUrl: null },
      ],
    });
    expect(days[0]!.entries[0]!.state).toBe('descanso');
    expect(days[0]!.done).toBe(1);
  });

  it('dia inicial é hoje preso no período', () => {
    expect(initialCalendarDay('2026-12-21', '2026-12-27', '2026-12-23')).toBe('2026-12-23');
    expect(initialCalendarDay('2026-12-21', '2026-12-27', '2026-12-19')).toBe('2026-12-21');
    expect(initialCalendarDay('2026-12-21', '2026-12-27', '2026-12-30')).toBe('2026-12-27');
  });
});
