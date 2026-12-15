import { dateKey } from "./training-plan";

type WeightPoint = { id: string; at: string; value: number };

/** Um peso por dia (o último lançado), do mais recente para o mais antigo. */
export function dailyWeights<T extends WeightPoint>(records: T[]): T[] {
  const byDay = new Map<string, T>();
  for (const r of [...records].sort((a, b) => a.at.localeCompare(b.at)))
    byDay.set(dateKey(r.at), r);
  return [...byDay.values()].sort((a, b) => b.at.localeCompare(a.at));
}

/** Variação da última pesagem contra a pesagem de cerca de uma semana antes dela. */
export function weekChange(daily: WeightPoint[]): { delta: number; since: string } | null {
  const last = daily[0];
  if (!last) return null;
  const limit = new Date(last.at).getTime() - 6 * 86400000;
  const base = daily.find((r) => new Date(r.at).getTime() <= limit);
  if (!base || new Date(last.at).getTime() - new Date(base.at).getTime() > 14 * 86400000)
    return null;
  return { delta: Math.round((last.value - base.value) * 10) / 10, since: base.at };
}

/** Instante de um registro feito olhando outro dia: o dia selecionado, na hora atual. Hoje = agora. */
export function atForSelectedDay(day: string, now: Date = new Date()): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day ?? '') || day === dateKey(now)) return now.toISOString();
  const at = new Date(`${day}T${now.toTimeString().slice(0, 8)}`);
  return Number.isFinite(at.getTime()) ? at.toISOString() : now.toISOString();
}

/** Marca de "agora não" para um peso específico: não pergunta de novo pelo mesmo valor. */
export const dismissedWeightMark = (weight: number) => `peso-adiado:${weight}`;

/**
 * Peso único: o diário é a fonte; dados base guardam o peso já confirmado para o cálculo.
 * Divergiu (registrou peso novo) → confirmação de 1 toque na hora, sem esperar sugestão semanal.
 */
export function weightPromptNeeded(baseWeight: number | null, journalWeight: number | null, dismissedMark: string | null): boolean {
  if (!journalWeight || !(journalWeight > 0)) return false;
  if (baseWeight === journalWeight) return false;
  return dismissedMark !== dismissedWeightMark(journalWeight);
}

/**
 * Legado (chave `weight` antiga): só vira registro do diário uma vez, se não há peso
 * no diário nem nos dados base. Depois disso a chave morre e sai da sincronização.
 */
export function legacyWeightToSeed(records: { kind: string }[], legacy: number, baseWeight: number | null): number | null {
  if (!Number.isFinite(legacy) || legacy < 30 || legacy > 300) return null;
  if (baseWeight) return null;
  if (records.some(r => r.kind === 'weight')) return null;
  return legacy;
}
