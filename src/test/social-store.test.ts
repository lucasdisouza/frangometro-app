import { describe, expect, it } from 'vitest';
import { blockedIdsOf, friendIdsOf, pairKey, postVisibleTo, reactionSummary, type Friendship, type SocialPost } from '@/lib/social-store';

const f = (status: 'pendente' | 'amigos', expiresAt = '2999-01-01'): Friendship => ({ a: 'eu', b: 'amigo', status, requestedBy: 'amigo', createdAt: '', updatedAt: '', expiresAt });
const post: SocialPost = { id: 'p1', authorId: 'amigo', kind: 'texto', text: 'oi', createdAt: '2026-12-23' };

describe('social-store', () => {
  it('pairKey é simétrica', () => { expect(pairKey('b', 'a')).toBe(pairKey('a', 'b')); });
  it('só amizade aceita e viva conta como amigo', () => {
    expect(friendIdsOf([f('amigos')], 'eu', Date.now()).has('amigo')).toBe(true);
    expect(friendIdsOf([f('pendente')], 'eu', Date.now()).size).toBe(0);
    expect(friendIdsOf([f('pendente', '2000-01-01')], 'eu', Date.now()).size).toBe(0);
  });
  it('bloqueio vale dos dois lados', () => {
    expect(blockedIdsOf([{ blocker: 'amigo', blocked: 'eu', createdAt: '' }], 'eu').has('amigo')).toBe(true);
  });
  it('feed: amigo vê, estranho/bloqueado/pausado/denunciado não', () => {
    const friends = new Set(['amigo']); const none = new Set<string>();
    expect(postVisibleTo(post, 'eu', friends, none, false, none)).toBe(true);
    expect(postVisibleTo(post, 'eu', none, none, false, none)).toBe(false);
    expect(postVisibleTo(post, 'eu', friends, new Set(['amigo']), false, none)).toBe(false);
    expect(postVisibleTo(post, 'eu', friends, none, true, none)).toBe(false);
    expect(postVisibleTo(post, 'eu', friends, none, false, new Set(['p1']))).toBe(false);
    expect(postVisibleTo({ ...post, authorId: 'eu' }, 'eu', none, none, true, none)).toBe(true);
  });
  it('reações contam e marcam a minha', () => {
    const r = reactionSummary([
      { postId: 'p1', userId: 'eu', kind: 'frango', createdAt: '' },
      { postId: 'p1', userId: 'amigo', kind: 'frango', createdAt: '' },
      { postId: 'p2', userId: 'amigo', kind: 'respeito', createdAt: '' },
    ], 'p1', 'eu');
    expect(r).toEqual({ counts: { frango: 2 }, mine: 'frango' });
  });
});
