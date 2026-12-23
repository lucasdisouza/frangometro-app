import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';
import { dueReminders, localParts, TEXTS, type ReminderTypes } from '@/lib/reminder-rules';

export const Route = createFileRoute('/api/public/jobs/send-due-reminders')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
        const { sendPush } = await import('@/lib/web-push.server');
        const now = new Date();
        const { data: prefs } = await supabaseAdmin.from('reminder_prefs').select('user_id, enabled, timezone, types, paused_on').eq('enabled', true);
        let sent = 0;
        for (const p of prefs ?? []) {
         try {
          const tz = p.timezone || 'America/Bahia'; const today = localParts(now, tz).date;
          const { data: log } = await supabaseAdmin.from('reminder_log').select('kind').eq('user_id', p.user_id).eq('local_date', today);
          const due = dueReminders({ now, timeZone: tz, enabled: p.enabled, types: (p.types ?? {}) as ReminderTypes, pausedOn: p.paused_on, sentToday: (log ?? []).map(l => l.kind) });
          if (!due.length) continue;
          const { data: subs } = await supabaseAdmin.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', p.user_id);
          if (!subs?.length) continue;
          for (const kind of due) {
            // reserva antes de enviar: a chave única impede repetir no mesmo dia
            const { error } = await supabaseAdmin.from('reminder_log').insert({ user_id: p.user_id, kind, local_date: today });
            if (error) continue;
            let delivered = false;
            for (const s of subs) {
              try { const st = await sendPush(s, TEXTS[kind]); if (st === 404 || st === 410) await supabaseAdmin.from('push_subscriptions').delete().eq('id', s.id); else if (st >= 200 && st < 300) { sent++; delivered = true; } } catch { /* next device; never log subscription secrets */ }
            }
            if (!delivered) await supabaseAdmin.from('reminder_log').delete().eq('user_id', p.user_id).eq('kind', kind).eq('local_date', today);
          }
         } catch { /* fuso/horário inválido de um usuário não derruba o lembrete dos outros */ }
        }
        return Response.json({ ok: true, sent });
      },
    },
  },
});
