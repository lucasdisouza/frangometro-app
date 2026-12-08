import { describe, expect, it } from 'vitest';
import { closeSessionReason, rememberEnded, STALE_EMPTY_SESSION_MS } from '@/components/frangometro/workout-session-rules';
import { dayLabel, relativeDay, shortDayLabel } from '@/components/frangometro/day-labels';
import { mergeDoc } from '@/components/frangometro/sync-merge';
import { SYNC_KEYS } from '@/components/frangometro/cloud-sync';

const now = new Date('2026-11-15T20:00:00').getTime();
const session = (over: object = {}) => ({ id: 'w1', start: now - 3600000, exercises: [{ sets: [{ done: false }] }], ...over });

describe('treino em andamento fantasma', () => {
  it('treino descartado em outro aparelho não volta', () => {
    expect(closeSessionReason(session(), ['w1'], [], now)).toBe('ended');
  });
  it('treino já terminado (está no histórico) não volta', () => {
    expect(closeSessionReason(session(), [], ['w1'], now)).toBe('ended');
  });
  it('treino vazio esquecido por mais de 6 h sai sozinho', () => {
    expect(STALE_EMPTY_SESSION_MS).toBe(6 * 3600000);
    expect(closeSessionReason(session({ start: now - 7 * 3600000 }), [], [], now)).toBe('stale');
  });
  it('treino com série feita, ou recente, continua aberto', () => {
    expect(closeSessionReason(session({ start: now - 7 * 3600000, exercises: [{ sets: [{ done: true }] }] }), [], [], now)).toBeNull();
    expect(closeSessionReason(session(), [], [], now)).toBeNull();
  });
  it('lista de encerrados não repete e junta entre aparelhos', () => {
    expect(rememberEnded(['a', 'w1'], 'w1')).toEqual(['w1', 'a']);
    expect(mergeDoc(['w2'], ['w1'])).toEqual(['w1', 'w2']);
    expect(SYNC_KEYS).toContain('ended-workouts');
  });
});

describe('datas com hoje/amanhã/ontem', () => {
  const today = '2026-11-15';
  it('nomeia os dias perto de hoje', () => {
    expect(relativeDay('2026-11-15', today)).toBe('Hoje');
    expect(relativeDay('2026-11-16', today)).toBe('Amanhã');
    expect(relativeDay('2026-11-14', today)).toBe('Ontem');
    expect(relativeDay('2026-11-13', today)).toBe('Anteontem');
    expect(relativeDay('2026-11-20', today)).toBe('');
  });
  it('sempre mostra a data junto', () => {
    expect(dayLabel('2026-11-15', undefined, today)).toBe('Hoje · 15/11/2026');
    expect(dayLabel('2026-11-10', undefined, today)).toBe('10/11/2026');
    expect(shortDayLabel('2026-11-16', today)).toBe('Amanhã · 16 de nov.');
  });
});
