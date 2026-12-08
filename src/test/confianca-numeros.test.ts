import { describe, expect, it } from "vitest";
import { dailyWeights, weekChange } from "@/components/frangometro/weight-rules";
import { trainingSummary } from "@/components/frangometro/training-summary-rules";
import { possibleDuplicates } from "@/components/frangometro/workout-analysis";
import type { Workout } from "@/components/frangometro/complete-data";

const w = (id: string, start: string, value: number) => ({
  id,
  at: new Date(start).toISOString(),
  value,
});
describe("peso", () => {
  it("keeps one weight per day, the last one logged", () => {
    const d = dailyWeights([
      w("a", "2026-11-15T08:00:00", 112.8),
      w("b", "2026-11-15T20:00:00", 112.2),
      w("c", "2026-11-16T08:00:00", 111.8),
    ]);
    expect(d.map((r) => r.id)).toEqual(["c", "b"]);
  });
  it("compares the last weigh-in with one about a week before it", () => {
    const d = dailyWeights([
      w("a", "2026-11-14T08:00:00", 112.8),
      w("b", "2026-11-21T08:00:00", 111.4),
      w("c", "2026-11-22T08:00:00", 112.8),
    ]);
    expect(weekChange(d)?.delta).toBe(0);
    expect(
      weekChange(
        dailyWeights([w("a", "2026-11-21T08:00:00", 111.4), w("b", "2026-11-22T08:00:00", 112.8)]),
      ),
    ).toBeNull();
  });
});

const set = (kg: number) => ({ kg, reps: 8, done: true, type: "N" }) as never;
const workout = (
  id: string,
  start: number,
  kg: number,
  name = "PUSH",
  origin: Workout["origin"] = "App",
): Workout => ({
  id,
  name,
  start,
  origin,
  note: "",
  exercises: [{ id: "supino", sets: [set(kg)] } as never],
});
describe("análises", () => {
  const now = new Date("2026-11-27T12:00:00").getTime();
  const day = 86400000;
  it("counts the week, compares with the week before and finds new loads", () => {
    const s = trainingSummary(
      [
        workout("a", now - 60 * day, 60),
        workout("b", now - 10 * day, 60),
        workout("c", now - 2 * day, 65),
      ],
      now,
    );
    expect([s.week, s.prev]).toEqual([1, 1]);
    expect(s.records).toEqual([{ id: "supino", kg: 65, at: now - 2 * day }]);
  });
  it("flags same-name workouts on the same day as possible duplicates", () => {
    const a = workout("a", new Date("2026-09-23T08:00:00").getTime(), 60, "PUSH", "Hevy");
    const b = workout("b", new Date("2026-09-23T19:00:00").getTime(), 62, "PUSH", "Hevy");
    expect(possibleDuplicates([a, b])).toHaveLength(1);
  });
});
