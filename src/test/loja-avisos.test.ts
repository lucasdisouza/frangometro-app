import { describe, expect, it } from 'vitest';
import {
  LOJA_AVISOS, lojaAvisoDoDia, shouldShowLojaReminder,
  type LojaReminderState,
} from '@/lib/loja-avisos';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-23T12:00:00-03:00');
const state = (patch: Partial<LojaReminderState> = {}): LojaReminderState => ({
  firstSeenAt: NOW - 30 * DAY,
  lastShownAt: null,
  dismissedAt: null,
  visitedLojaAt: null,
  ...patch,
});
const ctx = { now: NOW, page: 'hoje', workoutActive: false };

describe('avisos da Loja do Frango', () => {
  it('frase do dia é estável no dia e roda entre dias', () => {
    expect(lojaAvisoDoDia(NOW)).toBe(lojaAvisoDoDia(NOW + 3 * 60 * 60 * 1000));
    const week = new Set(Array.from({ length: 7 }, (_, i) => lojaAvisoDoDia(NOW + i * DAY)));
    expect(week.size).toBe(LOJA_AVISOS.length);
    for (const frase of LOJA_AVISOS) {
      expect(frase.toLowerCase()).toContain('link');
      expect(frase.toLowerCase()).not.toMatch(/emagre|ganho de massa|garantid/);
    }
  });

  it('mostra no máximo 1x a cada 3 dias, só em Hoje/Evolução', () => {
    expect(shouldShowLojaReminder(state(), ctx)).toBe(true);
    expect(shouldShowLojaReminder(state(), { ...ctx, page: 'evolucao' })).toBe(true);
    expect(shouldShowLojaReminder(state({ lastShownAt: NOW - 2 * DAY }), ctx)).toBe(false);
    expect(shouldShowLojaReminder(state({ lastShownAt: NOW - 3 * DAY }), ctx)).toBe(true);
    for (const page of ['ofertas', 'treino', 'comer', 'frangada', 'perfil']) {
      expect(shouldShowLojaReminder(state(), { ...ctx, page })).toBe(false);
    }
  });

  it('nunca durante treino, nunca no primeiro dia', () => {
    expect(shouldShowLojaReminder(state(), { ...ctx, workoutActive: true })).toBe(false);
    expect(shouldShowLojaReminder(state({ firstSeenAt: null }), ctx)).toBe(false);
    expect(shouldShowLojaReminder(state({ firstSeenAt: NOW - 2 * 60 * 60 * 1000 }), ctx)).toBe(false);
  });

  it('dispensar silencia 14 dias; visitar a Loja silencia 7', () => {
    expect(shouldShowLojaReminder(state({ dismissedAt: NOW - 13 * DAY }), ctx)).toBe(false);
    expect(shouldShowLojaReminder(state({ dismissedAt: NOW - 14 * DAY }), ctx)).toBe(true);
    expect(shouldShowLojaReminder(state({ visitedLojaAt: NOW - 6 * DAY }), ctx)).toBe(false);
    expect(shouldShowLojaReminder(state({ visitedLojaAt: NOW - 7 * DAY }), ctx)).toBe(true);
  });
});
