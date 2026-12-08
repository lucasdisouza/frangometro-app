// Regras puras da sugestão de treino do dia.
// Nada aqui fala com a IA: só resume o histórico real da pessoa em números
// pequenos e devolve a sugestão já conferida antes de virar um treino.
import {
  type Exercise,
  type Routine,
  type SetEntry,
  type Workout,
  type WorkoutExercise,
  workingSets,
} from './complete-data';

const DAY = 86400000;
const MAX_EXERCISES_IN_CONTEXT = 30;

export type SuggestedSet = { kg: number; reps: number; rest: number };
export type SuggestedExercise = { id: string; sets: SuggestedSet[] };
export type Suggestion = {
  nome: string;
  motivo: string;
  cuidado: string;
  exercicios: SuggestedExercise[];
};

export type SuggestionExercise = {
  id: string;
  nome: string;
  grupo: string;
  vezes: number;
  diasDesde: number | null;
  ultimo: { kg: number; reps: number }[];
  descanso: number;
  min: number;
  max: number;
};

export type SuggestionContext = {
  hoje: string;
  treinos7: number;
  series7: number;
  grupos48h: string[];
  exercicios: SuggestionExercise[];
  rotinas: { nome: string; exercicios: string[] }[];
};

// Registros de exemplo ("Painel") nunca entram em decisão nenhuma.
const real = (w: Workout | null | undefined): w is Workout =>
  !!w && w.origin !== 'Painel' && Array.isArray(w.exercises);

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Number.isFinite(n) ? n : min));

// Precisa de pelo menos dois treinos concluídos para não inventar carga.
export function hasEnoughHistory(history: Workout[]): boolean {
  return history.filter((w) => real(w) && w.exercises.some((e) => e.sets.some((s) => s.done))).length >= 2;
}

export function buildSuggestionContext(
  history: Workout[],
  library: Exercise[],
  routines: Routine[],
  now = Date.now(),
): SuggestionContext {
  const sessions = history.filter(real).sort((a, b) => b.start - a.start);
  const known = new Set(library.map((e) => e.id));
  const byId = new Map(library.map((e) => [e.id, e]));

  const last7 = sessions.filter((w) => w.start >= now - 7 * DAY);
  const last48 = sessions.filter((w) => w.start >= now - 2 * DAY);
  const grupos48h = Array.from(
    new Set(
      last48
        .flatMap((w) => w.exercises.map((x) => byId.get(x.id)?.grupo_muscular ?? ''))
        .filter(Boolean),
    ),
  );

  const exercicios: SuggestionExercise[] = [];
  for (const w of sessions) {
    for (const ex of w.exercises) {
      if (exercicios.some((e) => e.id === ex.id)) continue;
      const lib = byId.get(ex.id);
      if (!lib) continue;
      const used = sessions.filter((s) => s.exercises.some((x) => x.id === ex.id));
      const last = used[0];
      const lastExercise = last?.exercises.find((x) => x.id === ex.id);
      const work = (lastExercise?.sets ?? []).filter((s) => s.type !== 'W');
      exercicios.push({
        id: lib.id,
        nome: lib.nome,
        grupo: lib.grupo_muscular,
        vezes: used.length,
        diasDesde: last ? Math.floor((now - last.start) / DAY) : null,
        ultimo: work.slice(-3).map((s) => ({ kg: s.kg, reps: s.reps })),
        descanso: lastExercise?.rest ?? 90,
        min: lastExercise?.min ?? 8,
        max: lastExercise?.max ?? 12,
      });
    }
  }

  return {
    hoje: new Date(now).toISOString().slice(0, 10),
    treinos7: last7.length,
    series7: last7.reduce((n, w) => n + workingSets(w.exercises), 0),
    grupos48h,
    exercicios: exercicios.slice(0, MAX_EXERCISES_IN_CONTEXT),
    rotinas: routines.slice(0, 8).map((r) => ({
      nome: r.name,
      exercicios: r.exercises.map((x) => x.id).filter((id) => known.has(id)),
    })),
  };
}

// Texto do modelo vira um treino de verdade: só exercícios que existem,
// séries limitadas, carga e descanso dentro de faixas razoáveis.
export function suggestionToRoutine(suggestion: Suggestion | null, library: Exercise[]): Routine | null {
  if (!suggestion || !Array.isArray(suggestion.exercicios)) return null;
  const byId = new Map(library.map((e) => [e.id, e]));
  const exercises: WorkoutExercise[] = [];

  for (const item of suggestion.exercicios) {
    const lib = byId.get(item?.id ?? '');
    if (!lib) continue;
    if (exercises.some((x) => x.id === lib.id)) continue;
    const sets: SetEntry[] = (Array.isArray(item.sets) ? item.sets : [])
      .slice(0, 8)
      .map((set) => ({
        kg: clamp(Number(set?.kg), 0, 500),
        reps: clamp(Math.round(Number(set?.reps)), 1, 100),
        done: false,
        type: '' as const,
        rpe: 8,
      }));
    if (!sets.length) continue;
    const rest = clamp(Math.round(Number(item.sets[0]?.rest)), 5, 600);
    exercises.push({ id: lib.id, sets, rest, min: 8, max: 12, note: '' });
  }

  if (!exercises.length) return null;
  const name = (suggestion.nome ?? '').trim().slice(0, 60) || 'Treino sugerido';
  return { id: `sugerido-${Date.now()}`, name, exercises };
}

// O modelo não pode criar exercício: só aceita id que estava no contexto.
export function keepKnownExercises(suggestion: Suggestion, context: SuggestionContext): Suggestion {
  const known = new Set(context.exercicios.map((e) => e.id));
  return { ...suggestion, exercicios: suggestion.exercicios.filter((e) => known.has(e?.id)) };
}
