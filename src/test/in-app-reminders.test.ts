import { describe, expect, it } from 'vitest';
import { dueInApp, IN_APP_DEFAULTS, markShown, normalizeInAppPrefs } from '@/lib/in-app-reminder-rules';

const at = (iso: string) => new Date(iso); // horários em -03:00 (America/Bahia)
const on = normalizeInAppPrefs({ agua: { on: true, time: '10:00' }, refeicao: { on: true, time: '12:30' }, treino: { on: false, time: '18:00' } });

describe('lembretes dentro do app', () => {
  it('desligados por padrão e horário inválido volta ao padrão', () => {
    const p = normalizeInAppPrefs({ agua: { on: true, time: '25:99' } });
    expect(p.agua).toEqual({ on: true, time: '10:00' });
    expect(normalizeInAppPrefs(null)).toEqual(IN_APP_DEFAULTS);
    expect(dueInApp({ now: at('2026-11-14T15:00:00-03:00'), prefs: IN_APP_DEFAULTS, shown: null })).toBeNull();
  });
  it('só aparece depois do horário escolhido', () => {
    expect(dueInApp({ now: at('2026-11-14T09:59:00-03:00'), prefs: on, shown: null })).toBeNull();
    expect(dueInApp({ now: at('2026-11-14T10:00:00-03:00'), prefs: on, shown: null })).toBe('agua');
  });
  it('uma vez por dia por tipo, e volta no dia seguinte', () => {
    const shown = markShown(null, 'agua', '2026-11-14');
    expect(dueInApp({ now: at('2026-11-14T11:00:00-03:00'), prefs: on, shown })).toBeNull();
    expect(dueInApp({ now: at('2026-11-14T12:30:00-03:00'), prefs: on, shown })).toBe('refeicao');
    expect(dueInApp({ now: at('2026-11-15T10:05:00-03:00'), prefs: on, shown })).toBe('agua');
  });
  it('nada entre 22h e 7h', () => {
    expect(dueInApp({ now: at('2026-11-14T22:10:00-03:00'), prefs: on, shown: null })).toBeNull();
    expect(dueInApp({ now: at('2026-11-15T06:59:00-03:00'), prefs: on, shown: null })).toBeNull();
  });
  it('não lembra do que já foi feito', () => {
    expect(dueInApp({ now: at('2026-11-14T13:00:00-03:00'), prefs: on, shown: null, done: { agua: true } })).toBe('refeicao');
  });
  it('desligado não aparece', () => {
    expect(dueInApp({ now: at('2026-11-14T19:00:00-03:00'), prefs: on, shown: markShown(markShown(null, 'agua', '2026-11-14'), 'refeicao', '2026-11-14') })).toBeNull();
  });
});
