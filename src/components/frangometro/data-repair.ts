// Consertos de dados já gravados (puros e testados): não apagam nada, só corrigem referências.
import type { JournalRecord } from './journal-data';
import { sleepMinutes } from './water-sleep-rules';

type Ref = { id: string; note?: string; title?: string };
/** Exercício importado que aponta para o id antigo ("c-…") passa a apontar para o exercício próprio "legacy-c-…". */
export function repairExerciseRefs<T extends { exercises?: Ref[] }>(items: T[], known: Set<string>): T[] {
  if (!Array.isArray(items)) return items;
  let changed = false;
  const out = items.map(item => {
    if (!item || !Array.isArray(item.exercises)) return item;
    let touched = false;
    const exercises = item.exercises.map(e => {
      if (!e || known.has(e.id) || !known.has('legacy-' + e.id)) return e;
      touched = true;
      return { ...e, id: 'legacy-' + e.id, note: e.note === e.id ? '' : e.note };
    });
    if (!touched) return item;
    changed = true;
    return { ...item, exercises };
  });
  return changed ? out : items;
}

/** Sono importado em horas vira minutos, como o resto do app. */
export function repairSleepRecords(records: JournalRecord[]): JournalRecord[] {
  if (!Array.isArray(records) || !records.some(r => r?.kind === 'sleep' && r.unit === 'h')) return records;
  return records.map(r => r?.kind === 'sleep' && r.unit === 'h' ? { ...r, value: sleepMinutes(r), unit: 'min' } : r);
}

type LooseExercise = { id: string; nome?: string; imagens?: unknown; como_fazer?: unknown; musculos?: unknown; dica?: unknown; erro_comum?: unknown; grupo_muscular?: unknown; equipamento?: unknown; tipo?: unknown };
/** Exercício próprio importado sem a lista de imagens (ou outros campos) ganha os campos vazios que as telas esperam. */
export function repairCustomExercises<T extends LooseExercise>(items: T[]): T[] {
  if (!Array.isArray(items)) return [];
  const ok = (e: LooseExercise) => !!e && Array.isArray(e.imagens) && Array.isArray(e.como_fazer) && typeof e.musculos === 'string' && typeof e.dica === 'string' && typeof e.erro_comum === 'string' && typeof e.grupo_muscular === 'string' && typeof e.equipamento === 'string' && typeof e.tipo === 'string';
  if (items.every(ok)) return items;
  return items.filter(Boolean).map(e => ok(e) ? e : {
    ...e,
    nome: typeof e.nome === 'string' && e.nome ? e.nome : 'Exercício próprio',
    imagens: Array.isArray(e.imagens) ? e.imagens : [],
    como_fazer: Array.isArray(e.como_fazer) ? e.como_fazer : [],
    musculos: typeof e.musculos === 'string' ? e.musculos : '',
    dica: typeof e.dica === 'string' ? e.dica : '',
    erro_comum: typeof e.erro_comum === 'string' ? e.erro_comum : '',
    grupo_muscular: typeof e.grupo_muscular === 'string' && e.grupo_muscular ? e.grupo_muscular : 'Outro',
    equipamento: typeof e.equipamento === 'string' ? e.equipamento : '',
    tipo: typeof e.tipo === 'string' && e.tipo ? e.tipo : 'carga',
  });
}

const isHevyRef = (id?: string) => !!id && (id.startsWith('hv-') || id.startsWith('hevy-ex:'));
/** Exercício importado do Hevy sem vínculo ("hv-…") passa a apontar para o da biblioteca quando o nome casa com certeza. Mantém o nome original na nota. */
export function repairHevyRefs<T extends { exercises?: Ref[] }>(items: T[], match: (name: string, id?: string) => string | null): T[] {
  if (!Array.isArray(items)) return items;
  let changed = false;
  const out = items.map(item => {
    if (!item || !Array.isArray(item.exercises) || !item.exercises.some(e => isHevyRef(e?.id) && (e.title || e.note))) return item;
    const used = new Set(item.exercises.map(e => e?.id));
    let touched = false;
    const exercises = item.exercises.map(e => {
      if (!isHevyRef(e?.id) || !(e.title || e.note)) return e;
      const id = match(e.title || e.note || '', e.id);
      if (!id || used.has(id)) return e;
      used.add(id); touched = true;
      return { ...e, id };
    });
    if (!touched) return item;
    changed = true;
    return { ...item, exercises };
  });
  return changed ? out : items;
}

export type LegacyReport = { linked: Map<string, string>; unmatched: Set<string> };
/**
 * Exercício importado do app antigo ("legacy-…") passa a apontar para o do catálogo quando o NOME casa com certeza.
 * Assim instruções, imagens, mapa do corpo, recordes e a coluna ANTERIOR voltam a enxergar o histórico inteiro sob um id só.
 * Nada é apagado: o exercício próprio continua guardado e o nome original fica na nota.
 */
export function repairLegacyRefs<T extends { exercises?: Ref[] }>(items: T[], custom: { id: string; nome: string }[], match: (name: string, id?: string) => string | null, report?: LegacyReport): T[] {
  if (!Array.isArray(items)) return items;
  const names = new Map(custom.filter(c => c?.id?.startsWith('legacy-')).map(c => [c.id, c.nome] as [string, string]));
  if (!names.size) return items;
  const target = new Map<string, string | null>();
  const resolve = (id: string) => { if (!target.has(id)) target.set(id, match(names.get(id) ?? '', id)); return target.get(id) ?? null; };
  let changed = false;
  const out = items.map(item => {
    if (!item || !Array.isArray(item.exercises) || !item.exercises.some(e => e && names.has(e.id))) return item;
    const used = new Set(item.exercises.map(e => e?.id));
    let touched = false;
    const exercises = item.exercises.map(e => {
      if (!e || !names.has(e.id)) return e;
      const id = resolve(e.id);
      if (!id) { report?.unmatched.add(names.get(e.id) ?? e.id); return e; }
      if (used.has(id)) return e;
      used.add(id); touched = true; report?.linked.set(e.id, id);
      return { ...e, id, note: e.note || names.get(e.id) || '' };
    });
    if (!touched) return item;
    changed = true;
    return { ...item, exercises };
  });
  return changed ? out : items;
}
