import { describe, expect, it } from 'vitest';
import {
  canViewSocialProfile, profileAchievements, profileRelation, validSocialAvatarPath,
  type ProfileGateInput,
} from '@/lib/social-profile-rules';

const base: ProfileGateInput = {
  meId: 'eu', targetId: 'outra', targetPaused: false, mePaused: false,
  blockedEither: false, friendship: null, requestedByMe: false,
  sharedGroups: 0, discoverable: false,
};

describe('perfil social: privacidade ao tocar numa pessoa', () => {
  it('estranho sem relação não abre; amigo, pedido, grupo e buscável abrem', () => {
    expect(canViewSocialProfile(base)).toBe(false);
    expect(profileRelation(base)).toBe('nenhuma');
    expect(canViewSocialProfile({ ...base, friendship: 'amigos' })).toBe(true);
    expect(profileRelation({ ...base, friendship: 'pendente' })).toBe('pedido-recebido');
    expect(profileRelation({ ...base, friendship: 'pendente', requestedByMe: true })).toBe('pedido-enviado');
    expect(canViewSocialProfile({ ...base, sharedGroups: 1 })).toBe(true);
    expect(profileRelation({ ...base, sharedGroups: 2 })).toBe('grupo');
    expect(canViewSocialProfile({ ...base, discoverable: true })).toBe(true);
    expect(canViewSocialProfile({ ...base, targetId: 'eu' })).toBe(true);
  });

  it('bloqueio e pausa fecham o perfil, mesmo sendo amigo ou do grupo', () => {
    expect(canViewSocialProfile({ ...base, friendship: 'amigos', blockedEither: true })).toBe(false);
    expect(canViewSocialProfile({ ...base, sharedGroups: 1, targetPaused: true })).toBe(false);
    expect(canViewSocialProfile({ ...base, friendship: 'amigos', mePaused: true })).toBe(false);
    // A própria pessoa sempre vê o próprio perfil, pausado ou não.
    expect(canViewSocialProfile({ ...base, targetId: 'eu', targetPaused: true, mePaused: true })).toBe(true);
  });

  it('foto do perfil só no caminho próprio do bucket privado', () => {
    const uid = '123e4567-e89b-12d3-a456-426614174000';
    expect(validSocialAvatarPath(`${uid}/avatar/123e4567-e89b-12d3-a456-426614174001.jpg`, uid)).toBe(true);
    expect(validSocialAvatarPath(`${uid}/123e4567-e89b-12d3-a456-426614174001.jpg`, uid)).toBe(false);
    expect(validSocialAvatarPath(`outra-pessoa/avatar/123e4567-e89b-12d3-a456-426614174001.jpg`, uid)).toBe(false);
    expect(validSocialAvatarPath(`${uid}/checkins/123e4567-e89b-12d3-a456-426614174001.jpg`, uid)).toBe(false);
    expect(validSocialAvatarPath(`${uid}/../segredo.jpg`, uid)).toBe(false);
  });

  it('conquistas contam presença e descanso, invalidado fora', () => {
    const r = profileAchievements([
      { localDate: '2026-12-21', kind: 'treino' },
      { localDate: '2026-12-22', kind: 'descanso' },
      { localDate: '2026-12-23', kind: 'treino' },
      { localDate: '2026-12-23', kind: 'treino', invalidated: true },
    ], '2026-12-23');
    expect(r.workouts).toBe(2);
    expect(r.restDays).toBe(1);
    expect(r.streak).toBe(3);
    expect(r.badges.map(b => b.id)).toContain('primeiro');
    expect(r.badges.map(b => b.id)).toContain('descanso');
    expect(r.badges.map(b => b.id)).toContain('sequencia');
  });
});

import {
  canSeeProfileExtra, profileLinkTokenFromSearch, profileLinkUrl,
  seasonAchievements, statusOfDay,
} from '@/lib/social-profile-rules';

describe('pacote perfil: status, privacidade, link e temporadas', () => {
  it('visibilidade: amigos só amigo, granja amigo+grupo, ninguem só eu', () => {
    expect(canSeeProfileExtra('amigos', 'amigo')).toBe(true);
    expect(canSeeProfileExtra('amigos', 'grupo')).toBe(false);
    expect(canSeeProfileExtra('granja', 'grupo')).toBe(true);
    expect(canSeeProfileExtra('granja', 'buscavel')).toBe(false);
    expect(canSeeProfileExtra('granja', 'pedido-recebido')).toBe(false);
    expect(canSeeProfileExtra('ninguem', 'amigo')).toBe(false);
    expect(canSeeProfileExtra('ninguem', 'eu')).toBe(true);
  });
  it('status só vale no dia marcado e só kind conhecido', () => {
    expect(statusOfDay('treinei', '2026-12-23', '2026-12-23')).toBe('treinei');
    expect(statusOfDay('treinei', '2026-12-22', '2026-12-23')).toBeNull();
    expect(statusOfDay('correndo', '2026-12-23', '2026-12-23')).toBeNull();
    expect(statusOfDay(null, null, '2026-12-23')).toBeNull();
  });
  it('link do perfil monta e lê o token, lixo não passa', () => {
    const token = 'ABCDEFGHJKMNPQRSTUVWXYZ2';
    expect(profileLinkUrl('https://frangometro.frangometro.workers.dev/', token))
      .toBe(`https://frangometro.frangometro.workers.dev/frangada?perfil=${token}`);
    expect(profileLinkTokenFromSearch(`?perfil=${token.toLowerCase()}`)).toBe(token);
    expect(profileLinkTokenFromSearch('?perfil=curto')).toBeNull();
    expect(profileLinkTokenFromSearch('')).toBeNull();
  });
  it('temporadas: terminado só com check-in e prazo fechado', () => {
    const r = seasonAchievements([
      { endsOn: '2026-12-01', checkins: 5 },
      { endsOn: '2026-12-10', checkins: 0 },
      { endsOn: '2027-01-10', checkins: 3 },
    ], '2026-12-23');
    expect(r).toEqual({ challengesJoined: 3, challengesFinished: 1, titles: ['Terminou uma temporada'] });
  });
});
