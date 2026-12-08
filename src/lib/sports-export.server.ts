import { z } from 'zod';
import type { Routine, Workout } from '@/components/frangometro/complete-data';
import {
  hevyCustomExercise,
  hevyRoutinePayload,
  hevyWorkoutPayload,
  matchingHevyTemplateId,
  hasStravaScope,
  stravaActivityPayload,
  type SportExerciseInfo,
} from './sports-rules';
import { existingStravaId } from './strava-queue-rules';
import { getSportCredential, StravaAuthError, stravaCause, stravaFetch } from './sports.server';

class ProviderError extends Error {
  constructor(readonly status: number, message: string, readonly stop = false, readonly reconnect = false) { super(message); }
}

/** Erro do Strava com a causa real. Só 401 (já renovado e repetido) pede reconexão; 403/429/5xx mostram o motivo e mantêm a conexão. */
async function stravaError(response: Response): Promise<ProviderError> {
  const cause = await stravaCause(response);
  if (response.status === 401) return new ProviderError(401, `O Strava recusou a autorização mesmo após renovar (${cause}). Reconecte sua conta.`, true, true);
  if (response.status === 403) return new ProviderError(403, `O Strava negou o pedido (${cause}). Sua conexão continua salva.`, true);
  if (response.status === 429) return new ProviderError(429, 'Limite do Strava atingido. Aguarde antes de tentar novamente.', true);
  return new ProviderError(response.status, `O Strava não aceitou o envio (${cause}).`, response.status >= 500);
}

function providerError(provider: 'Hevy' | 'Strava', status: number): ProviderError {
  if (status === 401 || status === 403) return new ProviderError(status, `O ${provider} recusou a autorização. Reconecte sua conta.`);
  if (status === 429) return new ProviderError(status, `Limite do ${provider} atingido. Aguarde antes de sincronizar novamente.`);
  return new ProviderError(status, `O ${provider} não aceitou um dos itens. Nenhum registro local foi apagado.`);
}

async function responseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return {};
  try { return JSON.parse(text); } catch { return {}; }
}

async function hevyRequest(key: string, path: string, init: { method?: string; body?: unknown } = {}): Promise<unknown> {
  const response = await fetch(`https://api.hevyapp.com${path}`, {
    method: init.method ?? 'GET',
    headers: { 'api-key': key, ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  const body = await responseJson(response);
  if (!response.ok) throw providerError('Hevy', response.status);
  return body;
}

function createdId(body: unknown, wrappers: string[] = []): string | null {
  if (typeof body === 'string' && body) return body;
  if (typeof body === 'number' && Number.isFinite(body)) return String(body);
  if (!body || typeof body !== 'object') return null;
  const record = body as Record<string, unknown>;
  if (typeof record['id'] === 'string' && record['id']) return record['id'];
  if (typeof record['id'] === 'number' && Number.isFinite(record['id'])) return String(record['id']);
  for (const wrapper of wrappers) {
    const id = createdId(record[wrapper]);
    if (id) return id;
  }
  return null;
}

async function hevyTemplates(key: string): Promise<{ id: string; title: string }[]> {
  const templates: { id: string; title: string }[] = [];
  for (let page = 1; page <= 20; page += 1) {
    const body = z.object({
      exercise_templates: z.array(z.object({ id: z.string(), title: z.string() })),
      page_count: z.number().int().positive().optional(),
    }).parse(await hevyRequest(key, `/v1/exercise_templates?page=${page}&pageSize=100`));
    templates.push(...body.exercise_templates);
    if (body.page_count !== undefined ? page >= body.page_count : body.exercise_templates.length < 100) break;
  }
  return templates;
}

export type HevyExportResult = {
  routineIds: Record<string, string>;
  workoutIds: Record<string, string>;
  createdTemplates: number;
  errors: string[];
  error: string | null;
};

export async function exportHevyItems(
  userId: string,
  input: { routines: Routine[]; workouts: Workout[]; exerciseInfo: Record<string, SportExerciseInfo> },
): Promise<HevyExportResult> {
  const result: HevyExportResult = { routineIds: {}, workoutIds: {}, createdTemplates: 0, errors: [], error: null };
  if (!input.routines.length && !input.workouts.length) return result;
  const saved = z.object({ key: z.string() }).safeParse(await getSportCredential(userId, 'hevy'));
  if (!saved.success) return { ...result, error: 'Conecte sua conta Hevy.' };
  const templates = await hevyTemplates(saved.data.key);
  const resolved = new Map<string, string>();

  const resolveTemplate = async (exercise: Routine['exercises'][number]): Promise<string> => {
    const cached = resolved.get(exercise.id);
    if (cached) return cached;
    const existing = matchingHevyTemplateId(exercise, input.exerciseInfo[exercise.id], templates);
    if (existing) { resolved.set(exercise.id, existing); return existing; }
    const info = input.exerciseInfo[exercise.id];
    if (!info) throw new Error('Exercício sem informação para criar no Hevy.');
    const body = await hevyRequest(saved.data.key, '/v1/exercise_templates', {
      method: 'POST',
      body: { exercise: hevyCustomExercise(info) },
    });
    const id = createdId(body, ['exercise', 'exercise_template', 'data']);
    if (!id) throw new Error('O Hevy não devolveu o exercício criado.');
    templates.push({ id, title: info.title });
    resolved.set(exercise.id, id);
    result.createdTemplates += 1;
    return id;
  };

  const send = async (kind: 'routine' | 'workout', item: Routine | Workout) => {
    const info = input.exerciseInfo;
    const isRoutine = kind === 'routine';
    const payload = isRoutine
      ? hevyRoutinePayload(item as Routine, info, exercise => {
        // The async resolver is pre-populated for every exercise before this payload is built.
        return resolved.get(exercise.id) ?? matchingHevyTemplateId(exercise, info[exercise.id], templates);
      })
      : hevyWorkoutPayload(item as Workout, info, exercise => resolved.get(exercise.id) ?? matchingHevyTemplateId(exercise, info[exercise.id], templates));
    const body = await hevyRequest(saved.data.key, isRoutine ? '/v1/routines' : '/v1/workouts', { method: 'POST', body: payload });
    const id = createdId(body, [kind, 'data']);
    if (!id) throw new Error(`O Hevy não devolveu a ${isRoutine ? 'rotina' : 'atividade'} criada.`);
    if (isRoutine) result.routineIds[item.id] = id;
    else result.workoutIds[item.id] = id;
  };

  const items: { kind: 'routine' | 'workout'; item: Routine | Workout }[] = [
    ...input.routines.map(item => ({ kind: 'routine' as const, item })),
    ...input.workouts.map(item => ({ kind: 'workout' as const, item })),
  ];
  for (const { kind, item } of items) {
    try {
      for (const exercise of item.exercises) await resolveTemplate(exercise);
      await send(kind, item);
    } catch (error) {
      if (error instanceof ProviderError) {
        result.errors.push(`${item.name}: ${error.message}`);
        if ([401, 403, 429].includes(error.status)) { result.error = error.message; break; }
      } else {
        result.errors.push(`${item.name}: não foi possível preparar o envio.`);
      }
    }
  }
  return result;
}

export type StravaExportInput = { workout: Workout; startDateLocal: string };
export type StravaExportResult = { workoutIds: Record<string, string>; alreadyThere: string[]; errors: string[]; error: string | null; needsReconnect: boolean };

export async function exportStravaItems(
  userId: string,
  items: StravaExportInput[],
  exerciseInfo: Record<string, SportExerciseInfo>,
  weightKg?: number | null,
): Promise<StravaExportResult> {
  const result: StravaExportResult = { workoutIds: {}, alreadyThere: [], errors: [], error: null, needsReconnect: false };
  if (!items.length) return result;
  const credential = z.object({ scope: z.string().optional() }).safeParse(await getSportCredential(userId, 'strava'));
  if (!credential.success) return { ...result, error: 'Conecte sua conta Strava.' };
  if (!hasStravaScope(credential.data.scope, 'activity:write')) {
    return { ...result, error: 'Reconecte o Strava para autorizar o envio de treinos.', needsReconnect: true };
  }
  for (const { workout, startDateLocal } of items) {
    try {
      // Sem duplicar: se já existe musculação nesse horário (inclusive a que o Hevy mandou), só vincula.
      const around = await stravaFetch(userId, `https://www.strava.com/api/v3/athlete/activities?after=${Math.floor((workout.start - 3 * 3600000) / 1000)}&before=${Math.floor((workout.start + 3 * 3600000) / 1000)}&per_page=30`);
      if (around.ok) {
        const existing = existingStravaId(await responseJson(around), workout.start);
        if (existing) { result.workoutIds[workout.id] = existing; result.alreadyThere.push(workout.id); continue; }
      } else throw await stravaError(around);
      const payload = stravaActivityPayload(workout, startDateLocal, exerciseInfo, weightKg);
      const body = new URLSearchParams();
      for (const [key, value] of Object.entries(payload)) body.set(key, String(value));
      const response = await stravaFetch(userId, 'https://www.strava.com/api/v3/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      const responseBody = await responseJson(response);
      if (!response.ok) throw await stravaError(response);
      const id = createdId(responseBody, ['activity', 'data']);
      if (!id) throw new Error('O Strava não devolveu a atividade criada.');
      result.workoutIds[workout.id] = id;
    } catch (error) {
      if (error instanceof ProviderError) {
        result.errors.push(`${workout.name}: ${error.message}`);
        if (error.stop) { result.error = error.message; result.needsReconnect = error.reconnect; break; }
      } else if (error instanceof StravaAuthError) {
        result.errors.push(`${workout.name}: ${error.message}`);
        result.error = error.message; result.needsReconnect = error.kind === 'reconnect'; break;
      } else result.errors.push(`${workout.name}: não consegui falar com o Strava agora (sem rede ou fora do ar). Tento de novo sozinho.`);
    }
  }
  return result;
}
