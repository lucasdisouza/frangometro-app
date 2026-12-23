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

  it('cutucada do Rael lembra sem punir descanso', () => {
    const m = socialPushMessage('cutucada-rael', actor);
    expect(m).toMatchObject({ title: 'Cutucada do Rael', path: '/frangada' });
    expect(m.body).toContain('@amiga cutucou você');
    expect(m.body).toContain('descanso planejado, os dois contam');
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

describe('cutucada do Rael: trava de 1 por dia e desligável', () => {
  it('migration trava na chave primária e respeita nudges_enabled', () => {
    const sql = readFileSync('supabase/migrations/20261223001200_cutucada_rael.sql', 'utf8');
    expect(sql).toContain('primary key (sender_id, target_id, nudge_date)');
    expect(sql).toContain('nudges_enabled boolean not null default true');
    expect(sql).toContain('p.nudges_enabled');
    expect(sql).toContain('social_are_friends(sender_id, target_id)');
    expect(sql).toContain("nudge_date = (now() at time zone 'America/Bahia')::date");
  });

  it('servidor envia push, estado traz o dia e identidade apagada leva as cutucadas', () => {
    const server = readFileSync('src/lib/social.functions.ts', 'utf8');
    expect(server).toContain('export const sendSocialNudge');
    expect(server).toContain("notifyFriendPush(data.targetUserId, myProf, 'cutucada-rael')");
    expect(server).toContain('nudgesSentToday');
    expect(server).toContain('nudgesReceived');
    expect(server).toContain("wipe('social_nudges'");
    const ui = readFileSync('src/components/frangometro/social.tsx', 'utf8');
    expect(ui).toContain('Cutucar');
    expect(ui).toContain('Cutucado hoje');
    expect(ui).toContain('Receber cutucada do Rael de amigos');
  });
});
