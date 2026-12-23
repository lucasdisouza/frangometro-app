import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { dueReminders, localParts, TEXTS, type ReminderTypes } from './reminder-rules';

type Push = (subscription: { endpoint: string; p256dh: string; auth: string }, message: { title: string; body: string; path: string; tag?: string }) => Promise<number>;

/**
 * Entrega dos lembretes vencidos. Fonte única das duas portas:
 * o cron trigger do Worker (cloudflare:scheduled, versionado no repo) e a
 * rota HTTP autenticada /api/public/jobs/send-due-reminders (reserva manual).
 * A chave única de reminder_log impede repetir no mesmo dia se as duas
 * portas dispararem juntas.
 */
export async function sendDueReminders(db: SupabaseClient<Database>, push: Push, now = new Date()) {
  const { data: prefs } = await db.from('reminder_prefs').select('user_id, enabled, timezone, types, paused_on').eq('enabled', true);
  let sent = 0;
  for (const p of prefs ?? []) {
    try {
      const tz = p.timezone || 'America/Bahia';
      const today = localParts(now, tz).date;
      const { data: log } = await db.from('reminder_log').select('kind').eq('user_id', p.user_id).eq('local_date', today);
      const due = dueReminders({ now, timeZone: tz, enabled: p.enabled, types: (p.types ?? {}) as ReminderTypes, pausedOn: p.paused_on, sentToday: (log ?? []).map(l => l.kind) });
      if (!due.length) continue;
      const { data: subs } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', p.user_id);
      if (!subs?.length) continue;
      for (const kind of due) {
        // reserva antes de enviar: a chave única impede repetir no mesmo dia
        const { error } = await db.from('reminder_log').insert({ user_id: p.user_id, kind, local_date: today });
        if (error) continue;
        let delivered = false;
        for (const s of subs) {
          try {
            const st = await push(s, TEXTS[kind]);
            if (st === 404 || st === 410) await db.from('push_subscriptions').delete().eq('id', s.id);
            else if (st >= 200 && st < 300) { sent++; delivered = true; }
          } catch { /* próximo aparelho; nunca registrar segredo da inscrição */ }
        }
        // Nada entregue: devolve a reserva para o próximo tick tentar de novo
        // dentro da janela, em vez de queimar o lembrete do dia.
        if (!delivered) await db.from('reminder_log').delete().eq('user_id', p.user_id).eq('kind', kind).eq('local_date', today);
      }
    } catch { /* fuso/horário inválido de um usuário não derruba o lembrete dos outros */ }
  }
  return { ok: true, sent };
}
