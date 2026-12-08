import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Routine, Workout } from '@/components/frangometro/complete-data';
import {
  hevyRoutines,
  hevyWorkouts,
  newRoutinesForHevy,
  newWorkoutsForProvider,
  safeSportsOrigin,
  sportProvider,
  stravaActivities,
  stravaCalories,
  hasStravaScope,
} from './sports-rules';

const setInput = z.object({
  kg: z.number().finite().nonnegative().max(100000),
  reps: z.number().finite().nonnegative().max(1000000),
  done: z.boolean(),
  type: z.enum(['', 'W', 'D', 'F']),
  rpe: z.number().finite().nonnegative().max(10),
  note: z.string().max(2048).optional(),
});
const exerciseInput = z.object({
  id: z.string().min(1).max(200),
  sets: z.array(setInput).max(100),
  rest: z.number().finite().nonnegative().max(86400),
  min: z.number().finite().nonnegative().max(1000000),
  max: z.number().finite().nonnegative().max(1000000),
  note: z.string().max(2048),
  superset: z.boolean().optional(),
});
const routineInput = z.object({
  id: z.string().min(1).max(200),
  name: z.string().min(1).max(255),
  exercises: z.array(exerciseInput).max(100),
  externalIds: z.object({ hevy: z.string().max(200).optional() }).optional(),
});
const workoutInput = z.object({
  id: z.string().min(1).max(200),
  name: z.string().min(1).max(255),
  routineId: z.string().max(200).optional(),
  planId: z.enum(['primary', 'secondary']).optional(),
  start: z.number().finite().nonnegative(),
  end: z.number().finite().nonnegative().optional(),
  exercises: z.array(exerciseInput).max(100),
  origin: z.enum(['App', 'Hevy', 'Painel']),
  note: z.string().max(4096),
  externalIds: z.object({ hevy: z.string().max(200).optional(), strava: z.string().max(200).optional() }).optional(),
});
const exerciseInfoInput = z.object({
  title: z.string().min(1).max(100),
  kind: z.enum(['carga', 'corpo', 'tempo', 'cardio']),
  equipment: z.string().max(100),
  muscle: z.string().max(100),
});
const exerciseLibraryInput = z.record(z.string().max(200), exerciseInfoInput);

export const sportsStatus = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.from('sports_connections').select('provider').eq('user_id', context.userId);
  if (error) throw new Error('Não consegui consultar suas conexões.');
  const strava = data?.some(row => row.provider === 'strava') ?? false;
  let stravaWrite = false; let stravaProblem: 'sem_permissao_envio' | 'credencial_ilegivel' | null = null; let stravaScope: string | null = null;
  if (strava) {
    try {
      const { getSportCredential } = await import('./sports.server');
      const credential = z.object({ scope: z.string().optional() }).parse(await getSportCredential(context.userId, 'strava'));
      stravaScope = credential.scope ?? null;
      stravaWrite = hasStravaScope(credential.scope, 'activity:write');
      if (!stravaWrite) stravaProblem = 'sem_permissao_envio';
    } catch { stravaWrite = false; stravaProblem = 'credencial_ilegivel'; }
  }
  return {
    strava,
    hevy: data?.some(row => row.provider === 'hevy') ?? false,
    stravaWrite, stravaProblem, stravaScope,
    stravaConfigured: !!process.env['STRAVA_CLIENT_ID'] && !!process.env['STRAVA_CLIENT_SECRET'],
  };
});

export const startStrava = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ origin: z.string().max(300) }).parse(input))
  .handler(async ({ context, data }) => {
    const id = process.env['STRAVA_CLIENT_ID'];
    if (!id || !process.env['STRAVA_CLIENT_SECRET']) throw new Error('Cadastro do Frangômetro no Strava pendente.');
    const origin = safeSportsOrigin(data.origin);
    const requestOrigin = getRequest().headers.get('origin');
    if (requestOrigin && new URL(requestOrigin).origin !== origin) throw new Error('Origem inválida.');
    const { hashState } = await import('./sports.server');
    const state = [...crypto.getRandomValues(new Uint8Array(32))].map(value => value.toString(16).padStart(2, '0')).join('');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('sports_oauth_states').insert({
      user_id: context.userId,
      state_hash: await hashState(state),
      origin,
      expires_at: new Date(Date.now() + 10 * 60000).toISOString(),
    });
    if (error) throw new Error('Não consegui iniciar a conexão.');
    const url = new URL('https://www.strava.com/oauth/authorize');
    url.search = new URLSearchParams({
      client_id: id,
      redirect_uri: `${origin}/api/public/sports/strava/return`,
      response_type: 'code',
      approval_prompt: 'force',
      scope: 'read,activity:read_all,activity:write',
      state,
    }).toString();
    return { url: url.toString() };
  });

export const connectHevy = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ key: z.string().trim().min(10).max(300) }).parse(input))
  .handler(async ({ context, data }) => {
    const response = await fetch('https://api.hevyapp.com/v1/workouts?page=1&pageSize=1', { headers: { 'api-key': data.key } });
    if (!response.ok) return { ok: false, message: response.status === 401 || response.status === 403 ? 'Confira sua chave e a assinatura Hevy Pro.' : 'O Hevy não respondeu. Tente novamente mais tarde.' };
    const { saveSportCredential } = await import('./sports.server');
    await saveSportCredential(context.userId, 'hevy', { key: data.key });
    return { ok: true, message: 'Hevy conectado.' };
  });

export const disconnectSport = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => sportProvider.parse(input))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { error } = await supabaseAdmin.from('sports_connections').delete().eq('user_id', context.userId).eq('provider', data);
    if (error) throw new Error('Não consegui desconectar.');
    return { ok: true };
  });

export const readStrava = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ page: z.number().int().min(1).max(100).default(1) }).parse(input))
  .handler(async ({ context, data }) => {
    const { stravaFetch, stravaCause, StravaAuthError } = await import('./sports.server');
    let response: Response;
    try { response = await stravaFetch(context.userId, `https://www.strava.com/api/v3/athlete/activities?page=${data.page}&per_page=30`); }
    catch (error) { if (error instanceof StravaAuthError) return { activities: [], error: error.message, hasMore: false }; throw error; }
    if (!response.ok) return { activities: [], error: response.status === 429 ? 'Limite do Strava atingido. Aguarde antes de tentar novamente.' : response.status === 401 ? 'O Strava recusou a autorização mesmo após renovar. Reconecte sua conta.' : `Não consegui ler o Strava (${await stravaCause(response)}).`, hasMore: false };
    const activities = stravaActivities(await response.json());
    return { activities, error: null, hasMore: activities.length === 30 };
  });

export const readHevy = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ page: z.number().int().min(1).max(100).default(1) }).parse(input))
  .handler(async ({ context, data }) => {
    const { getSportCredential } = await import('./sports.server');
    const saved = z.object({ key: z.string() }).safeParse(await getSportCredential(context.userId, 'hevy'));
    if (!saved.success) throw new Error('Conecte sua conta Hevy.');
    const response = await fetch(`https://api.hevyapp.com/v1/workouts?page=${data.page}&pageSize=10`, { headers: { 'api-key': saved.data.key } });
    if (!response.ok) return { workouts: [], error: response.status === 429 ? 'Limite do Hevy atingido. Aguarde.' : 'Não consegui ler o Hevy. Confira sua chave.', hasMore: false };
    const body = z.object({ workouts: z.array(z.unknown()), page_count: z.number().optional() }).parse(await response.json());
    return { workouts: hevyWorkouts(body.workouts), error: null, hasMore: body.page_count !== undefined ? data.page < body.page_count : body.workouts.length === 10 };
  });

export const readHevyRoutines = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ page: z.number().int().min(1).max(100).default(1) }).parse(input))
  .handler(async ({ context, data }) => {
    const { getSportCredential } = await import('./sports.server');
    const saved = z.object({ key: z.string() }).safeParse(await getSportCredential(context.userId, 'hevy'));
    if (!saved.success) throw new Error('Conecte sua conta Hevy.');
    const response = await fetch(`https://api.hevyapp.com/v1/routines?page=${data.page}&pageSize=10`, { headers: { 'api-key': saved.data.key } });
    if (!response.ok) return { routines: [], error: response.status === 429 ? 'Limite do Hevy atingido. Aguarde.' : 'Não consegui ler as rotinas do Hevy.', hasMore: false };
    const body = z.object({ routines: z.array(z.unknown()), page_count: z.number().optional() }).parse(await response.json());
    return { routines: hevyRoutines(body.routines), error: null, hasMore: body.page_count !== undefined ? data.page < body.page_count : body.routines.length === 10 };
  });

export const exportHevy = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    routines: z.array(routineInput).max(5),
    workouts: z.array(workoutInput).max(5),
    exerciseInfo: exerciseLibraryInput,
  }).parse(input))
  .handler(async ({ context, data }) => {
    const routines = newRoutinesForHevy(data.routines as Routine[]).slice(0, 5);
    const workouts = newWorkoutsForProvider(data.workouts as Workout[], 'hevy').slice(0, 5);
    const { exportHevyItems } = await import('./sports-export.server');
    return exportHevyItems(context.userId, { routines, workouts, exerciseInfo: data.exerciseInfo });
  });

export const exportStrava = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    items: z.array(z.object({
      workout: workoutInput,
      startDateLocal: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/),
    })).max(5),
    exerciseInfo: exerciseLibraryInput,
    weightKg: z.number().min(30).max(300).nullish(),
  }).parse(input))
  .handler(async ({ context, data }) => {
    const allowed = new Map(newWorkoutsForProvider(data.items.map(item => item.workout as Workout), 'strava').slice(0, 5).map(workout => [workout.id, workout]));
    const items = data.items.filter(item => allowed.has(item.workout.id)).slice(0, 5);
    const { exportStravaItems } = await import('./sports-export.server');
    return exportStravaItems(context.userId, items.map(item => ({ workout: item.workout as Workout, startDateLocal: item.startDateLocal })), data.exerciseInfo, data.weightKg);
  });

/** A lista do Strava não traz calorias (só o detalhe da atividade traz). Busca o detalhe só das atividades novas. */
export const readStravaDetails = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ ids: z.array(z.string().regex(/^strava:\d{1,15}$/)).max(8) }).parse(input))
  .handler(async ({ context, data }) => {
    const { stravaFetch, StravaAuthError } = await import('./sports.server');
    const out: Record<string, { kcal: number | null }> = {};
    for (const id of data.ids) {
      try {
        const response = await stravaFetch(context.userId, `https://www.strava.com/api/v3/activities/${id.slice(7)}?include_all_efforts=false`);
        if (response.status === 429) break;
        if (!response.ok) continue;
        out[id] = { kcal: stravaCalories(await response.json()) };
      } catch (error) { if (error instanceof StravaAuthError) break; }
    }
    return out;
  });
