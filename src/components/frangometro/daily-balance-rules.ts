import { isHidden } from './activity-edit-rules';
import { activityDuplicatesWorkout, fallbackKcal, netKcal, strengthNetKcal } from './activity-rules';
import { calculateTargets, type BaseData } from './personal-target-rules';
type BurnRecord = { kind: string; at: string; value: number; name?: string; details?: string };
type BurnWorkout = { start: number; end?: number; origin: string; name?: string; exercises?: { sets: { done: boolean; type: string }[] }[] };

/**
 * Gasto LÍQUIDO em treino/atividade de um dia — fonte única (balanço, lista do dia, metas):
 * (MET − 1) × peso × horas, porque o repouso já está no basal. kcal bruta do Strava/manual
 * perde o repouso do período. Atividade de força que repete treino do histórico não conta 2×.
 */
export function burnedKcal(records: BurnRecord[], workouts: BurnWorkout[], dayOf: (at: string | number) => string, date: string, weightKg?: number | null): number {
  const dayWorkouts = workouts.filter(w => w.origin !== 'Painel' && dayOf(w.start) === date);
  let total = 0;
  for (const r of records) {
    if (r.kind !== 'activity' || dayOf(r.at) !== date || isHidden(r)) continue;
    let kcal = 0; let sport: string | undefined;
    try { const d = JSON.parse(r.details ?? '{}') as { kcal?: unknown; sport?: unknown }; if (typeof d.kcal === 'number' && d.kcal > 0) kcal = d.kcal; if (typeof d.sport === 'string') sport = d.sport; } catch { /* sem detalhes */ }
    if (activityDuplicatesWorkout({ sport, name: r.name, at: r.at, minutes: r.value }, dayWorkouts)) continue;
    total += kcal ? netKcal(kcal, r.value, weightKg) : fallbackKcal({ sport, name: r.name, minutes: r.value, weightKg });
  }
  for (const w of dayWorkouts) {
    const workSets = (w.exercises ?? []).reduce((n, e) => n + e.sets.filter(s => s.done && s.type !== 'W').length, 0);
    total += strengthNetKcal({ minutes: Math.max(0, ((w.end ?? w.start) - w.start) / 60000), workSets, weightKg });
  }
  return Math.round(total);
}

/** Balanço do dia: ingerido − (gasto basal + gasto em treino). */
export function energyBalance(ingested: number, base: BaseData, burned: number, elapsed = 1) {
  let basal: number | null = null;
  let basalDay: number | null = null;
  try { basalDay = Math.round(calculateTargets(base).basal); basal = Math.round(basalDay * Math.min(1, Math.max(0, elapsed))); } catch { /* Dados de base faltando não é gasto zero. */ }
  const spent = basal === null ? null : basal + burned;
  return { ingested, basal, basalDay, burned, spent, balance: spent === null ? null : ingested - spent };
}

/** Fração do dia já vivida: hoje cresce com a hora, dia passado = 1, dia futuro = 0. O gasto basal sobe ao longo do dia. */
export function dayElapsed(date: string, today: string, now: Date): number {
  if (date < today) return 1;
  if (date > today) return 0;
  return Math.min(1, (now.getHours() * 60 + now.getMinutes()) / 1440);
}

/** Saldo de um período: a MESMA definição do dia — ingerido − (basal do dia inteiro + treino líquido), somado nos dias completos. */
export function periodSaldo(days: { ingested: number; burned: number }[], base: BaseData): number | null {
  let basalDay: number;
  try { basalDay = Math.round(calculateTargets(base).basal); } catch { return null; }
  if (!days.length) return null;
  return days.reduce((n, d) => n + d.ingested - (basalDay + d.burned), 0);
}
