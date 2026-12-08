import { foodPortion } from './complete-data';

export type NutritionValues = ReturnType<typeof foodPortion>;
export function correctedNutrition(base: NutritionValues, overrides: Partial<NutritionValues> = {}): NutritionValues {
 return Object.fromEntries(Object.entries(base).map(([key,value])=>{
  const correction=overrides[key as keyof NutritionValues];
  return [key,typeof correction==='number'&&Number.isFinite(correction)&&correction>=0?correction:value];
 })) as NutritionValues;
}