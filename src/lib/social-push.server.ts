// Push social: pedido/aceite de amizade e cutucada do Rael avisam nos aparelhos que a pessoa já
// ativou em Perfil › Notificações. Service role só para ler as inscrições do
// destinatário (RLS não deixa quem pediu ler aparelho de outra pessoa).
// Falha de push nunca desfaz a amizade: quem chama trata como best effort.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;
type Push = (
  subscription: { endpoint: string; p256dh: string; auth: string },
  message: { title: string; body: string; path: string; tag?: string; ttlSeconds?: number },
) => Promise<number>;

export type SocialPushKind = 'pedido-amizade' | 'amizade-aceita' | 'cutucada-rael';
export type SocialPushActor = { userId: string; username: string; displayName: string };

export function socialPushMessage(kind: SocialPushKind, actor: SocialPushActor) {
  const who = actor.username ? `@${actor.username}` : actor.displayName;
  if (kind === 'cutucada-rael') return {
    title: 'Cutucada do Rael',
    body: `${who} cutucou você: bora aparecer hoje? Treino ou descanso planejado, os dois contam.`,
    path: '/frangada',
    tag: `frangometro-cutucada-${actor.userId}`,
    ttlSeconds: 12 * 60 * 60,
  };
  return kind === 'pedido-amizade'
    ? {
        title: 'Pedido de amizade na Granja',
        body: `${who} quer ser seu amigo no Frangômetro. Toca pra aceitar ou recusar.`,
        path: '/frangada',
        tag: `frangometro-pedido-amizade-${actor.userId}`,
        ttlSeconds: 24 * 60 * 60,
      }
    : {
        title: 'Amizade aceita na Granja',
        body: `${who} aceitou seu pedido. Agora vocês veem o feed um do outro.`,
        path: '/frangada',
        tag: `frangometro-amizade-aceita-${actor.userId}`,
        ttlSeconds: 24 * 60 * 60,
      };
}

export async function notifySocialPush(
  admin: Db,
  push: Push,
  input: { targetUserId: string; actor: SocialPushActor; kind: SocialPushKind },
) {
  const { data: subs } = await admin.from('push_subscriptions')
    .select('id, endpoint, p256dh, auth').eq('user_id', input.targetUserId);
  if (!subs?.length) return { sent: 0, devices: 0 };
  const message = socialPushMessage(input.kind, input.actor);
  let sent = 0;
  for (const sub of subs) {
    try {
      const status = await push(sub, message);
      if (status === 404 || status === 410) {
        await admin.from('push_subscriptions').delete().eq('id', sub.id);
      } else if (status >= 200 && status < 300) sent++;
    } catch { /* próximo aparelho; pedido continua valendo no app */ }
  }
  return { sent, devices: subs.length };
}
