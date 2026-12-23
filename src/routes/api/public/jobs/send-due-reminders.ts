import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

// Reserva manual/autenticada. O disparo normal é o cron trigger do Worker
// (src/server/plugins/reminders-cron.ts, "*/5 * * * *" no wrangler gerado);
// as duas portas usam a mesma entrega e reminder_log impede duplicar.
export const Route = createFileRoute('/api/public/jobs/send-due-reminders')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { sendPush } = await import('@/lib/web-push.server');
        const { sendDueReminders } = await import('@/lib/reminders-delivery.server');
        return Response.json(await sendDueReminders(supabaseAdmin, sendPush));
      },
    },
  },
});
