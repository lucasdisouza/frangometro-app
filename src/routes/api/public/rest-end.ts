import { createFileRoute } from '@tanstack/react-router';

// Chamada uma única vez pelo QStash no fim do descanso. Só vale se a assinatura confere e o descanso não foi cancelado ou refeito.
export const Route = createFileRoute('/api/public/rest-end')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.text();
        const { verifyQstashDetailed } = await import('@/lib/qstash.server');
        const check = await verifyQstashDetailed(request, body);
        if (!check.ok) return new Response(`Unauthorized: ${check.reason}`, { status: 401 });
        const { restCallbackSchema, deliverRestPush } = await import('@/lib/rest-delivery.server');
        let input: unknown;
        try { input = JSON.parse(body); } catch { return new Response('Bad request', { status: 400 }); }
        const parsed = restCallbackSchema.safeParse(input);
        if (!parsed.success) return new Response('Bad request', { status: 400 });
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { sendPush } = await import('@/lib/web-push.server');
        try { return Response.json(await deliverRestPush(supabaseAdmin, parsed.data, sendPush)); }
        catch { return Response.json({ ok: false }, { status: 503 }); }
      },
    },
  },
});
