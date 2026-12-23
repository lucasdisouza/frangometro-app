import { describe, expect, it } from 'vitest';
import { REST, REST_NAME, isReservedRoutineName, migrateRestRoutines } from '@/components/frangometro/onboarding-schedule-rules';

const plan = (days: string[], exceptions: Record<string, string> = {}) => ({ start: '2026-12-21', days, exceptions });

describe('dia de descanso com nome travado', () => {
  it('nome padrão é Descanso e é reservado (com o nome antigo Folga)', () => {
    expect(REST_NAME).toBe('Descanso');
    for (const n of ['Descanso', ' descanso ', 'DESCANSO', 'Folga', 'folga']) expect(isReservedRoutineName(n)).toBe(true);
    for (const n of ['Push', 'Descanso ativo', 'Folga (treino)', 'Legs']) expect(isReservedRoutineName(n)).toBe(false);
  });
  it('migra rotina Folga vazia para o descanso do plano e some da lista', () => {
    const routines = [{ id: 'a', name: 'Push', exercises: [{}] }, { id: 'f', name: 'Folga', exercises: [] }];
    const m = migrateRestRoutines(routines, [plan(['a', 'f', REST], { '2026-12-25': 'f' })]);
    expect(m.changed).toBe(true);
    expect(m.routines.map(r => r.id)).toEqual(['a']);
    expect(m.plans[0]!.days).toEqual(['a', REST, REST]);
    expect(m.plans[0]!.exceptions['2026-12-25']).toBe(REST);
  });
  it('rotina Folga com exercícios é treino: renomeia e fica no plano', () => {
    const routines = [{ id: 'f', name: 'Folga', exercises: [{}] }];
    const m = migrateRestRoutines(routines, [plan(['f'])]);
    expect(m.routines[0]!.name).toBe('Folga (treino)');
    expect(m.plans[0]!.days).toEqual(['f']);
  });
  it('idempotente e sem rotina reservada não muda nada', () => {
    const routines = [{ id: 'a', name: 'Push', exercises: [{}] }];
    const m = migrateRestRoutines(routines, [plan(['a', REST])]);
    expect(m.changed).toBe(false);
    const again = migrateRestRoutines(m.routines, m.plans);
    expect(again.changed).toBe(false);
  });
});
