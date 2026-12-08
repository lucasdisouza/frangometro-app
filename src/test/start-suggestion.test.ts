import { describe, expect, it } from 'vitest';
import { suggestRoutine } from '@/components/frangometro/start-suggestion';
import type { Routine, Workout } from '@/components/frangometro/complete-data';

const r = (id: string): Routine => ({ id, name: id.toUpperCase(), exercises: [] });
const w = (routineId: string, start: number): Workout => ({ id: `${routineId}${start}`, name: routineId.toUpperCase(), routineId, start, origin: 'App', note: '', exercises: [] });
describe('suggestRoutine', () => {
  const routines = [r('a'), r('b'), r('c')];
  it('usa o plano do dia quando existe', () => {
    const plan = { start: '2026-11-20', days: ['c'], exceptions: {} };
    expect(suggestRoutine(routines, [], plan, '2026-11-20').routine?.id).toBe('c');
  });
  it('sem plano, segue a ordem depois do último treino', () => {
    const plan = { start: '2026-11-20', days: [], exceptions: {} };
    const out = suggestRoutine(routines, [w('a', 1), w('b', 2)], plan, '2026-11-20');
    expect(out.routine?.id).toBe('c');
    expect(out.reason).toContain('B');
  });
  it('sem rotina volta ao treino livre', () => {
    expect(suggestRoutine([], [], { start: '2026-11-20', days: [], exceptions: {} }, '2026-11-20').routine).toBeNull();
  });
});
