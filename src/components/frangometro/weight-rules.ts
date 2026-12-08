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
