import { describe, expect, it } from "vitest";
import { addMeal, addWater, mealOptions } from "@/components/frangometro/state";
describe("Quick records", () => {
  it("adds exactly one 250 ml glass with one action", () => { expect(addWater(1250)).toBe(1500); });
  it("records the chosen meal in one action after opening the picker", () => {
    const meal = mealOptions[0];
    if (!meal) throw new Error("Missing meal");
    expect(addMeal([], meal)).toEqual([{ name: "Prato feito", detail: "Arroz, feijão, frango e salada", calories: 520, time: "Agora" }]);
  });
});