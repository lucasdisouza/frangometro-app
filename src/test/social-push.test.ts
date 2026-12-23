import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { notifySocialPush, socialPushMessage } from '@/lib/social-push.server';

const actor = { userId: 'u1', username: 'amiga', displayName: 'Amiga' };

function adminWith(subs: unknown[]) {
  const deleted: string[] = [];
  return {
    deleted,
    from: () => ({
      select: () => ({ eq: async () => ({ data: subs }) }),
      delete: () => ({ eq: async (_col: string, id: string) => { deleted.push(id); return {}; } }),
    }),
  };
}

describe('push de amizade', () => {
  it('pedido e aceite têm texto, destino e validade próprios', () => {
    expect(socialPushMessage('pedido-amizade', actor)).toMatchObject({
      title: 'Pedido de amizade na Granja', path: '/frangada', ttlSeconds: 86400,
    });
    expect(socialPushMessage('pedido-amizade', actor).body).toContain('@amiga quer ser seu amigo');
    expect(socialPushMessage('amizade-aceita', actor).body).toContain('@amiga aceitou seu pedido');
  });

  it('envia para os aparelhos do destinatário e limpa inscrição morta', async () => {
    const admin = adminWith([
      { id: 'a', endpoint: 'https://push.example/a', p256dh: 'p', auth: 'x' },
      { id: 'b', endpoint: 'https://push.example/b', p256dh: 'p', auth: 'x' },
    ]);
    const push = vi.fn()
      .mockResolvedValueOnce(201)
      .mockResolvedValueOnce(410);
    await expect(notifySocialPush(admin, push, {
      targetUserId: 'u2', actor, kind: 'pedido-amizade',
    })).resolves.toEqual({ sent: 1, devices: 2 });
    expect(push).toHaveBeenCalledTimes(2);
    expect(admin.deleted).toEqual(['b']);
  });

  it('sem aparelho ativado não inventa envio', async () => {
    const push = vi.fn();
    await expect(notifySocialPush(adminWith([]), push, {
      targetUserId: 'u2', actor, kind: 'pedido-amizade',
    })).resolves.toEqual({ sent: 0, devices: 0 });
    expect(push).not.toHaveBeenCalled();
  });

  it('pedir/aceitar disparam push e o app mostra selo + faixa', () => {
    const server = readFileSync('src/lib/social.functions.ts', 'utf8');
    expect(server).toContain("notifyFriendPush(target, myProf, 'pedido-amizade')");
    expect(server).toContain("notifyFriendPush(target, myProf, 'amizade-aceita')");
    expect(server).toContain('getIncomingFriendRequestNotice');
    const app = readFileSync('src/components/frangometro/app.tsx', 'utf8');
    expect(app).toContain('<FriendRequestBanner page={page}/>');
    expect(app).toContain('<GranjaNavBadge/>');
    const sw = readFileSync('public/sw.js', 'utf8');
    expect(sw).toContain('frangometro-pedido-amizade-');
  });
});
