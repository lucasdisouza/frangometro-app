// Regras puras para editar, apagar e ocultar atividades do diário.
import type { JournalRecord } from './journal-data';

type Detail = { hidden?: boolean; provider?: string; km?: number | null; distance?: number | null; kcal?: number | null; effort?: number };
export function parseDetails(details?: string): Detail {
  try { const v = JSON.parse(details ?? '{}'); return v && typeof v === 'object' ? (v as Detail) : {}; } catch { return {}; }
}
/** Atividade ocultada pelo usuário (fica no diário só para o Strava não reimportar). */
export function isHidden(r: { details?: string }): boolean { return parseDetails(r.details).hidden === true; }
export function isStravaRecord(r: { legacyId?: string; details?: string }): boolean {
  return r.legacyId?.startsWith('strava:') === true || parseDetails(r.details).provider === 'Strava';
}
/** Atividades do Strava ocultadas (mais recentes primeiro), para o usuário poder trazê-las de volta. */
export function hiddenStravaRecords<T extends JournalRecord & { legacyId?: string }>(records: T[]): T[] {
  return records.filter(r => r.kind === 'activity' && isHidden(r) && isStravaRecord(r)).sort((a, b) => b.at.localeCompare(a.at));
}
/** Desfaz a ocultação no próprio registro (nada é apagado). `fresh` repõe duração/calorias vindas do Strava. */
export function restoreActivity(records: JournalRecord[], id: string, fresh?: { minutes?: number; kcal?: number | null }): JournalRecord[] {
  return records.map(r => {
    if (r.id !== id || r.kind !== 'activity' || !isHidden(r)) return r;
    const d = { ...parseDetails(r.details) }; delete d.hidden;
    if (fresh && fresh.kcal != null) d.kcal = fresh.kcal;
    return { ...r, value: fresh?.minutes && fresh.minutes > 0 ? fresh.minutes : r.value, details: JSON.stringify(d) };
  });
}
/** Strava: oculta (nunca altera nem remove). Manual: remove e devolve o registro para a cópia de segurança. */
export function deleteActivity(records: JournalRecord[], id: string): { records: JournalRecord[]; removed: JournalRecord | null; hidden: boolean } {
  const target = records.find(r => r.id === id && r.kind === 'activity');
  if (!target) return { records, removed: null, hidden: false };
  if (isStravaRecord(target as JournalRecord & { legacyId?: string })) {
    return { records: records.map(r => r.id === id ? { ...r, details: JSON.stringify({ ...parseDetails(r.details), hidden: true }) } : r), removed: null, hidden: true };
  }
  return { records: records.filter(r => r.id !== id), removed: target, hidden: false };
}
export type ActivityEdit = { name: string; minutes: number; km: number | null; kcal: number | null; at: string; note: string };
export function validEdit(e: ActivityEdit): boolean {
  return e.name.trim().length > 0 && Number.isFinite(e.minutes) && e.minutes > 0 && Number.isFinite(Date.parse(e.at))
    && (e.km === null || (Number.isFinite(e.km) && e.km >= 0)) && (e.kcal === null || (Number.isFinite(e.kcal) && e.kcal >= 0));
}
export function editActivity(records: JournalRecord[], id: string, e: ActivityEdit): JournalRecord[] {
  if (!validEdit(e)) return records;
  return records.map(r => {
    if (r.id !== id || r.kind !== 'activity' || isStravaRecord(r as JournalRecord & { legacyId?: string })) return r;
    const d = { ...parseDetails(r.details) }; delete d.km;
    d.distance = e.km && e.km > 0 ? e.km : null; d.kcal = e.kcal;
    const next: JournalRecord = { ...r, name: e.name.trim(), value: e.minutes, at: new Date(e.at).toISOString(), details: JSON.stringify(d) };
    if (e.note.trim()) next.text = e.note.trim(); else delete next.text;
    return next;
  });
}
const TRASH_KEY = 'frangometro:atividades-apagadas';
export function backupDeleted(record: JournalRecord) {
  try {
    const old = JSON.parse(localStorage.getItem(TRASH_KEY) ?? '[]');
    localStorage.setItem(TRASH_KEY, JSON.stringify([...(Array.isArray(old) ? old : []), { deletedAt: new Date().toISOString(), record }].slice(-30)));
  } catch { /* storage bloqueado: segue sem cópia */ }
}
