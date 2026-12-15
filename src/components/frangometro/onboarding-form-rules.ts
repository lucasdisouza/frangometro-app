import { baseSchema, calculateTargets, decimalValue, type BaseData, type Targets } from './personal-target-rules';

export const onboardingSteps = ['Objetivo', 'Dados base', 'Fórmula', 'Atividade', 'Medidas', 'Metas', 'Treino', 'IA'] as const;
export function onboardingData(base: BaseData, numbers: Record<'weight'|'height'|'age'|'targetWeight', string>) {
  return baseSchema.safeParse({ ...base, ...Object.fromEntries(Object.entries(numbers).map(([key, value]) => [key, decimalValue(value)])) });
}
export function onboardingTargets(data: BaseData) { return calculateTargets(data); }
export function targetProblem(targets: Targets) {
  return Object.values(targets).some(value => !Number.isFinite(value) || value < 0) || targets.calories <= 0 || targets.water <= 0 || targets.protein <= 0
    ? 'Confira as metas. Calorias, proteína e água precisam ser maiores que zero.' : null;
}