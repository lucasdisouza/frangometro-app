import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { isPrivateUser } from './private-access';
import { RECADO_FOLDER, cleanRecado, recadoPath, type Recado } from './recados';

// Recados de quem testa o app. Ficam numa pasta do espaço privado que nenhuma conta enxerga;
// só o servidor grava e só as contas da lista privada leem. Nenhum dado de conta é tocado.
const BUCKET = 'frango-media';
const recent = new Map<string, number[]>();

export const sendRecado = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ texto: z.string().min(3).max(1500), contato: z.string().max(120).optional(), tela: z.string().max(40).optional() }).parse(d))
  .handler(async ({ data }) => {
    const request = getRequest();
    const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || 'local';
    const now = Date.now(); const last = (recent.get(ip) ?? []).filter(t => now - t < 10 * 60_000);
    if (last.length >= 5) throw new Error('Muitos recados seguidos. Tente de novo daqui a pouco.');
    recent.set(ip, [...last, now]);
    const recado = cleanRecado(data, new Date(now));
    if (!recado) throw new Error('Escreva o recado antes de enviar.');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const body = new Blob([JSON.stringify(recado)], { type: 'application/json' });
    const { error } = await supabaseAdmin.storage.from(BUCKET).upload(recadoPath(now, Math.random().toString(36).slice(2, 8)), body, { contentType: 'application/json', upsert: false });
    if (error) throw new Error('Não consegui enviar agora. Tente de novo mais tarde.');
    return { ok: true };
  });

export const listRecados = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const email = typeof context.claims['email'] === 'string' ? (context.claims['email'] as string) : '';
  if (!isPrivateUser({ id: context.userId, email }, process.env['PRIVATE_FEATURE_USERS'])) throw new Error('Sem acesso.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const listed = await supabaseAdmin.storage.from(BUCKET).list(RECADO_FOLDER, { limit: 50, sortBy: { column: 'name', order: 'desc' } });
  if (listed.error) throw new Error('Não consegui abrir os recados.');
  const recados: Recado[] = [];
  for (const file of listed.data ?? []) {
    const got = await supabaseAdmin.storage.from(BUCKET).download(`${RECADO_FOLDER}/${file.name}`);
    if (got.error || !got.data) continue;
    try { const r = cleanRecado(JSON.parse(await got.data.text()) as Record<string, unknown>); if (r) recados.push(r); } catch { /* arquivo inválido: ignora */ }
  }
  return { recados };
});
