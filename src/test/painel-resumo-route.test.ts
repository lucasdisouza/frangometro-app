import { describe, expect, it, vi } from 'vitest';
import { newPainelToken, sha256Hex } from '@/lib/painel-resumo';

// Banco simulado: dois donos; só o dono do hash vê os próprios registros.
const rows: { user_id: string; key: string; value: any }[] = [];
function table() {
  const f: Record<string, unknown> = {}; let keys: string[] | null = null;
  const q: any = {
    select: () => q,
    eq: (c: string, v: unknown) => { f[c] = v; return q; },
    in: (_c: string, v: string[]) => { keys = v; return q; },
    limit: () => q,
    maybeSingle: async () => ({ data: rows.find(r => r.key === f['key'] && r.value?.hash === f['value->>hash']) ?? null, error: null }),
    then: (res: (x: unknown) => unknown) => res({ data: rows.filter(r => r.user_id === f['user_id'] && keys?.includes(r.key)), error: null }),
  };
  return q;
}
const users: Record<string, { id: string; email: string }> = { A: { id: 'A', email: 'dono@exemplo.com' }, B: { id: 'B', email: 'outro@exemplo.com' } };
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: () => table(), auth: { admin: { getUserById: async (id: string) => ({ data: { user: users[id] ?? null }, error: null }) } } } }));
process.env['PRIVATE_FEATURE_USERS'] = 'dono@exemplo.com';

describe('GET /api/public/painel-resumo', async () => {
  const { Route } = await import('@/routes/api/public/painel-resumo');
  const GET = (Route as any).options.server.handlers.GET as (a: { request: Request }) => Promise<Response>;
  const tokenA = newPainelToken(), tokenB = newPainelToken();
  const today = new Date().toISOString();
  rows.push(
    { user_id: 'A', key: 'painel-link', value: { hash: await sha256Hex(tokenA), at: today } },
    { user_id: 'A', key: 'records', value: [{ at: today, kind: 'water', value: 700 }] },
    { user_id: 'B', key: 'records', value: [{ at: today, kind: 'water', value: 9999 }] },
  );
  const call = (t?: string) => GET({ request: new Request('https://x/api/public/painel-resumo?dias=1', { headers: t ? { authorization: 'Bearer ' + t } : {} }) });
  it('token certo lê só os dados do dono', async () => {
    const r = await call(tokenA); expect(r.status).toBe(200);
    const j = await r.json(); expect(j.dias.at(-1).aguaMl).toBe(700);
  });
  it('hash guardado, nunca o token', () => { expect(JSON.stringify(rows)).not.toContain(tokenA); });
  it('token errado, de outro usuário ou ausente é recusado', async () => {
    expect((await call(tokenB)).status).toBe(401);
    expect((await call('fp_abc')).status).toBe(401);
    expect((await call()).status).toBe(401);
  });
  it('usuário fora da lista recebe 403 mesmo com token válido; lista vazia recusa todos', async () => {
    const tokenB2 = newPainelToken();
    rows.push({ user_id: 'B', key: 'painel-link', value: { hash: await sha256Hex(tokenB2), at: today } });
    expect((await call(tokenB2)).status).toBe(403);
    process.env['PRIVATE_FEATURE_USERS'] = '';
    expect((await call(tokenA)).status).toBe(403);
    process.env['PRIVATE_FEATURE_USERS'] = 'dono@exemplo.com';
  });
});
