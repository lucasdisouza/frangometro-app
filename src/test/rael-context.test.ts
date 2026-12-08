import { describe, expect, it } from "vitest";
import {
  compactRecords,
  compactWorkouts,
  dailyTotals,
  fitContext,
} from "@/components/frangometro/rael-context-rules";
import type { Workout } from "@/components/frangometro/complete-data";
import type { JournalRecord } from "@/components/frangometro/journal-data";

const set = (kg: number, reps: number) => ({ kg, reps, done: true, type: "N" }) as never;
const workout: Workout = {
  id: "w",
  name: "LEGS",
  start: new Date("2026-11-26T18:00:00").getTime(),
  end: new Date("2026-11-26T19:00:00").getTime(),
  origin: "App",
  note: "",
  exercises: [{ id: "agachamento", sets: [set(60, 10), set(80, 6)] } as never],
};
const rec = (
  kind: JournalRecord["kind"],
  value: number,
  at = "2026-11-26T12:00:00",
): JournalRecord =>
  ({
    id: kind + value,
    at: new Date(at).toISOString(),
    kind,
    name: kind,
    value,
    unit: "",
    source: "registro manual",
  }) as JournalRecord;

describe("contexto do Rael", () => {
  it("summarises a workout by its best set", () => {
    expect(compactWorkouts([workout], () => "Agachamento")[0]).toMatchObject({
      day: "2026-11-26",
      minutes: 60,
      exercises: [{ name: "Agachamento", sets: 2, best: "80 kg x 6" }],
    });
  });
  it("drops meal and workout records that already travel in their own lists", () => {
    expect(
      compactRecords([rec("meal", 500), rec("workout", 60), rec("water", 250)]).map((r) => r.kind),
    ).toEqual(["water"]);
  });
  it("totals each day so a filled day never reads as empty", () => {
    const t = dailyTotals(
      [{ at: new Date("2026-11-26T08:00:00").toISOString(), calories: 400, protein: 30 }],
      [rec("water", 250)],
      [workout],
    );
    expect(t["2026-11-26"]).toEqual({
      kcal: 400,
      proteinG: 30,
      meals: 1,
      waterMl: 250,
      workouts: 1,
    });
  });
  it("keeps a week of meals under the limit by dropping detail first", () => {
    const meals = Array.from({ length: 200 }, (_, i) => ({
      id: `m${i}`,
      name: "Almoço",
      detail: "x".repeat(80),
      calories: 500,
      at: "2026-11-26T12:00:00Z",
    }));
    const out = fitContext({ meals, totalsByDay: { a: 1 } }, 22000);
    expect(out.length).toBeLessThanOrEqual(22000);
    expect(out).toContain("totalsByDay");
  });
});
