import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { sendDueReminders } from '@/lib/reminders-delivery.server';

// 12:05 em America/Bahia (UTC-3): refeições das 12:00 está na janela.
const now = new Date('2026-12-23T15:05:00Z');
const types = { refeicoes: { on: true, time: '12:00', days: [0, 1, 2, 3, 4, 5, 6] } };

function database(prefs: unknown[], subs: unknown[] = [{ id: 's1', endpoint: 'https://device.invalid/1', p256dh: 'p', auth: 'a' }]) {
  const log: { user_id: string; kind: string; local_date: string }[] = [];
  const deletedSubs: string[] = [];
  const builder = (table: string) => {
    const filters = new Map<string, unknown>();
    let op: 'select' | 'delete' = 'select';
    const b: Record<string, unknown> = {
      select: () => b,
      delete: () => { op = 'delete'; return b; },
      eq: (k: string, v: unknown) => { filters.set(k, v); return b; },
      insert: async (row: { user_id: string; kind: string; local_date: string }) => {
        if (log.some(l => l.user_id === row.user_id && l.kind === row.kind && l.local_date === row.local_date)) return { error: { message: 'duplicate' } };
        log.push(row); return { error: null };
      },
      then: (resolve: (v: { data: unknown; error: null }) => void) => {
        if (op === 'delete' && table === 'reminder_log') {
          const i = log.findIndex(l => l.user_id === filters.get('user_id') && l.kind === filters.get('kind') && l.local_date === filters.get('local_date'));
          if (i >= 0) log.splice(i, 1);
        }
        if (op === 'delete' && table === 'push_subscriptions') deletedSubs.push(String(filters.get('id')));
        const data = table === 'reminder_prefs' ? prefs
          : table === 'reminder_log' ? log.filter(l => l.user_id === filters.get('user_id') && l.local_date === filters.get('local_date')).map(l => ({ kind: l.kind }))
          : subs;
        resolve({ data, error: null });
      },
    };
    return b;
  };
  return { db: { from: builder } as unknown as SupabaseClient<Database>, log, deletedSubs };
}

describe('cron de lembretes: entrega compartilhada', () => {
  it('envia o vencido uma vez; segundo tick no mesmo dia não repete', async () => {
    const { db, log } = database([{ user_id: 'u1', enabled: true, timezone: 'America/Bahia', types, paused_on: null }]);
    const push = vi.fn(async () => 201);
    expect(await sendDueReminders(db, push, now)).toEqual({ ok: true, sent: 1 });
    expect(await sendDueReminders(db, push, now)).toEqual({ ok: true, sent: 0 });
    expect(push).toHaveBeenCalledTimes(1);
    expect(log).toHaveLength(1);
  });
  it('sem entrega devolve a reserva para o próximo tick tentar de novo', async () => {
    const { db, log } = database([{ user_id: 'u1', enabled: true, timezone: 'America/Bahia', types, paused_on: null }]);
    expect(await sendDueReminders(db, vi.fn(async () => 403), now)).toEqual({ ok: true, sent: 0 });
    expect(log).toHaveLength(0);
    expect(await sendDueReminders(db, vi.fn(async () => 201), now)).toEqual({ ok: true, sent: 1 });
  });
  it('fuso inválido de um usuário não derruba o lembrete do outro; inscrição morta é apagada', async () => {
    const { db, deletedSubs } = database([
      { user_id: 'quebrado', enabled: true, timezone: 'Fuso/Invalido', types, paused_on: null },
      { user_id: 'u1', enabled: true, timezone: 'America/Bahia', types, paused_on: null },
    ]);
    const push = vi.fn(async () => 410);
    expect(await sendDueReminders(db, push, now)).toEqual({ ok: true, sent: 0 });
    expect(deletedSubs).toEqual(['s1']);
  });
});
