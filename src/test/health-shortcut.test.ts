import { expect, it } from 'vitest';
import { healthKcal, healthMinutes, healthReturn, healthShortcutUrl } from '@/lib/health-shortcut-rules';
const w = { id: 'w1', name: 'PUSH A', start: new Date(2026, 10, 25, 21, 51, 55).getTime(), end: new Date(2026, 10, 25, 22, 57, 25).getTime() };
it('builds the shortcut link with only the minutes', () => {
  expect(healthMinutes(w)).toBe(66); expect(healthKcal(w)).toBe(330);
  expect(healthShortcutUrl(w)).toBe('shortcuts://run-shortcut?name=Frangometro%20Treino&input=text&text=66');
});
it('offers nothing for an unfinished workout', () => { expect(healthShortcutUrl({ id: w.id, name: w.name, start: w.start })).toBeNull(); });
it('asks the Shortcut to come back with ok or error, and reads the return', () => {
  const url = healthShortcutUrl(w, { origin: 'https://x.app' })!;
  expect(url.startsWith('shortcuts://x-callback-url/run-shortcut?name=Frangometro%20Treino&input=text&text=66&x-success=')).toBe(true);
  const ok = decodeURIComponent(url.split('x-success=')[1]!.split('&x-error')[0]!);
  expect(healthReturn(new URL(ok).search)).toEqual({ status: 'ok', id: 'w1' });
  expect(healthReturn('?health=erro&w=w1')).toEqual({ status: 'erro', id: 'w1' });
  expect(healthReturn('?health=ok')).toBeNull();
});
