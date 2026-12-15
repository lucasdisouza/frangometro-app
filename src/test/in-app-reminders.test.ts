import { describe, expect, it } from 'vitest';
import { configPristine, deriveReminderDefaults, dueInAppReminder, emptyReminderConfig, markReminderShown, mergeLegacyReminders, normalizeReminderConfig, planWeekdays } from '@/lib/reminder-rules';

const at = (iso: string) => new Date(iso); // horários em -03:00 (America/Bahia)
const config = normalizeReminderConfig({ enabled: true, timezone: 'America/Bahia', types: { agua: { on: true, time: '10:00', days: [0, 1, 2, 3, 4, 5, 6] }, refeicoes: { on: true, time: '12:30', days: [0, 1, 2, 3, 4, 5, 6] } } });

describe('lembretes unificados (configuração única, entrega dentro do app)', () => {
  it('desligados por padrão e lixo normaliza', () => {
    expect(configPristine(emptyReminderConfig())).toBe(true);
    expect(normalizeReminderConfig({ types: { agua: { on: true, time: '25:99', days: [9, 1, 1] } } }).types.agua).toEqual({ on: true, time: '10:00', days: [1] });
    expect(dueInAppReminder({ now: at('2026-11-14T15:00:00-03:00'), config: emptyReminderConfig(), shown: null })).toBeNull();
  });
  it('só aparece depois do horário, uma vez por dia por tipo', () => {
    expect(dueInAppReminder({ now: at('2026-11-14T09:59:00-03:00'), config, shown: null })).toBeNull();
    expect(dueInAppReminder({ now: at('2026-11-14T10:00:00-03:00'), config, shown: null })).toBe('agua');
    const shown = markReminderShown(null, 'agua', '2026-11-14');
    expect(dueInAppReminder({ now: at('2026-11-14T11:00:00-03:00'), config, shown })).toBeNull();
    expect(dueInAppReminder({ now: at('2026-11-14T12:30:00-03:00'), config, shown })).toBe('refeicoes');
    expect(dueInAppReminder({ now: at('2026-11-15T10:05:00-03:00'), config, shown })).toBe('agua');
  });
  it('respeita silêncio 22h–7h, pausa do dia, dias da semana e já feito', () => {
    expect(dueInAppReminder({ now: at('2026-11-14T22:10:00-03:00'), config, shown: null })).toBeNull();
    expect(dueInAppReminder({ now: at('2026-11-15T06:59:00-03:00'), config, shown: null })).toBeNull();
    expect(dueInAppReminder({ now: at('2026-11-14T13:00:00-03:00'), config: { ...config, pausedOn: '2026-11-14' }, shown: null })).toBeNull();
    expect(dueInAppReminder({ now: at('2026-11-14T13:00:00-03:00'), config, shown: null, done: { agua: true } })).toBe('refeicoes');
    const weekdaysOnly = normalizeReminderConfig({ enabled: true, timezone: 'America/Bahia', types: { treino: { on: true, time: '18:00', days: [1, 3, 5] } } });
    expect(dueInAppReminder({ now: at('2026-11-14T19:00:00-03:00'), config: weekdaysOnly, shown: null })).toBeNull(); // sábado
    expect(dueInAppReminder({ now: at('2026-11-16T19:00:00-03:00'), config: weekdaysOnly, shown: null })).toBe('treino'); // segunda
  });
  it('migração junta push antigo e dentro-do-app antigo sem perder ligado', () => {
    const merged = mergeLegacyReminders(
      { enabled: true, timezone: 'America/Bahia', types: { treino: { on: true, time: '07:00', days: [1, 3] } }, paused_on: null },
      { agua: { on: true, time: '09:30' }, refeicao: { on: false, time: '12:00' } },
    );
    expect(merged.types.treino).toEqual({ on: true, time: '07:00', days: [1, 3] });
    expect(merged.types.agua).toMatchObject({ on: true, time: '09:30' });
    expect(merged.types.refeicoes.on).toBe(false);
    expect(merged.enabled).toBe(true);
    expect(configPristine(mergeLegacyReminders(null, null))).toBe(true);
  });
  it('horários derivados de slots de refeição e dias do plano', () => {
    const derived = deriveReminderDefaults({ slots: [{ name: 'Café da manhã', time: '07:30' }, { name: 'Almoço', time: '12:45' }], planWeekdays: [1, 3, 5] });
    expect(derived).toEqual({ refeicoes: { time: '12:45' }, treino: { days: [1, 3, 5] } });
    expect(deriveReminderDefaults({})).toEqual({});
    // 2026-11-16 é segunda; plano seg/qua/sex
    expect(planWeekdays(d => (['2026-11-16', '2026-11-18', '2026-11-20'].includes(d) ? 'A' : 'rest'), '2026-11-16')).toEqual([1, 3, 5]);
  });
});
