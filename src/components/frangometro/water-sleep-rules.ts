// Regras puras de água e sono de Hoje: somar/tirar água sem ficar negativo e sono livre (menos de 6h também).
import type { JournalRecord } from './journal-data';
import { dateKey } from './training-plan';

export const WATER_STEP = 250;
export const SLEEP_STEP = 15;
export const SLEEP_MAX = 16 * 60;
export const SLEEP_DEFAULT = 7 * 60;

export function waterTotal(records: JournalRecord[], date: string) {
  return records.filter(r => r.kind === 'water' && dateKey(r.at) === date).reduce((n, r) => n + r.value, 0);
}

/** Tira água do dia a partir do registro mais recente. Nunca deixa o total abaixo de zero. */
export function removeWater(records: JournalRecord[], date: string, amount = WATER_STEP): JournalRecord[] {
  let left = amount; const drop = new Set<string>(); const shrink = new Map<string, number>();
  for (let i = records.length - 1; i >= 0 && left > 0; i--) {
    const r = records[i]!;
    if (r.kind !== 'water' || dateKey(r.at) !== date || r.value <= 0) continue;
    if (r.value <= left) { drop.add(r.id); left -= r.value; } else { shrink.set(r.id, r.value - left); left = 0; }
  }
  if (!drop.size && !shrink.size) return records;
  return records.filter(r => !drop.has(r.id)).map(r => shrink.has(r.id) ? { ...r, value: shrink.get(r.id)! } : r);
}

/** Sono guardado em minutos; registros antigos em horas viram minutos. */
export function sleepMinutes(r: Pick<JournalRecord, 'value' | 'unit'>) { return r.unit === 'h' ? Math.round(r.value * 60) : r.value; }
export function clampSleep(minutes: number) { return Math.min(SLEEP_MAX, Math.max(0, Math.round(minutes / SLEEP_STEP) * SLEEP_STEP)); }
export function formatSleep(minutes: number) { return `${Math.floor(minutes / 60)}h ${minutes % 60}min`; }
export function sleepFor(records: JournalRecord[], date: string) {
  const r = records.filter(x => x.kind === 'sleep' && dateKey(x.at) === date).at(-1);
  return r ? sleepMinutes(r) : null;
}
/** Um sono por dia: salvar troca o do mesmo dia em vez de somar outro. */
export function setSleep(records: JournalRecord[], date: string, minutes: number, at: string, id: string): JournalRecord[] {
  const kept = records.filter(r => !(r.kind === 'sleep' && dateKey(r.at) === date));
  return [...kept, { id, at, kind: 'sleep', name: 'Sono', value: clampSleep(minutes), unit: 'min', source: 'registro manual' }];
}
