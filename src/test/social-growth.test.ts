import { describe, expect, it } from 'vitest';
import {
  FREE_FOREVER, NEVER_SELL, inviteMessage, nextActivationStep, raelWeeklyChallenge,
  resultShareMessage, retentionNudge, viralCoefficient,
} from '@/lib/social-growth';

describe('social-growth', () => {
  it('convite leva código, regra justa e caminho de entrada', () => {
    const msg = inviteMessage('Frangada da firma', 'abc234xyz');
    expect(msg).toContain('ABC234XYZ');
    expect(msg).toContain('% da meta');
    expect(msg).toContain('descanso planejado também conta');
    expect(msg).not.toMatch(/caloria|\d+\s?kg/i);
  });

  it('resultado compartilhável não expõe saúde e limita o percentual', () => {
    const msg = resultShareMessage({ challengeTitle: '21 dias sem fugir', percent: 140, position: 2 });
    expect(msg).toContain('100%');
    expect(msg).toContain('2º no ranking');
    expect(msg).not.toMatch(/kg|caloria/i);
  });

  it('desafio do Rael é determinístico e rotaciona por semana', () => {
    expect(raelWeeklyChallenge('2026-12-23').id).toBe(raelWeeklyChallenge('2026-12-25').id);
    const ids = new Set(Array.from({ length: 8 }, (_, i) =>
      raelWeeklyChallenge(new Date(Date.UTC(2026, 0, 5 + i * 7)).toISOString()).id));
    expect(ids.size).toBe(8);
  });

  it('ativação pede uma ação por vez, terminando no convite', () => {
    const base = { hasProfile: false, friends: 0, groups: 0, inChallenge: false, checkins: 0, invitedSomeone: false };
    expect(nextActivationStep(base)?.id).toBe('perfil');
    expect(nextActivationStep({ ...base, hasProfile: true })?.id).toBe('grupo');
    expect(nextActivationStep({ ...base, hasProfile: true, groups: 1 })?.id).toBe('desafio');
    expect(nextActivationStep({ ...base, hasProfile: true, groups: 1, inChallenge: true })?.id).toBe('checkin');
    expect(nextActivationStep({ ...base, hasProfile: true, groups: 1, inChallenge: true, checkins: 1 })?.id).toBe('convite');
    expect(nextActivationStep({ ...base, hasProfile: true, groups: 1, inChallenge: true, checkins: 1, invitedSomeone: true })).toBeNull();
  });

  it('retenção sem spam: teto semanal, descanso respeitado, meta batida silencia', () => {
    expect(retentionNudge({ daysSinceCheckin: 9, goalPercent: 10, challengeEndsInDays: null, nudgesThisWeek: 2 })).toBeNull();
    expect(retentionNudge({ daysSinceCheckin: 9, goalPercent: 10, challengeEndsInDays: null, nudgesThisWeek: 0, restPlannedToday: true })).toBeNull();
    expect(retentionNudge({ daysSinceCheckin: 1, goalPercent: 100, challengeEndsInDays: 0, nudgesThisWeek: 0 })).toBeNull();
    expect(retentionNudge({ daysSinceCheckin: 5, goalPercent: 20, challengeEndsInDays: null, nudgesThisWeek: 0 })?.id).toBe('sumido');
    expect(retentionNudge({ daysSinceCheckin: 0, goalPercent: 80, challengeEndsInDays: 1, nudgesThisWeek: 0 })?.id).toBe('reta-final');
  });

  it('coeficiente viral e travas de monetização', () => {
    expect(viralCoefficient({ invitesSent: 10, joinedFromInvites: 3, activeUsers: 10 })).toBe(0.3);
    expect(viralCoefficient({ invitesSent: 0, joinedFromInvites: 0, activeUsers: 0 })).toBe(0);
    expect(FREE_FOREVER.join(' ')).toContain('ranking');
    expect(NEVER_SELL.join(' ')).toContain('pontos');
  });
});
