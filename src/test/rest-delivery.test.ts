import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { deliverRestPush, restCallbackSchema } from '@/lib/rest-delivery.server';

const user = '123e4567-e89b-42d3-a456-426614174000';
const due = '2026-11-20T10:00:00.000Z';
function database(timer: { due: string; sent: boolean } | null) {
  const filters = new Map<string, unknown>();
  let limit = '';
  let pending: { sent: boolean } | null = null;
  const builder = {
    update: (values: { sent: boolean }) => { pending = values; return builder; },
    then: (resolve: (v: { data: null; error: null }) => void) => { if (pending && timer) timer.sent = pending.sent; pending = null; resolve({ data: null, error: null }); },
    eq: (key: string, value: unknown) => { filters.set(key, value); return builder; },
    lte: (_: string, value: string) => { limit = value; return builder; },
    select: async () => {
      const matches = timer && !timer.sent && timer.due === filters.get('due_at') && timer.due <= limit && filters.get('user_id') === user;
      if (matches) timer.sent = true;
      return { data: matches ? [{ user_id: user }] : [], error: null };
    },
  };
  const db = { from: (table: string) => table === 'rest_timers' ? builder : {
    select: () => ({ eq: async () => ({ data: [
      { id: 'one', endpoint: 'https://device.invalid/one', p256dh: 'test', auth: 'test' },
      { id: 'two', endpoint: 'https://device.invalid/two', p256dh: 'test', auth: 'test' },
    ], error: null }) }),
  } };
  return db as unknown as SupabaseClient<Database>;
}

describe('single rest callback', () => {
  it('sends once to each device and consumes a duplicate callback', async () => {
    const db = database({ due, sent: false }); const push = vi.fn(async () => 201);
    expect(await deliverRestPush(db, { user_id: user, due_at: due }, push, new Date(due))).toEqual({ ok: true, sent: 2 });
    expect(await deliverRestPush(db, { user_id: user, due_at: due }, push, new Date(due))).toEqual({ ok: true, sent: 0 });
    expect(push).toHaveBeenCalledTimes(2);
  });
  it('releases the timer when no device receives, so a retry can deliver', async () => {
    const timer = { due, sent: false }; const db = database(timer);
    expect(await deliverRestPush(db, { user_id: user, due_at: due }, vi.fn(async () => 403), new Date(due))).toEqual({ ok: true, sent: 0 });
    expect(timer.sent).toBe(false);
    expect(await deliverRestPush(db, { user_id: user, due_at: due }, vi.fn(async () => 201), new Date(due))).toEqual({ ok: true, sent: 2 });
  });
  it('does not send a cancelled rest', async () => {
    const push = vi.fn(async () => 201);
    await deliverRestPush(database(null), { user_id: user, due_at: due }, push, new Date(due));
    expect(push).not.toHaveBeenCalled();
  });
  it('does not send an old replaced rest', async () => {
    const push = vi.fn(async () => 201);
    await deliverRestPush(database({ due: '2026-11-20T10:05:00.000Z', sent: false }), { user_id: user, due_at: due }, push, new Date(due));
    expect(push).not.toHaveBeenCalled();
  });
  it('does not send before the end of rest', async () => {
    const push = vi.fn(async () => 201);
    await deliverRestPush(database({ due, sent: false }), { user_id: user, due_at: due }, push, new Date('2026-11-20T09:59:59Z'));
    expect(push).not.toHaveBeenCalled();
  });
  it('rejects invalid account or timestamp input', () => {
    expect(restCallbackSchema.safeParse({ user_id: 'invalid', due_at: due }).success).toBe(false);
    expect(restCallbackSchema.safeParse({ user_id: user, due_at: 'invalid' }).success).toBe(false);
  });
});