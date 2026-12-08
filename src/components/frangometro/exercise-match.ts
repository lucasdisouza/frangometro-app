import { exercises as library, matchImportExercise, normalize, type SetEntry, type Workout, type WorkoutExercise } from './complete-data';

// Casa o mesmo exercício mesmo quando o id muda de origem (biblioteca, CSV do Hevy "hv-…", API do Hevy "hevy-ex:…", exercício próprio).
const libraryIds = new Set(library.map(e => e.id));
type Ref = { id: string; note?: string; title?: string };

/** Chave estável do exercício: id da biblioteca quando o nome casa, senão o nome normalizado. */
export function exerciseKey(e: Ref, names: Map<string, string>): string {
  const known = names.get(e.id);
  if (known !== undefined) return libraryIds.has(e.id) ? e.id : (matchImportExercise(known) ?? 'n:' + normalize(known));
  const title = e.title || e.note || e.id.replace(/^(hevy-ex:|hv-)/, '');
  return matchImportExercise(title) ?? 'n:' + normalize(title);
}

export function sameExercise(a: Ref, b: Ref, names: Map<string, string>): boolean {
  return a.id === b.id || exerciseKey(a, names) === exerciseKey(b, names);
}

export function exerciseNames(custom: { id: string; nome: string }[]): Map<string, string> {
  return new Map([...library, ...custom].map(e => [e.id, e.nome] as [string, string]));
}

/** Última vez que o exercício foi feito (treinos reais, com série concluída), ignorando o treino aberto. */
export function previousExercise(history: Workout[], current: Ref, names: Map<string, string>, excludeId?: string): WorkoutExercise | undefined {
  const rows = [...history].filter(w => w.origin !== 'Painel' && w.id !== excludeId).sort((a, b) => b.start - a.start);
  for (const w of rows) {
    const found = w.exercises.find(x => sameExercise(x, current, names) && x.sets.some(s => s.done));
    if (found) return found;
  }
  return undefined;
}

/** Série anterior alinhada: aquecimento com aquecimento, série de trabalho com série de trabalho. */
export function alignedPrevious(prev: WorkoutExercise | undefined, sets: SetEntry[], index: number): SetEntry | undefined {
  const warm = sets[index]?.type === 'W';
  const nth = sets.slice(0, index).filter(s => (s.type === 'W') === warm).length;
  return prev?.sets.filter(s => s.done && (s.type === 'W') === warm)[nth];
}
