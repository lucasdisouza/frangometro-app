import { z } from 'zod';
import type { Workout } from '@/components/frangometro/complete-data';
import { newWorkoutsForProvider } from './sports-rules';

// Fila de envio ao Strava (regras puras): decide o que enviar em segundo plano e confere duplicados.

export type StravaSyncStatus = 'sending' | 'error' | 'exists';
export type StravaSyncEntry = { status: StravaSyncStatus; at: number; tries: number; message?: string };
export type StravaSyncMap = Record<string, StravaSyncEntry>;

/** Só treinos recentes entram na fila automática: o histórico antigo nunca é despejado no Strava. */
export const QUEUE_WINDOW_MS = 3 * 86400000;
export const MAX_AUTO_TRIES = 5;
const BACKOFF_MS = [0, 60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000];

export function retryDelay(tries: number): number {
  return BACKOFF_MS[Math.min(Math.max(tries, 0), BACKOFF_MS.length - 1)] ?? 0;
}

/** Treinos concluídos no app, ainda fora do Strava, prontos para tentar agora. */
export function stravaQueue(history: Workout[], sync: StravaSyncMap, now: number): Workout[] {
  return newWorkoutsForProvider(history, 'strava')
    .filter(w => now - (w.end ?? w.start) <= QUEUE_WINDOW_MS)
    .filter(w => {
      const entry = sync[w.id];
      if (!entry) return true;
      if (entry.status === 'exists') return false;
      if (entry.status === 'sending') return now - entry.at > 5 * 60_000; // travou: tenta de novo
      return entry.tries < MAX_AUTO_TRIES && now - entry.at >= retryDelay(entry.tries);
    });
}

const WEIGHT_TYPES = new Set(['WeightTraining', 'Workout', 'Crossfit']);
const stravaListRow = z.object({
  id: z.number().int().positive(),
  start_date: z.string().datetime(),
  type: z.string().optional(),
  sport_type: z.string().optional(),
});
export const DUPLICATE_WINDOW_MS = 20 * 60_000;

/** Id de uma musculação já no Strava no mesmo horário (±20 min), inclusive a que o Hevy mandou. */
export function existingStravaId(rows: unknown, start: number): string | null {
  const parsed = z.array(stravaListRow).safeParse(rows);
  if (!parsed.success) return null;
  const hit = parsed.data.find(row => {
    const kind = row.sport_type ?? row.type ?? '';
    return WEIGHT_TYPES.has(kind) && Math.abs(Date.parse(row.start_date) - start) <= DUPLICATE_WINDOW_MS;
  });
  return hit ? String(hit.id) : null;
}

export type StravaBadge = { tone: 'ok' | 'wait' | 'bad' | 'none'; text: string };

/** Texto do selo de sincronização de um treino. */
export function stravaBadge(workout: Workout, sync: StravaSyncMap, connected: boolean, needsReconnect = false): StravaBadge {
  if (workout.origin !== 'App') return { tone: 'none', text: '' };
  const entry = sync[workout.id];
  if (workout.externalIds?.strava) return { tone: 'ok', text: entry?.status === 'exists' ? 'Strava: já estava lá' : 'Strava: enviado' };
  if (!connected) return { tone: 'none', text: '' };
  if (needsReconnect) return { tone: 'bad', text: 'Strava: sem permissão para enviar · reconecte' };
  if (entry?.status === 'sending') return { tone: 'wait', text: 'Strava: enviando…' };
  if (entry?.status === 'error') return { tone: 'bad', text: `Strava: falhou${entry.message ? ` · ${entry.message}` : ''}` };
  return { tone: 'wait', text: 'Strava: na fila' };
}
