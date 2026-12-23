import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { safeSportsOrigin } from './sports-rules';

/** Stores the current rest and requests one delayed callback, without polling. */
export const scheduleRestPush = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ seconds: z.number().int().min(5).max(1800), origin: z.string().max(300), variant: z.number().int().min(0).max(99).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const origin = safeSportsOrigin(data.origin);
    const request = getRequest();
    const requestOrigin = request.headers.get('origin') ?? new URL(request.url).origin;
    if (safeSportsOrigin(requestOrigin) !== origin) throw new Error('Origem inválida.');
    // Variante da frase nos milissegundos: o alarme lê de volta ao disparar.
    const dueAt = new Date(Date.now() + data.seconds * 1000 + (data.variant ?? 0)).toISOString();
    const db = context.supabase;
    const { error } = await db.from('rest_timers').upsert({ user_id: context.userId, due_at: dueAt, sent: false, updated_at: new Date().toISOString() });
    if (error) throw new Error('Não consegui agendar o aviso.');
    try {
      // Primeiro o alarme do Durable Object (sem segredo externo); QStash só
      // como reserva se o binding não existir (dev local, por exemplo).
      let queued = false;
      try {
        const { env } = await import('cloudflare:workers') as { env: Record<string, { idFromName: (n: string) => unknown; get: (id: unknown) => { fetch: (url: string, init: RequestInit) => Promise<Response> } } | undefined> };
        const binding = env['$DurableObject'];
        if (binding) {
          const stub = binding.get(binding.idFromName('server'));
          const res = await stub.fetch('https://rest-alarm.internal/api/public/rest-alarm-arm', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ due: new Date(dueAt).getTime() }) });
          queued = res.ok;
        }
      } catch { queued = false; }
      if (!queued) {
        const { publishDelayed } = await import('./qstash.server');
        queued = await publishDelayed(`${origin}/api/public/rest-end`, data.seconds, { user_id: context.userId, due_at: dueAt, variant: data.variant });
      }
      const { count } = await db.from('push_subscriptions').select('id', { count: 'exact', head: true }).eq('user_id', context.userId);
      return { ok: true, queued, devices: count ?? 0 };
    } catch {
      // Never leave a failed schedule marked pending, or erase a newer rest.
      await db.from('rest_timers').delete().eq('user_id', context.userId).eq('due_at', dueAt);
      throw new Error('Não consegui agendar o aviso de descanso.');
    }
  });

export const cancelRestPush = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { error } = await context.supabase.from('rest_timers').delete().eq('user_id', context.userId);
  if (error) throw new Error('Não consegui cancelar o aviso de descanso.');
  return { ok: true };
});
