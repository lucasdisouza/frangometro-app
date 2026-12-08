import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { validatedPushEndpoint } from './push-endpoint';

export const getVapidPublicKey = createServerFn({ method: 'GET' }).handler(async () => {
  const { vapidKeys } = await import('./web-push.server');
  return { publicKey: (await vapidKeys()).publicKey };
});

const subSchema = z.object({ endpoint: z.string().url().max(2000).refine(v => { try { validatedPushEndpoint(v); return true; } catch { return false; } }, 'Serviço de notificações inválido.'), p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100), device_label: z.string().max(80) });
export const saveSubscription = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => subSchema.parse(d)).handler(async ({ data, context }) => {
  const { error } = await context.supabase.from('push_subscriptions').upsert({ ...data, user_id: context.userId }, { onConflict: 'endpoint' });
  if (error) throw new Error('Não consegui salvar este aparelho.');
  return { ok: true };
});
export const listDevices = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data } = await context.supabase.from('push_subscriptions').select('id, device_label, created_at, endpoint').order('created_at');
  return (data ?? []).map(d => ({ id: d.id, label: d.device_label, created_at: d.created_at, endpoint: d.endpoint }));
});
export const deleteDevice = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d)).handler(async ({ data, context }) => {
  await context.supabase.from('push_subscriptions').delete().eq('id', data.id);
  return { ok: true };
});
const typeSchema = z.object({ on: z.boolean(), time: z.string().regex(/^\d{2}:\d{2}$/), days: z.array(z.number().int().min(0).max(6)).max(7) });
const prefsSchema = z.object({ enabled: z.boolean(), timezone: z.string().max(60), types: z.record(z.enum(['agua', 'refeicoes', 'treino', 'peso', 'relatorio']), typeSchema), paused_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable() });
export const getPrefs = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data } = await context.supabase.from('reminder_prefs').select('enabled, timezone, types, paused_on').maybeSingle();
  return data;
});
export const savePrefs = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator((d: unknown) => prefsSchema.parse(d)).handler(async ({ data, context }) => {
  const { error } = await context.supabase.from('reminder_prefs').upsert({ ...data, user_id: context.userId, updated_at: new Date().toISOString() });
  if (error) throw new Error('Não consegui salvar os lembretes.');
  return { ok: true };
});
/** Teste: só para os aparelhos da própria pessoa logada. */
export const sendTest = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: subs } = await context.supabase.from('push_subscriptions').select('id, endpoint, p256dh, auth');
  if (!subs?.length) return { sent: 0, failed: 0, message: 'Nenhum aparelho ativado nesta conta.' };
  const { sendPush } = await import('./web-push.server');
  let sent = 0, failed = 0;
  for (const s of subs) {
    try { const st = await sendPush(s, { title: 'Frangômetro', body: 'Teste do Rael: se chegou, os lembretes funcionam.', path: '/perfil' }); if (st >= 200 && st < 300) sent++; else { failed++; if (st === 404 || st === 410) await context.supabase.from('push_subscriptions').delete().eq('id', s.id); } } catch { failed++; }
  }
  return { sent, failed, message: sent ? `Enviado para ${sent} aparelho(s).` : 'O serviço de notificação recusou o envio.' };
});
