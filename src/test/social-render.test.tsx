import { render, screen, cleanup, act } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Regressão 23/12: Amigos caía no error boundary porque competition.tsx usava
// <InfoText> sem importar (ReferenceError em render com groups: []).
// Build sem tsc não pega identificador livre: este teste renderiza de verdade.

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

vi.mock('@/lib/social.functions', () => ({
  getSocialState: vi.fn(async () => ({
    profile: {
      userId: 'u1', username: 'lucas', displayName: 'Lucas', bio: '',
      discoverable: false, paused: false, shareWorkouts: true,
    },
    friends: [], incoming: [], outgoing: [], blocked: [], feed: [],
  })),
  activateSocial: vi.fn(), createSocialPost: vi.fn(), deleteSocialIdentity: vi.fn(),
  deleteSocialPost: vi.fn(), reactSocial: vi.fn(), reportSocial: vi.fn(),
  searchSocialUser: vi.fn(), socialFriendAction: vi.fn(), updateSocialProfile: vi.fn(),
}));

const SESSION = { user: { id: 'u1' } };
vi.mock('@/components/frangometro/cloud-provider', () => ({
  CloudProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useCloud: () => ({
    generation: 0, authReady: true, syncState: 'em-dia',
    session: SESSION, email: 'lucas@teste.dev', accountName: 'Lucas',
    lastError: '', signInWithGoogle: vi.fn(), signOut: vi.fn(), syncNow: vi.fn(),
  }),
}));

vi.mock('@/components/frangometro/complete-state', () => ({
  useComplete: () => ({ today: '2026-12-23', todayWorkouts: [] }),
}));

import { CompetitionPanel } from '@/components/frangometro/competition';
import { SocialPanel } from '@/components/frangometro/social';

afterEach(() => cleanup());

describe('social renderiza sem crash', () => {
  it('CompetitionPanel com nenhum grupo mostra explicação visível', async () => {
    render(<CompetitionPanel meId="u1" today="2026-12-23" trainedToday={false} />);
    await act(async () => { await new Promise(r => setTimeout(r, 50)); });
    expect(screen.getByText(/Começa criando um grupo/)).toBeTruthy();
    expect(screen.getByText(/A Frangada, competição da Granja, é constância/)).toBeTruthy();
  }, 30000);

  it('SocialPanel com perfil ativo abre feed + Granja', async () => {
    render(<SocialPanel view="grupos" />);
    await act(async () => { await new Promise(r => setTimeout(r, 50)); });
    expect(screen.queryByText(/A parte de amigos travou/)).toBeNull();
    expect(screen.getByText(/GRANJA · GRUPOS E DESAFIOS/)).toBeTruthy();
  }, 30000);
});
