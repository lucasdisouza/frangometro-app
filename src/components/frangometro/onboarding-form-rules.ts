import { baseSchema, calculateTargets, decimalValue, type BaseData, type Targets } from './personal-target-rules';

export function onboardingData(base: BaseData, numbers: Record<'weight'|'height'|'age'|'targetWeight', string>) {
  return baseSchema.safeParse({ ...base, ...Object.fromEntries(Object.entries(numbers).map(([key, value]) => [key, decimalValue(value)])) });
}
export function onboardingTargets(data: BaseData) { return calculateTargets(data); }
export function targetProblem(targets: Targets) {
  if (Object.values(targets).some(value => !Number.isFinite(value) || value < 0) || targets.calories <= 0 || targets.water <= 0 || targets.protein <= 0)
    return 'Confira as metas. Calorias, proteína e água precisam ser maiores que zero.';
  if (targets.calories < 800 || targets.calories > 6000) return 'Calorias: use 800 a 6.000 kcal.';
  if (targets.protein < 20 || targets.protein > 400) return 'Proteína: use 20 a 400 g.';
  if (targets.water < 500 || targets.water > 6000) return 'Água: use 500 a 6.000 ml.';
  return null;
}