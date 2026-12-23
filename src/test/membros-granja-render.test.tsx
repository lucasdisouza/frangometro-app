import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Lucas (23/12): "tem como ver as pessoas que fazem parte da msm granja?"
// Não tinha: o cartão do grupo só mostrava a contagem. Trava: lista com
// todo mundo do grupo (mesmo fora de desafio), nome, @ e selo de admin.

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

import { GroupMembers } from '@/components/frangometro/competition';

afterEach(() => cleanup());

describe('Quem tá na granja (render)', () => {
  it('lista membros com nome, @, selo Admin e você, admin primeiro', () => {
    render(<GroupMembers meId="u2" group={{
      id: 'g1', name: 'Granja da firma', description: '', ownerId: 'u1', myRole: 'membro',
      challenges: [],
      members: [
        { person: { userId: 'u3', username: 'amigo', displayName: 'Amigo do Treino' }, role: 'membro' },
        { person: { userId: 'u2', username: 'voce', displayName: 'Você Mesmo' }, role: 'membro' },
        { person: { userId: 'u1', username: 'dona', displayName: 'Dona da Granja' }, role: 'admin' },
      ],
    }} />);
    expect(screen.getByText(/Quem tá na granja · 3/)).toBeTruthy();
    expect(screen.getByText('Dona da Granja')).toBeTruthy();
    expect(screen.getByText('@dona')).toBeTruthy();
    expect(screen.getByText('Admin')).toBeTruthy();
    expect(screen.getByText('você')).toBeTruthy();
    expect(screen.getByText(/Só quem é deste grupo privado vê/)).toBeTruthy();
    const items = screen.getAllByRole('listitem');
    expect(items[0]?.textContent).toContain('Dona da Granja');
    expect(items.map(i => i.textContent).join(' ')).not.toMatch(/kg|calorias|localização/i);
  });
});
