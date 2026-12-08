// Trocar exercício: sugere até 3 equivalentes do mesmo grupo e tipo, de preferência com outro equipamento
// (o aparelho pode estar ocupado). Prioriza os curados, que têm instruções completas e foto.
import { baseExercises, exercises, normalize, type Exercise } from './complete-data';

const curated = new Set(baseExercises.map(e => e.id));
const words = (s: string) => new Set(s.split(/[\s,/()-]+/).map(normalize).filter(w => w.length > 2));

export function swapSuggestions(currentId: string, inWorkout: string[], library: Exercise[] = exercises, limit = 3): Exercise[] {
  const current = library.find(e => e.id === currentId);
  if (!current) return [];
  const taken = new Set([currentId, ...inWorkout]);
  const muscles = words(current.musculos ?? '');
  return library
    .filter(e => !taken.has(e.id) && e.grupo_muscular === current.grupo_muscular && e.tipo === current.tipo)
    .map(e => {
      let score = 0;
      for (const w of words(e.musculos ?? '')) if (muscles.has(w)) score += 2;
      if (e.equipamento !== current.equipamento) score += 1;
      if (curated.has(e.id)) score += 3;
      if (e.imagens?.length) score += 1;
      return { e, score };
    })
    .sort((a, b) => b.score - a.score || a.e.nome.localeCompare(b.e.nome, 'pt-BR'))
    .slice(0, limit)
    .map(x => x.e);
}
