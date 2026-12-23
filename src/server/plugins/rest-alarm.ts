// Alarme do fim do descanso no Durable Object do Nitro (Cloudflare).
// Substitui o QStash: as chaves dele não estavam no servidor publicado e o
// aviso com app fechado nunca saía. O agendamento grava em rest_timers e
// arma o alarme (rota /api/public/rest-alarm-arm); aqui, ao disparar,
// entregamos todos os descansos vencidos e rearmamos para o próximo.
// A variante da frase viaja nos milissegundos de due_at (0–99 ms).
type DurableLike = { ctx: { storage: { setAlarm: (t: number) => Promise<void>; deleteAlarm: () => Promise<void> } } };

async function deliverDueAndRearm(durable: DurableLike) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { deliverRestPush } = await import('@/lib/rest-delivery.server');
  const { sendPush } = await import('@/lib/web-push.server');
  const now = new Date();
  const { data: due, error: dueError } = await supabaseAdmin.from('rest_timers')
    .select('user_id, due_at').eq('sent', false).lte('due_at', new Date(now.getTime() + 2000).toISOString())
    .order('due_at').limit(50);
  for (const timer of due ?? []) {
    const variant = new Date(timer.due_at).getMilliseconds();
    try {
      await deliverRestPush(supabaseAdmin, { user_id: timer.user_id, due_at: timer.due_at, variant: variant < 100 ? variant : undefined }, sendPush, new Date(now.getTime() + 2000));
    } catch { /* um descanso falho não bloqueia os outros */ }
  }
  const { data: next, error: nextError } = await supabaseAdmin.from('rest_timers')
    .select('due_at').eq('sent', false).gt('due_at', new Date().toISOString())
    .order('due_at').limit(1).maybeSingle();
  // Erro de consulta não apaga o alarme: tenta de novo em 1 min.
  if (dueError || nextError) { await durable.ctx.storage.setAlarm(Date.now() + 60000); return; }
  if (next) { await durable.ctx.storage.setAlarm(new Date(next.due_at).getTime()); return; }
  // Vencido que não entregou (timer devolvido): nova tentativa em 1 min,
  // só dentro de 5 min do vencimento — depois disso o aviso já perdeu a hora.
  const { data: pending } = await supabaseAdmin.from('rest_timers')
    .select('due_at').eq('sent', false).lte('due_at', new Date().toISOString())
    .gt('due_at', new Date(Date.now() - 5 * 60000).toISOString()).limit(1).maybeSingle();
  if (pending) await durable.ctx.storage.setAlarm(Date.now() + 60000);
  else await durable.ctx.storage.deleteAlarm();
}

export default (nitro: { hooks: { hook: (name: string, fn: (durable: DurableLike) => Promise<void>) => void } }) => {
  nitro.hooks.hook('cloudflare:durable:alarm', async (durable) => { await deliverDueAndRearm(durable); });
};
