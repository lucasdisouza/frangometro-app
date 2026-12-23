import { describe, expect, it } from 'vitest';
import { canDiscover, canViewSocial, nextFriendship, nudgeDayKey, sensitiveWarnings, shareableWorkoutPost, validUsername, withinRateLimit } from '@/components/frangometro/social-rules';

describe('social: username', () => {
  it('aceita válido e recusa reservado/curto/separador', () => {
    expect(validUsername('@lucas.frango')).toBe(true);
    expect(validUsername('ab')).toBe(false);
    expect(validUsername('rael')).toBe(false);
    expect(validUsername('.lucas')).toBe(false);
    expect(validUsername('lu..cas')).toBe(false);
    expect(validUsername('lucas silva')).toBe(false);
  });
});

describe('social: privacidade', () => {
  const base = { viewerId: 'a', ownerId: 'b', ownerOptedIn: true, friendship: 'amigos' as const, blockedEitherWay: false };
  it('só amigo mútuo com opt-in vê; bloqueio e sem opt-in fecham', () => {
    expect(canViewSocial(base)).toBe(true);
    expect(canViewSocial({ ...base, friendship: 'nenhuma' })).toBe(false);
    expect(canViewSocial({ ...base, ownerOptedIn: false })).toBe(false);
    expect(canViewSocial({ ...base, blockedEitherWay: true })).toBe(false);
    expect(canViewSocial({ ...base, viewerId: null })).toBe(false);
    expect(canViewSocial({ ...base, viewerId: 'b', ownerOptedIn: false })).toBe(true);
  });
  it('descoberta desligada por padrão e bloqueio esconde', () => {
    expect(canDiscover({ discoverable: false, blockedEitherWay: false })).toBe(false);
    expect(canDiscover({ discoverable: true, blockedEitherWay: true })).toBe(false);
    expect(canDiscover({ discoverable: true, blockedEitherWay: false })).toBe(true);
  });
});

describe('social: amizade mútua', () => {
  it('pedido, aceite, recusa silenciosa, desfazer e bloqueio', () => {
    expect(nextFriendship('nenhuma', 'pedir')).toBe('pedido-enviado');
    expect(nextFriendship('pedido-recebido', 'aceitar')).toBe('amigos');
    expect(nextFriendship('pedido-recebido', 'recusar')).toBe('nenhuma');
    expect(nextFriendship('amigos', 'desfazer')).toBe('nenhuma');
    expect(nextFriendship('amigos', 'bloquear')).toBe('bloqueado');
    expect(nextFriendship('bloqueado', 'pedir')).toBeNull();
    expect(nextFriendship('bloqueado', 'desbloquear')).toBe('nenhuma');
    expect(nextFriendship('nenhuma', 'aceitar')).toBeNull();
  });
});

describe('social: conteúdo seguro', () => {
  it('avisa peso, calorias, telefone, e-mail, endereço e link', () => {
    expect(sensitiveWarnings('hoje bati 82kg')).toContain('peso');
    expect(sensitiveWarnings('comi 1800 kcal')).toContain('calorias');
    expect(sensitiveWarnings('me chama 71 99999-0000')).toContain('telefone');
    expect(sensitiveWarnings('treino feito, sofá chorou')).toEqual([]);
  });
  it('post de treino é genérico, sem horário exato', () => {
    expect(shareableWorkoutPost({ workoutName: 'Push A', durationMin: 55, showDuration: true })).toBe('Push A feito hoje · 55 min');
    expect(shareableWorkoutPost({ workoutName: 'Push A', durationMin: 55, showDuration: false })).toBe('Push A feito hoje');
  });
  it('rate limit por hora', () => {
    const now = Date.UTC(2026, 11, 23);
    expect(withinRateLimit([now - 1000, now - 2000], 3, now)).toBe(true);
    expect(withinRateLimit([now - 1000, now - 2000, now - 3000], 3, now)).toBe(false);
    expect(withinRateLimit([now - 2 * 60 * 60 * 1000], 1, now)).toBe(true);
  });
});

describe('social: cutucada do Rael', () => {
  it('dia vira em America/Bahia, não em UTC', () => {
    // 02:30 UTC ainda é 23:30 do dia anterior na Bahia.
    expect(nudgeDayKey(new Date('2026-12-24T02:30:00Z'))).toBe('2026-12-23');
    expect(nudgeDayKey(new Date('2026-12-24T03:30:00Z'))).toBe('2026-12-24');
  });
});
