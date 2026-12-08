import { beforeEach, describe, expect, it, vi } from 'vitest';

// Conexão do Strava: renova sozinha, repete 401 uma vez e só pede reconexão quando é a causa real.
const rows = new Map<string, { credential_ciphertext: string }>();
vi.mock('@/integrations/supabase/client.server', () => ({
  supabaseAdmin: { from: () => ({
    select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: rows.get('row') ?? null, error: null }) }) }) }),
    upsert: async (r: { credential_ciphertext: string }) => { rows.set('row', r); return { error: null }; },
  }) },
}));
process.env['SPORTS_CONNECTION_SECRET'] = 'test-secret'; process.env['STRAVA_CLIENT_ID'] = '1'; process.env['STRAVA_CLIENT_SECRET'] = 's';

import { saveSportCredential, openCredential } from '@/lib/sports.server';
import { exportStravaItems } from '@/lib/sports-export.server';

const now = Date.now();
const workout = { id: 'w1', name: 'PULL A', origin: 'App', start: now - 3600000, end: now - 60000, exercises: [{ id: 'x', sets: [{ kg: 50, reps: 10, done: true, type: '', rpe: 8 }], rest: 90, min: 8, max: 12, note: '' }], note: '' } as never;
const item = [{ workout, startDateLocal: '2026-11-25T19:00:00' }];
const SCOPE = 'read,activity:read_all,activity:write';
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const save = (over: Record<string, unknown> = {}) => saveSportCredential('u', 'strava', { access_token: 'old', refresh_token: 'r0', expires_at: Math.floor(now / 1000) + 3600, scope: SCOPE, ...over });
const fetchMock = vi.fn();
beforeEach(async () => { rows.clear(); fetchMock.mockReset(); vi.stubGlobal('fetch', fetchMock); await save(); });
const info = {};

describe('Strava: conexão persistente', () => {
  it('401 → renova o token → repete → envia, sem pedir reconexão e guardando o novo refresh token', async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.includes('/oauth/token')) return json(200, { access_token: 'new', refresh_token: 'r1', expires_at: Math.floor(now / 1000) + 21600 });
      const auth = (init?.headers as Record<string, string>)?.['Authorization'];
      if (auth === 'Bearer old') return json(401, { message: 'Authorization Error' });
      if (url.includes('athlete/activities')) return json(200, []);
      return json(201, { id: 4242 });
    });
    const r = await exportStravaItems('u', item, info);
    expect(r.workoutIds['w1']).toBe('4242'); expect(r.needsReconnect).toBe(false); expect(r.error).toBeNull();
    const saved = await openCredential(rows.get('row')!.credential_ciphertext) as { refresh_token: string; scope: string };
    expect(saved.refresh_token).toBe('r1'); expect(saved.scope).toBe(SCOPE);
  });
  it('401 mesmo depois de renovar → pede reconexão (causa real)', async () => {
    fetchMock.mockImplementation(async (url: string) => url.includes('/oauth/token') ? json(200, { access_token: 'new', refresh_token: 'r1', expires_at: Math.floor(now / 1000) + 21600 }) : json(401, { message: 'Authorization Error', errors: [{ resource: 'Athlete', field: 'access_token', code: 'invalid' }] }));
    const r = await exportStravaItems('u', item, info);
    expect(r.needsReconnect).toBe(true); expect(r.error).toContain('Athlete/access_token/invalid');
  });
  it('403, 429 e 5xx não derrubam a conexão e mostram o motivo', async () => {
    for (const [status, text] of [[403, '403'], [429, 'Limite'], [503, '503']] as const) {
      fetchMock.mockReset(); fetchMock.mockImplementation(async () => json(status, { message: 'x' }));
      const r = await exportStravaItems('u', item, info);
      expect(r.needsReconnect).toBe(false); expect(r.error ?? r.errors.join(' ')).toContain(text);
    }
  });
  it('token vencido: renova pelo relógio; Strava fora do ar na renovação não pede reconexão', async () => {
    await save({ expires_at: Math.floor(now / 1000) - 10 });
    fetchMock.mockImplementation(async () => json(503, {}));
    const r = await exportStravaItems('u', item, info);
    expect(r.needsReconnect).toBe(false); expect(r.error).toContain('fora do ar');
  });
  it('refresh recusado, mas outra chamada já renovou: usa o token salvo em vez de pedir reconexão', async () => {
    await save({ expires_at: Math.floor(now / 1000) - 10 });
    let calls = 0;
    fetchMock.mockImplementation(async (url: string) => {
      if (url.includes('/oauth/token')) { calls++; await save({ access_token: 'fresh', refresh_token: 'r9' }); return json(400, { message: 'Bad Request' }); }
      return url.includes('athlete/activities') ? json(200, []) : json(201, { id: 7 });
    });
    const r = await exportStravaItems('u', item, info);
    expect(calls).toBe(1); expect(r.workoutIds['w1']).toBe('7'); expect(r.needsReconnect).toBe(false);
  });
  it('refresh realmente inválido (400) → pede reconexão', async () => {
    await save({ expires_at: Math.floor(now / 1000) - 10 });
    fetchMock.mockImplementation(async () => json(400, { message: 'Bad Request', errors: [{ resource: 'RefreshToken', code: 'invalid' }] }));
    const r = await exportStravaItems('u', item, info);
    expect(r.needsReconnect).toBe(true);
  });
  it('sem activity:write no que foi salvo → pede reconexão sem chamar o Strava', async () => {
    await save({ scope: 'read,activity:read_all' });
    const r = await exportStravaItems('u', item, info);
    expect(r.needsReconnect).toBe(true); expect(fetchMock).not.toHaveBeenCalled();
  });
  it('escopo salvo com espaços (activity:read_all activity:write read) conta como tendo permissão de envio', async () => {
    await save({ scope: 'activity:read_all activity:write read' });
    fetchMock.mockImplementation(async (url: string) => url.includes('athlete/activities') ? json(200, []) : json(201, { id: 5 }));
    const r = await exportStravaItems('u', item, info);
    expect(r.workoutIds['w1']).toBe('5'); expect(r.needsReconnect).toBe(false);
  });
});
