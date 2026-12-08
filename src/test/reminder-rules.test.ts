import { describe, expect, it } from 'vitest';
import { dueReminders, DEFAULTS } from '@/lib/reminder-rules';
const on = { ...DEFAULTS, agua: { on: true, time: '10:00', days: [0,1,2,3,4,5,6] } };
const at = (s: string) => new Date(s);
describe('lembretes', () => {
  it('desligado por padrão não envia', () => { expect(dueReminders({ now: at('2026-11-16T10:05:00-03:00'), enabled: true, types: DEFAULTS, sentToday: [] })).toEqual([]); });
  it('envia no horário do fuso do usuário', () => { expect(dueReminders({ now: at('2026-11-16T10:05:00-03:00'), enabled: true, types: on, sentToday: [] })).toEqual(['agua']); });
  it('nunca repete no dia', () => { expect(dueReminders({ now: at('2026-11-16T10:10:00-03:00'), enabled: true, types: on, sentToday: ['agua'] })).toEqual([]); });
  it('silêncio 22h–7h', () => { expect(dueReminders({ now: at('2026-11-16T06:30:00-03:00'), enabled: true, types: { agua: { on: true, time: '06:00', days: [1] } }, sentToday: [] })).toEqual([]); });
  it('pausar por hoje', () => { expect(dueReminders({ now: at('2026-11-16T10:05:00-03:00'), enabled: true, types: on, pausedOn: '2026-11-16', sentToday: [] })).toEqual([]); });
  it('máximo 4 por dia', () => { expect(dueReminders({ now: at('2026-11-16T10:05:00-03:00'), enabled: true, types: on, sentToday: ['a','b','c','d'] })).toEqual([]); });
  it('respeita dias', () => { expect(dueReminders({ now: at('2026-11-16T19:05:00-03:00'), enabled: true, types: { relatorio: { on: true, time: '19:00', days: [0] } }, sentToday: [] })).toEqual([]); });
});
