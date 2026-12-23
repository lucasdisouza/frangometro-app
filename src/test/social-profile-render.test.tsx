import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Lucas (23/12): "pq não aparece a foto do usuário? deveria aparecer" +
// "vc deveria ver tipo um perfil tb". Trava: tocar numa pessoa abre o
// perfil com foto, bio, @, relação e conquistas; sem foto, iniciais.

vi.mock('@/lib/social.functions', () => ({
  getSocialProfile: vi.fn(async () => ({
    profile: {
      userId: 'u1', username: 'amiga', displayName: 'Amiga da Granja',
      bio: 'Treinando sem pressa, descanso conta.',
      avatarUrl: 'https://exemplo.test/foto.jpg', paused: false,
      relation: 'grupo', status: 'treinei',
      sharedGroups: [{ id: 'g1', name: 'Granja da firma' }],
      seasons: { challengesJoined: 2, challengesFinished: 1, titles: ['Terminou uma temporada'] },
      mutualFriends: [],
      inviteGroups: [{ id: 'g2', name: 'Granja do bairro' }],
      achievements: {
        workouts: 7, restDays: 2, streak: 3,
        badges: [{ id: 'sete', label: '7 treinos', hint: 'Uma semana de treinos somada no desafio.' }],
      },
      recentPosts: [], friendsCount: null,
      memberSince: '2026-12-23T12:00:00Z',
    },
  })),
  reportSocial: vi.fn(async () => ({ ok: true })),
  socialFriendAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock('@/lib/competition.functions', () => ({
  createGroupInvite: vi.fn(async () => ({ code: 'ABC234XYZ', expiresInDays: 7, maxUses: 20 })),
}));

import { PersonAvatar, SocialProfileSheet } from '@/components/frangometro/social-profile';

afterEach(() => cleanup());

describe('Perfil social ao tocar numa pessoa (render)', () => {
  it('abre com foto, nome, @, bio, relação, grupo dividido e conquistas', async () => {
    render(<SocialProfileSheet userId="u1" today="2026-12-23" onClose={() => {}} />);
    expect(await screen.findByText('Amiga da Granja')).toBeTruthy();
    expect(screen.getByText('@amiga')).toBeTruthy();
    expect(screen.getByText('Treinando sem pressa, descanso conta.')).toBeTruthy();
    expect(screen.getByText('Da sua granja')).toBeTruthy();
    expect(screen.getByText(/Vocês dividem: Granja da firma/)).toBeTruthy();
    expect(screen.getByText('7 treinos')).toBeTruthy();
    expect(screen.getByAltText('Foto de Amiga da Granja')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Pedir amizade/ })).toBeTruthy();
    expect(screen.getByText('Treinei hoje')).toBeTruthy();
    expect(screen.getByText(/Temporadas: 2 desafios · 1 terminado/)).toBeTruthy();
    expect(screen.getByText('Terminou uma temporada')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Convidar pra Granja do bairro/ })).toBeTruthy();
    expect(screen.getByText(/Peso, dieta, carga e localização nunca aparecem/)).toBeTruthy();
  });

  it('sem foto, mostra iniciais (nunca espaço vazio)', () => {
    render(<PersonAvatar person={{ userId: 'u2', username: 'amigo', displayName: 'Amigo do Treino', avatarUrl: null }} />);
    expect(screen.getByText('AT')).toBeTruthy();
  });

  it('tocar no membro chama a abertura do perfil', async () => {
    const { PersonTap } = await import('@/components/frangometro/social-profile');
    const onOpen = vi.fn();
    render(<PersonTap person={{ userId: 'u9', username: 'amiga', displayName: 'Amiga' }} onOpen={onOpen}>
      <span>Amiga</span>
    </PersonTap>);
    fireEvent.click(screen.getByRole('button', { name: /Ver perfil de Amiga/ }));
    expect(onOpen).toHaveBeenCalledWith('u9');
  });
});
