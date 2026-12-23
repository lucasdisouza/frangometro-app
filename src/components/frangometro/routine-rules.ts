import type { Routine } from './complete-data';

// Validação única de rotina (editor principal, onboarding e modelos):
// nome de verdade, pelo menos um exercício com série de trabalho e nada de
// nome reservado do dia de descanso — "Descanso" é travado no plano, sem
// penalidade, e não pode virar uma rotina ambígua.
export const REST_DAY_LABEL = 'Descanso';
const RESERVED = new Set(['folga', 'descanso', 'rest']);

export function normalizeRoutineName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function routineProblem(routines: Routine[], draft: Routine): string | null {
  const name = draft.name.replace(/\s+/g, ' ').trim();
  if (!name) return 'Dê um nome para a rotina.';
  if (name.length > 60) return 'Nome da rotina: use até 60 caracteres.';
  if (RESERVED.has(normalizeRoutineName(name))) {
    return `"${REST_DAY_LABEL}" é o dia de descanso do plano e não vira rotina. Escolha outro nome.`;
  }
  const key = normalizeRoutineName(name);
  if (routines.some(r => r.id !== draft.id && normalizeRoutineName(r.name) === key)) {
    return `Já existe uma rotina chamada "${name}". Mude o nome ou edite a que já existe.`;
  }
  if (!draft.exercises.length) return 'Adicione pelo menos um exercício.';
  const workingSets = draft.exercises.reduce(
    (n, e) => n + e.sets.filter(s => s.type !== 'W').length,
    0,
  );
  if (workingSets === 0) {
    return 'A rotina precisa de pelo menos uma série que não seja só aquecimento.';
  }
  for (const e of draft.exercises) {
    if (!Number.isFinite(e.min) || !Number.isFinite(e.max) || e.min < 0 || e.max < e.min) {
      return 'Confira a faixa de reps: o mínimo não pode passar do máximo.';
    }
    if (e.max > 1000) return 'Reps: use até 1000.';
    if (!Number.isFinite(e.rest) || e.rest < 0 || e.rest > 3600) {
      return 'Descanso do exercício: use 0 a 3600 segundos.';
    }
  }
  return null;
}

/** Rotina pronta para gravar: nome limpo, sem tocar nos exercícios. */
export function cleanRoutine(draft: Routine): Routine {
  return { ...draft, name: draft.name.replace(/\s+/g, ' ').trim().slice(0, 60) };
}
