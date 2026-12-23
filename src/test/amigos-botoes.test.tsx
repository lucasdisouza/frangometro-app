import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Lucas (23/12): "a disposição dos botões aqui não tá boa" — bandeira sozinha
// na linha de baixo, ícone sem rótulo, abas sticky sobre o perfil.
// Trava: Cutucar + "Mais ações" (Desfazer amizade/Bloquear/Denunciar com
// texto) e pedido enviado com "Cancelar pedido" rotulado.

const person = (userId: string, username: string, displayName: string) => ({
  userId, username, displayName, bio: '', discoverable: false, paused: false,
  avatarUrl: null, status: null, nudgesEnabled: true,
});

vi.mock('@/lib/social.functions', () => ({
  getSocialState: vi.fn(async () => ({
    profile: {
      ...person('u1', 'lucas', 'Lucas'), shareWorkouts: true, status: null,
      statusVisibility: 'amigos', achievementsVisibility: 'amigos', hasProfileLink: false,
    },
    friends: [person('u2', 'flavio', 'Flávio')],
    incoming: [], outgoing: [person('u3', 'yago', 'Yago')], blocked: [], feed: [],
    nudgesSentToday: [], nudgesReceived: [],
  })),
  activateSocial: vi.fn(), createProfileLink: vi.fn(), createSocialPost: vi.fn(),
  deleteSocialIdentity: vi.fn(), deleteSocialPost: vi.fn(), reactSocial: vi.fn(),
  redeemProfileLink: vi.fn(), reportSocial: vi.fn(), revokeProfileLink: vi.fn(),
  searchSocialUser: vi.fn(), sendSocialNudge: vi.fn(), setSocialStatus: vi.fn(),
  socialFriendAction: vi.fn(async () => ({ ok: true })), updateProfilePrivacy: vi.fn(),
  updateSocialAvatar: vi.fn(), updateSocialProfile: vi.fn(),
  getSocialProfile: vi.fn(), getFriendRequestCount: vi.fn(async () => ({ count: 0 })),
}));

vi.mock('@/lib/competition.functions', () => ({
  getCompetitionState: vi.fn(async () => ({ groups: [] })),
  checkinChallenge: vi.fn(), createChallenge: vi.fn(), createGroupInvite: vi.fn(),
  createSocialGroup: vi.fn(), deleteChallengeCheckin: vi.fn(), deleteSocialGroup: vi.fn(),
  invalidateChallengeCheckin: vi.fn(), joinChallenge: vi.fn(), leaveChallenge: vi.fn(),
  leaveSocialGroup: vi.fn(), redeemGroupInvite: vi.fn(), reportCheckinPhoto: vi.fn(),
  restoreCheckinPhoto: vi.fn(), setCheckinPhoto: vi.fn(),
  commentCheckin: vi.fn(), deleteCheckinComment: vi.fn(), reactCheckin: vi.fn(),
  reportCheckinComment: vi.fn(),
}));

vi.mock('@/components/frangometro/cloud-provider', () => ({
  CloudProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useCloud: () => ({
    generation: 0, authReady: true, syncState: 'em-dia',
    session: { user: { id: 'u1' } }, email: 'lucas@teste.dev', accountName: 'Lucas',
    lastError: '', signInWithGoogle: vi.fn(), signOut: vi.fn(), syncNow: vi.fn(),
  }),
}));

vi.mock('@/components/frangometro/complete-state', () => ({
  useComplete: () => ({ today: '2026-12-23', todayWorkouts: [] }),
}));

import { SocialPanel } from '@/components/frangometro/social';

afterEach(() => cleanup());

describe('botões de Amigos (render)', () => {
  it('Cutucar + Mais ações com rótulos; nada de bandeira solta', async () => {
    render(<SocialPanel view="amigos" />);
    expect(await screen.findByRole('button', { name: /Cutucar/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Denunciar/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Bloquear/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Mais ações para @flavio/ }));
    expect(screen.getByRole('button', { name: /Desfazer amizade/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Bloquear/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Denunciar/ })).toBeTruthy();
  }, 30000);

  it('pedido enviado tem selo e Cancelar pedido rotulado', async () => {
    render(<SocialPanel view="amigos" />);
    expect(await screen.findByText('Pedido enviado')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Cancelar pedido/ })).toBeTruthy();
  }, 30000);
});
