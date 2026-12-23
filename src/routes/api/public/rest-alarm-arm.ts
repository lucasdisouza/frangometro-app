import { createFileRoute } from '@tanstack/react-router';

// Rota interna: só funciona quando chamada de dentro do Durable Object
// (stub.fetch), porque só lá o contexto da requisição tem storage.setAlarm.
// Chamada pública comum não tem storage e recebe 404 — ninguém arma alarme
// de fora. Quem chama é scheduleRestPush, depois de gravar o descanso.
export const Route = createFileRoute('/api/public/rest-alarm-arm')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const ctx = (request as unknown as { runtime?: { cloudflare?: { context?: { storage?: { setAlarm?: unknown; getAlarm?: unknown } } } } })
          .runtime?.cloudflare?.context;
        const storage = ctx?.storage;
        if (!storage || typeof storage.setAlarm !== 'function') return new Response('Not found', { status: 404 });
        let due = 0;
        try { due = Number((await request.json() as { due?: unknown }).due); } catch { /* corpo inválido */ }
        if (!Number.isFinite(due) || due <= Date.now() || due > Date.now() + 31 * 60_000) {
          return new Response('Bad request', { status: 400 });
        }
        const setAlarm = storage.setAlarm as (t: number) => Promise<void>;
        const getAlarm = typeof storage.getAlarm === 'function' ? storage.getAlarm as () => Promise<number | null> : null;
        const current = getAlarm ? await getAlarm.call(storage) : null;
        // Alarme único: fica o descanso mais cedo; ao disparar, o plugin rearma pro próximo.
        if (!current || due < current) await setAlarm.call(storage, due);
        return Response.json({ ok: true, alarm: Math.min(current ?? due, due) });
      },
    },
  },
});
