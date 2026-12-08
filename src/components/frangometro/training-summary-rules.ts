import { workingVolume, type Workout } from "./complete-data";
import { completedSets, uniqueWorkouts } from "./workout-analysis";

const DAY = 86400000;

/** Semana atual (7 dias) contra os 7 dias anteriores, e recordes de carga dos últimos 30 dias. */
export function trainingSummary(history: Workout[], now = Date.now()) {
  const rows = uniqueWorkouts(history).filter((w) => w.origin !== "Painel");
  const inRange = (from: number, to: number) => rows.filter((w) => w.start >= from && w.start < to);
  const week = inRange(now - 7 * DAY, now + DAY);
  const prev = inRange(now - 14 * DAY, now - 7 * DAY);
  const volume = (list: Workout[]) =>
    list.reduce((n, w) => n + (w.countInVolume === false ? 0 : workingVolume(w.exercises)), 0);
  const best = new Map<string, number>();
  const records: { id: string; kg: number; at: number }[] = [];
  for (const w of [...rows].sort((a, b) => a.start - b.start))
    for (const e of w.exercises) {
      const kg = Math.max(0, ...completedSets(e).map((s) => s.kg));
      if (!kg) continue;
      const before = best.get(e.id);
      if (before !== undefined && kg > before && w.start >= now - 30 * DAY)
        records.push({ id: e.id, kg, at: w.start });
      if (before === undefined || kg > before) best.set(e.id, kg);
    }
  const latest = new Map<string, { id: string; kg: number; at: number }>();
  for (const r of records) latest.set(r.id, r);
  return {
    week: week.length,
    prev: prev.length,
    volume: volume(week),
    prevVolume: volume(prev),
    records: [...latest.values()].sort((a, b) => b.at - a.at),
  };
}
