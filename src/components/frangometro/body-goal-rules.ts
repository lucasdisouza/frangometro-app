import type { JournalRecord } from './journal-data';

export const bodyMetricConfigs = {
 weight: { label: 'Peso', unit: 'kg', min: 30, max: 300 },
 fat: { label: 'Gordura corporal', unit: '%', min: 1, max: 70 },
 lean: { label: 'Massa magra', unit: 'kg', min: 10, max: 200 },
} as const;

export type BodyMetricKey = keyof typeof bodyMetricConfigs;
export type BodyGoalStart = { value: number; at: string };
export type BodyGoalsDoc = {
 fatTarget: number | null;
 leanTarget: number | null;
 starts: Partial<Record<BodyMetricKey, BodyGoalStart>>;
};

export const emptyBodyGoals: BodyGoalsDoc = { fatTarget: null, leanTarget: null, starts: {} };

export function bodyValueProblem(kind: BodyMetricKey, value: number) {
 const config = bodyMetricConfigs[kind];
 return !Number.isFinite(value) || value < config.min || value > config.max
  ? `${config.label}: use ${config.min} a ${config.max} ${config.unit}.`
  : null;
}

export function bodySeries(records: JournalRecord[], kind: BodyMetricKey, now: number = Date.now()) {
 const config = bodyMetricConfigs[kind];
 return records
  .filter(record => {
   if (!Number.isFinite(record.value) || record.value < config.min || record.value > config.max) return false;
   const at = Date.parse(record.at);
   if (!Number.isFinite(at) || at > now) return false;
   if (kind === 'weight') return record.kind === 'weight';
   if (record.kind !== 'metric') return false;
   if (kind === 'fat') return record.details === 'body-fat' || record.name === bodyMetricConfigs.fat.label;
   return record.details === 'lean-mass' || record.name === bodyMetricConfigs.lean.label;
  })
  .map(record => ({ value: record.value, at: record.at }))
  .sort((a, b) => a.at.localeCompare(b.at));
}

export function bodyGoalProgress(start: number | null, current: number | null, target: number | null) {
 if (start === null || current === null || target === null) return null;
 const remaining = Math.abs(target - current);
 if (start === target) return { percent: current === target ? 100 : 0, remaining };
 const percent = Math.round(Math.min(1, Math.max(0, (current - start) / (target - start))) * 100);
 return { percent, remaining };
}
