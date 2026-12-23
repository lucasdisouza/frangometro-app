// Cron de lembretes do próprio Worker (versionado no repo).
// Antes quem chamava /api/public/jobs/send-due-reminders era um agendador
// externo não versionado (Lovable/Supabase): se ele não existisse, o lembrete
// com app fechado nunca disparava sozinho e a tela dizia "Ativas".
// Agora o trigger vive no wrangler gerado (vite.config.ts: triggers.crons
// "*/5 * * * *") e este hook entrega direto, sem segredo HTTP no caminho.
// A rota HTTP autenticada continua como reserva manual; reminder_log
// (chave única por dia/tipo) impede duplicar se as duas portas coincidirem.
export const REMINDERS_CRON = '*/5 * * * *';

export default (nitro: { hooks: { hook: (name: string, fn: (arg: { controller: { cron: string } }) => Promise<void>) => void } }) => {
  nitro.hooks.hook('cloudflare:scheduled', async ({ controller }) => {
    if (controller.cron !== REMINDERS_CRON) return;
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { sendPush } = await import('@/lib/web-push.server');
    const { sendDueReminders } = await import('@/lib/reminders-delivery.server');
    await sendDueReminders(supabaseAdmin, sendPush);
  });
};
