import type { Workout, WorkoutExercise } from './complete-data';
import { completedSets, uniqueWorkouts } from './workout-analysis';

// Progressão dupla: a sugestão nasce de um padrão (vários treinos), nunca de um único treino máximo.
// Aquecimento (W) nunca conta. Tudo é configurável; os padrões estão em DEFAULT_PROGRESSION.
export const PROGRESSION_SESSIONS = 2;
export type ProgressionConfig = {
  /** Treinos seguidos no topo da faixa para sugerir subir a carga. */
  sessions: number;
  /** Salto da carga em % (mínimo e máximo), arredondado ao passo do equipamento. */
  minPct: number;
  maxPct: number;
  /** Treinos iguais (mesma carga e reps) sem avançar para sugerir +1 rep ou mais carga. */
  stallSessions: number;
  /** Treinos ruins seguidos tolerados depois do padrão; um isolado não derruba, dois seguidos sim. */
  tolerateBad: number;
};
export const DEFAULT_PROGRESSION: ProgressionConfig = { sessions: PROGRESSION_SESSIONS, minPct: 2.5, maxPct: 5, stallSessions: 2, tolerateBad: 1 };

/** Menor passo possível por tipo de equipamento; sem tipo conhecido usa o passo do perfil. */
export function loadIncrement(equipment: string, profileStep: number): number {
  const e = equipment.toLowerCase();
  if (e.includes('halter') || e.includes('kettlebell')) return 2;
  if (e.includes('barra') || e.includes('smith') || e.includes('polia')) return 2.5;
  if (e.includes('máquina') || e.includes('maquina')) return 5;
  return profileStep > 0 ? profileStep : 2.5;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Salto de 2,5% a 5% da carga no passo do equipamento (nunca menos de um passo). */
export function loadJump(load: number, equipment: string, profileStep: number, cfg: ProgressionConfig = DEFAULT_PROGRESSION): number {
  const base = loadIncrement(equipment, profileStep);
  const target = (load * (cfg.minPct + cfg.maxPct)) / 200;
  return round2(base * Math.max(1, Math.ceil(target / base - 0.5 - 1e-9)));
}

export type Progression = { kg: number; from: number; reps: number; ref: string; sessions: number };

type Session = { id: string; load: number; reps: number[]; kgs: number[] };

/** Treinos concluídos do exercício, do mais novo para o mais antigo, só com séries de trabalho feitas. */
function recentSessions(history: Workout[], exerciseId: string, limit: number): Session[] {
  return uniqueWorkouts(history)
    .filter(w => w.origin !== 'Painel' && w.end !== undefined)
    .sort((a, b) => b.start - a.start)
    .map(w => ({ id: w.id, sets: w.exercises.filter(e => e.id === exerciseId).flatMap(completedSets) }))
    .filter(r => r.sets.length > 0)
    .slice(0, limit)
    .map(r => ({ id: r.id, load: Math.min(...r.sets.map(s => s.kg)), reps: r.sets.map(s => s.reps), kgs: r.sets.map(s => s.kg) }));
}

const isTop = (s: Session, load: number, max: number) => s.kgs.every(k => k === load) && s.reps.every(r => r >= max);

export function progressionSuggestion(history: Workout[], exercise: Pick<WorkoutExercise, 'id' | 'min' | 'max'>, equipment: string, profileStep: number, need: number | Partial<ProgressionConfig> = {}): Progression | null {
  if (!(exercise.max > 0)) return null;
  const cfg = { ...DEFAULT_PROGRESSION, ...(typeof need === 'number' ? { sessions: need } : need) };
  const recent = recentSessions(history, exercise.id, cfg.sessions + cfg.tolerateBad);
  // O padrão pode começar no treino mais novo ou depois de até `tolerateBad` treinos ruins isolados.
  for (let skip = 0; skip <= cfg.tolerateBad; skip++) {
    const pattern = recent.slice(skip, skip + cfg.sessions);
    if (pattern.length < cfg.sessions) return null;
    const load = pattern[0]!.load;
    if (!(load > 0) || !pattern.every(s => isTop(s, load, exercise.max))) continue;
    // Já avançou: algum treino mais novo que o padrão usou carga maior (ou igual e no topo, o que seria o padrão).
    if (recent.slice(0, skip).some(s => s.load > load)) return null;
    return { kg: round2(load + loadJump(load, equipment, profileStep, cfg)), from: load, reps: exercise.min, ref: pattern[0]!.id, sessions: cfg.sessions };
  }
  return null;
}

export type Stall = { kg: number; reps: number[]; altKg: number; reps0: number; ref: string; sessions: number };

/** Mesma carga e mesmas reps em N treinos seguidos sem chegar ao topo: sugere +1 rep ou mais carga. */
export function stallSuggestion(history: Workout[], exercise: Pick<WorkoutExercise, 'id' | 'min' | 'max'>, equipment: string, profileStep: number, config: Partial<ProgressionConfig> = {}): Stall | null {
  if (!(exercise.max > 0)) return null;
  const cfg = { ...DEFAULT_PROGRESSION, ...config };
  const recent = recentSessions(history, exercise.id, cfg.stallSessions);
  if (recent.length < cfg.stallSessions) return null;
  const last = recent[0]!;
  const load = last.load;
  if (!(load > 0)) return null;
  const same = recent.every(s => s.kgs.length === last.kgs.length && s.kgs.every(k => k === load) && s.reps.every((r, i) => r === last.reps[i]));
  if (!same || last.reps.every(r => r >= exercise.max)) return null;
  return { kg: load, reps: last.reps.map(r => Math.min(exercise.max, r + 1)), altKg: round2(load + loadJump(load, equipment, profileStep, cfg)), reps0: exercise.min, ref: last.id, sessions: cfg.stallSessions };
}

/** Passa a carga sugerida para as séries de trabalho ainda não feitas. */
export function applyProgression(exercise: WorkoutExercise, p: Progression): WorkoutExercise {
  return { ...exercise, sets: exercise.sets.map(s => (s.done || s.type === 'W' ? s : { ...s, kg: p.kg, reps: p.reps })) };
}

/** Aceitar "+1 rep": mantém a carga e sobe uma repetição nas séries de trabalho ainda não feitas. */
export function applyStallReps(exercise: WorkoutExercise, p: Stall): WorkoutExercise {
  let i = 0;
  return { ...exercise, sets: exercise.sets.map(s => { if (s.done || s.type === 'W') return s; const reps = p.reps[Math.min(i, p.reps.length - 1)] ?? s.reps; i++; return { ...s, kg: p.kg, reps }; }) };
}

/** Aceitar "subir carga" no lugar da repetição extra. */
export function applyStallLoad(exercise: WorkoutExercise, p: Stall): WorkoutExercise {
  return { ...exercise, sets: exercise.sets.map(s => (s.done || s.type === 'W' ? s : { ...s, kg: p.altKg, reps: p.reps0 })) };
}

// Platô: nos últimos 3 treinos do exercício o melhor 1RM estimado não passou do treino anterior a eles.
export const PLATEAU_SESSIONS = 3;
export type Plateau = { best: number; kg: number; reps: number; deloadKg: number; ref: string; sessions: number };
const e1rm = (kg: number, reps: number) => kg * (1 + reps / 30);

export function plateauSuggestion(history: Workout[], exerciseId: string, equipment: string, profileStep: number, need = PLATEAU_SESSIONS): Plateau | null {
  const recent = uniqueWorkouts(history)
    .filter(w => w.origin !== 'Painel' && w.end !== undefined)
    .sort((a, b) => b.start - a.start)
    .map(w => ({ w, sets: w.exercises.filter(e => e.id === exerciseId).flatMap(completedSets).filter(s => s.kg > 0 && s.reps > 0) }))
    .filter(r => r.sets.length > 0)
    .slice(0, need + 1);
  if (recent.length < need + 1) return null;
  const bestOf = (sets: { kg: number; reps: number }[]) => Math.max(...sets.map(s => e1rm(s.kg, s.reps)));
  const before = bestOf(recent[need]!.sets);
  if (recent.slice(0, need).some(r => bestOf(r.sets) > before + 0.01)) return null;
  const top = recent[0]!.sets.reduce((a, b) => (e1rm(b.kg, b.reps) > e1rm(a.kg, a.reps) ? b : a));
  const step = loadIncrement(equipment, profileStep);
  const deloadKg = Math.max(step, Math.round((top.kg * 0.9) / step) * step);
  return { best: Math.round(before * 10) / 10, kg: top.kg, reps: top.reps, deloadKg, ref: recent[0]!.w.id, sessions: need };
}

/** Semana leve: 10% a menos nas séries de trabalho que ainda não foram feitas. */
export function applyDeload(exercise: WorkoutExercise, p: Plateau): WorkoutExercise {
  return { ...exercise, sets: exercise.sets.map(s => (s.done || s.type === 'W' ? s : { ...s, kg: p.deloadKg })) };
}
