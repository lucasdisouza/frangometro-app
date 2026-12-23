import { render, screen, cleanup, act, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Regressão 23/12: comentários/reações de check-in sumiram da UI no merge do
// redesign GymRats (servidor seguia mandando comments/reactions). Este teste
// renderiza um check-in recente com comentário e garante thread + caixa +
// só as 3 reações que servidor/banco aceitam.
const { commentCheckin, reactCheckin } = vi.hoisted(() => ({
  commentCheckin: vi.fn(async () => ({ ok: true })),
  reactCheckin: vi.fn(async () => ({ ok: true })),
}));

vi.mock('@/lib/competition.functions', () => ({
  getCompetitionState: vi.fn(async () => ({
    groups: [{
      id: 'g1', name: 'Frangada teste', description: '', ownerId: 'u2', myRole: 'membro',
      members: [
        { person: { userId: 'u1', username: 'lucas', displayName: 'Lucas' }, role: 'membro' },
        { person: { userId: 'u2', username: 'yago', displayName: 'Yago' }, role: 'admin' },
      ],
      challenges: [{
        id: 'c1', title: '21 dias', mode: 'constancia',
        startsOn: '2026-12-20', endsOn: '2027-01-09', status: 'rolando',
        myParticipation: { weeklyGoal: 3, teamName: null },
        standings: [],
        cooperative: { percent: 0, targetPercent: 80, reached: false },
        teams: [],
        recentCheckins: [{
          id: 'k1', userId: 'u2',
          person: { userId: 'u2', username: 'yago', displayName: 'Yago' },
          localDate: '2026-12-23', kind: 'treino', source: 'manual',
          invalidated: false, invalidatedReason: null,
          hasPhoto: false, photoHidden: false, photoUrl: null,
          comments: [
            { id: 'cm1', text: 'O sofá chorou mesmo', createdAt: '2026-12-23T01:00:00Z',
              person: { userId: 'u1', username: 'lucas', displayName: 'Lucas' } },
            { id: 'cm2', text: 'Treinou mesmo, frango', createdAt: '2026-12-23T01:05:00Z',
              person: { userId: 'u2', username: 'yago', displayName: 'Yago' } },
          ],
          reactions: { counts: { frango: 2, respeito: 1 }, mine: 'frango' },
        }],
      }],
    }],
  })),
  checkinChallenge: vi.fn(), createChallenge: vi.fn(), createGroupInvite: vi.fn(),
  createSocialGroup: vi.fn(), deleteChallengeCheckin: vi.fn(), deleteSocialGroup: vi.fn(),
  invalidateChallengeCheckin: vi.fn(), joinChallenge: vi.fn(), leaveChallenge: vi.fn(),
  leaveSocialGroup: vi.fn(), redeemGroupInvite: vi.fn(), reportCheckinPhoto: vi.fn(),
  restoreCheckinPhoto: vi.fn(), setCheckinPhoto: vi.fn(),
  commentCheckin, deleteCheckinComment: vi.fn(), reactCheckin,
  reportCheckinComment: vi.fn(),
}));

import { CompetitionPanel } from '@/components/frangometro/competition';

afterEach(() => cleanup());

describe('comentários do check-in voltaram', () => {
  it('mostra comentário, caixa Comenta aí e só 3 reações', async () => {
    render(<CompetitionPanel meId="u1" today="2026-12-23" trainedToday={false} section="ranking" />);
    await act(async () => { await new Promise(r => setTimeout(r, 50)); });
    expect(screen.getByText(/Check-ins recentes · comenta e reage/)).toBeTruthy();
    expect(screen.getByText('O sofá chorou mesmo')).toBeTruthy();
    const input = screen.getByLabelText(/Comentar no check-in de Yago/);
    expect((input as HTMLInputElement).placeholder).toContain('Comenta aí');
    expect(screen.getByRole('button', { name: /Frango! 2/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Respeito 1/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /O sofá chorou/ })).toBeTruthy();
    // Reações expandidas do feed social NÃO entram aqui: servidor só aceita 3.
    expect(screen.queryByRole('button', { name: /Virou galo/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Constância!/ })).toBeNull();

    fireEvent.change(input, { target: { value: 'Boa, frango!' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Comentar/ }));
      await new Promise(r => setTimeout(r, 20));
    });
    expect(commentCheckin).toHaveBeenCalledWith({ data: { checkinId: 'k1', text: 'Boa, frango!' } });
    // Meu comentário: apagar. Do outro (não sou dono nem admin): denunciar.
    expect(screen.getByRole('button', { name: /Apagar comentário de Lucas/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Denunciar comentário de Yago/ })).toBeTruthy();
    // Reação marcada (mine=frango) e toggle chama o server.
    expect(screen.getByRole('button', { name: /Frango! 2/ }).getAttribute('aria-pressed')).toBe('true');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Respeito 1/ }));
      await new Promise(r => setTimeout(r, 20));
    });
    expect(reactCheckin).toHaveBeenCalledWith({ data: { checkinId: 'k1', kind: 'respeito' } });
  }, 30000);
});
