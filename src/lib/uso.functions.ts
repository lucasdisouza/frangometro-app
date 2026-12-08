import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { isPrivateUser } from './private-access';
import { contarUso } from './uso';

// Só leitura. Só as contas da lista privada veem, e só recebem números.
export const usoDoApp = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const email = typeof context.claims['email'] === 'string' ? (context.claims['email'] as string) : '';
  if (!isPrivateUser({ id: context.userId, email }, process.env['PRIVATE_FEATURE_USERS'])) throw new Error('Sem acesso.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  let contas = 0;
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error('Não consegui contar as contas.');
    contas += data.users.length;
    if (data.users.length < 1000) break;
  }
  const now = Date.now(); const since = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();
  const docs: { user_id: string; updated_at: string }[] = [];
  for (let from = 0; from < 200_000; from += 1000) {
    const { data, error } = await supabaseAdmin.from('frango_docs').select('user_id, updated_at').gte('updated_at', since).range(from, from + 999);
    if (error) throw new Error('Não consegui contar o uso.');
    docs.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return contarUso(contas, docs, now);
});
