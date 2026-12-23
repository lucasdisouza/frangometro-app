import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Lucas (23/12): "pq não aparece a foto do usuário? deveria aparecer" +
// "vc deveria ver tipo um perfil tb". Trava: tocar numa pessoa abre o
// perfil com foto, bio, @, relação e conquistas; sem foto, iniciais.

const mockProfile = vi.hoisted(() => ({ relation: 'grupo', workouts: 7, restDays: 2 }));
vi.mock('@/lib/social.functions', () => ({
  getSocialProfile: vi.fn(async () => ({
    profile: {
      userId: 'u1', username: 'amiga', displayName: 'Amiga da Granja',
      bio: 'Treinando sem pressa, descanso conta.',
      avatarUrl: 'https://exemplo.test/foto.jpg', paused: false,
      relation: mockProfile.relation, status: 'treinei',
      sharedGroups: [{ id: 'g1', name: 'Granja da firma' }],
      seasons: { challengesJoined: 2, challengesFinished: 1, titles: ['Terminou uma temporada'] },
      mutualFriends: [],
      inviteGroups: [{ id: 'g2', name: 'Granja do bairro' }],
      achievements: {
        workouts: mockProfile.workouts, restDays: mockProfile.restDays, streak: 3,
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

afterEach(() => { cleanup(); mockProfile.relation = 'grupo'; mockProfile.workouts = 7; mockProfile.restDays = 2; });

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

  // Lucas (23/12): Flávio (amigo) e Yago (pedido enviado), os dois na
  // mesma granja e sem check-in, mostravam textos de conquista diferentes.
  // Estado vazio é padrão: depende do grupo dividido, nunca da relação.
  it.each(['amigo', 'pedido-enviado'])(
    'sem check-in e com grupo dividido, texto vazio é o mesmo (%s)', async (relation) => {
      mockProfile.relation = relation; mockProfile.workouts = 0; mockProfile.restDays = 0;
      render(<SocialProfileSheet userId="u1" today="2026-12-23" onClose={() => {}} />);
      expect(await screen.findByText(
        'Ainda sem check-in em desafio. O primeiro é o que o sofá mais teme.')).toBeTruthy();
      expect(screen.queryByText(/aparecem quando vocês dividem/)).toBeNull();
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
