import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { restMessageAt } from './rest-messages';

export const restCallbackSchema = z.object({
  user_id: z.string().uuid(),
  due_at: z.string().datetime({ offset: true }),
  variant: z.number().int().min(0).max(99).optional(),
}).strict();

type Push = (subscription: { endpoint: string; p256dh: string; auth: string }, message: { title: string; body: string; path: string; tag?: string }) => Promise<number>;

/** Atomically consumes only the current due timer: duplicates/cancelled/replaced callbacks do nothing. */
export async function deliverRestPush(db: SupabaseClient<Database>, message: z.infer<typeof restCallbackSchema>, push: Push, now = new Date()) {
  const { data: claimed, error } = await db.from('rest_timers').update({ sent: true })
    .eq('user_id', message.user_id).eq('sent', false).eq('due_at', message.due_at)
    .lte('due_at', now.toISOString()).select('user_id');
  if (error) throw new Error('Falha ao processar descanso.');
  if (!claimed?.length) return { ok: true, sent: 0 };
  const { data: subscriptions, error: subscriptionError } = await db.from('push_subscriptions')
    .select('id, endpoint, p256dh, auth').eq('user_id', message.user_id);
  if (subscriptionError) { await release(db, message); throw new Error('Falha ao consultar aparelhos.'); }
  let sent = 0;
  await Promise.all((subscriptions ?? []).map(async (subscription) => {
    try {
      const status = await push(subscription, { ...restMessageAt(message.variant), path: '/treino', tag: 'frangometro-descanso' });
      if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('id', subscription.id);
      else if (status >= 200 && status < 300) sent++;
    } catch { /* Keep one device failure from blocking the others; never log subscription secrets. */ }
  }));
  // Nada entregue (ex.: chave de push ausente/trocada, rede): devolve o timer
  // para a próxima tentativa em vez de queimar o aviso em silêncio.
  if (!sent) await release(db, message);
  return { ok: true, sent };
}

async function release(db: SupabaseClient<Database>, message: z.infer<typeof restCallbackSchema>) {
  await db.from('rest_timers').update({ sent: false })
    .eq('user_id', message.user_id).eq('sent', true).eq('due_at', message.due_at);
}