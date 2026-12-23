import type { WorkoutExercise } from './complete-data';

// Regras puras do teclado numérico do treino (como o do Hevy).
export type PadKey = { t: 'digit'; d: string } | { t: 'dot' } | { t: 'back' } | { t: 'plus' } | { t: 'minus' };
export type PadField = 'kg' | 'reps';
export type PadResult = { value: number; text: string | null };

const clean = (n: number) => Math.max(0, Math.round(n * 100) / 100);

/** Tetos do teclado: carga 1000 kg, reps 1000. Tempo/cardio passam cap próprio. */
export const PAD_CAPS: Record<PadField, number> = { kg: 1000, reps: 1000 };

/** text = o que a pessoa já digitou neste campo (null = ainda não digitou: a primeira tecla substitui o valor). */
export function padPress(current: number, text: string | null, key: PadKey, field: PadField, step: number, cap: number = PAD_CAPS[field]): PadResult {
  const decimal = field === 'kg';
  if (key.t === 'plus' || key.t === 'minus') return { value: Math.min(cap, clean(current + (key.t === 'plus' ? step : -step))), text: null };
  if (key.t === 'digit') {
    const base = text === null || text === '0' ? '' : text;
    if (base.replace('.', '').length >= 6) return { value: current, text };
    const next = base + key.d;
    if (Number(next) > cap) return { value: current, text };
    return { value: Number(next), text: next };
  }
  if (key.t === 'dot') {
    if (!decimal) return { value: current, text };
    const base = text ?? '0';
    if (base.includes('.')) return { value: current, text };
    const next = base + '.';
    return { value: Number(next), text: next };
  }
  const base = text ?? String(current);
  const next = base.slice(0, -1);
  return { value: Number(next || 0), text: next };
}

export type PadPos = { ei: number; si: number; f: PadField };

/** Próximo campo: kg → reps da mesma série → kg da próxima série → primeiro kg do próximo exercício; null no fim. */
export function padNext(exercises: WorkoutExercise[], pos: PadPos): PadPos | null {
  if (pos.f === 'kg') return { ...pos, f: 'reps' };
  const e = exercises[pos.ei];
  if (e && pos.si + 1 < e.sets.length) return { ei: pos.ei, si: pos.si + 1, f: 'kg' };
  for (let i = pos.ei + 1; i < exercises.length; i++) if (exercises[i]?.sets.length) return { ei: i, si: 0, f: 'kg' };
  return null;
}
