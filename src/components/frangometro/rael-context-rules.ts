import { workingVolume, type Workout } from "./complete-data";
import type { JournalRecord } from "./journal-data";
import { completedSets } from "./workout-analysis";
import { dateKey } from "./training-plan";

type MealLike = {
  at?: string | undefined;
  calories?: number | undefined;
  protein?: number | undefined;
};

/** Treino resumido para a IA: nome, dia, duração, volume e a melhor série de cada exercício (sem cada série crua). */
export function compactWorkouts(workouts: Workout[], nameOf: (id: string) => string) {
  return workouts.map((w) => ({
    name: w.name,
    day: dateKey(w.start),
    minutes: Math.round(((w.end ?? w.start) - w.start) / 60000),
    volumeKg: workingVolume(w.exercises),
    exercises: w.exercises.map((e) => {
      const sets = completedSets(e);
      const top = sets.reduce<(typeof sets)[number] | null>(
        (b, s) => (!b || s.kg > b.kg || (s.kg === b.kg && s.reps > b.reps) ? s : b),
        null,
      );
      return {
        name: nameOf(e.id),
        sets: sets.length,
        best: top ? `${top.kg} kg x ${top.reps}` : null,
      };
    }),
  }));
}

/** Registros sem refeições e treinos (já vão nas listas próprias) e só com os campos que a IA usa. */
export function compactRecords(records: JournalRecord[]) {
  return records
    .filter((r) => r.kind !== "meal" && r.kind !== "workout")
    .map((r) => ({ at: r.at, kind: r.kind, name: r.name, value: r.value, unit: r.unit }));
}

/** Totais por dia, para a IA nunca achar que um dia preenchido está vazio. */
export function dailyTotals(meals: MealLike[], records: JournalRecord[], workouts: Workout[]) {
  const days: Record<
    string,
    { kcal: number; proteinG: number; meals: number; waterMl: number; workouts: number }
  > = {};
  const day = (k: string) =>
    (days[k] ??= { kcal: 0, proteinG: 0, meals: 0, waterMl: 0, workouts: 0 });
  for (const m of meals)
    if (m.at) {
      const d = day(dateKey(m.at));
      d.kcal += m.calories ?? 0;
      d.proteinG += m.protein ?? 0;
      d.meals++;
    }
  for (const r of records) if (r.kind === "water") day(dateKey(r.at)).waterMl += r.value;
  for (const w of workouts) day(dateKey(w.start)).workouts++;
  for (const d of Object.values(days)) {
    d.kcal = Math.round(d.kcal);
    d.proteinG = Math.round(d.proteinG);
  }
  return days;
}

/** Se ainda passar do limite, tira primeiro o detalhe das refeições, depois a lista (os totais por dia ficam). */
export function fitContext<T extends { meals?: unknown[] } | null>(
  context: T,
  max: number,
): string {
  const full = JSON.stringify(context);
  if (!context || full.length <= max) return full;
  const lean = JSON.stringify({
    ...context,
    meals: (context.meals ?? []).map((m) => {
      const { detail: _d, id: _i, ...rest } = m as Record<string, unknown>;
      return rest;
    }),
  });
  return lean.length <= max ? lean : JSON.stringify({ ...context, meals: undefined });
}
