// Comparar fotos de progresso: o valor de peso/medida mais perto da data de cada foto.
import type { JournalRecord } from './journal-data';
import { bodySeries } from './body-goal-rules';
import { daysBetween } from './goal-rules';
import { dateKey } from './training-plan';

type Point = { at: string; value: number };
/** Valor mais perto da data (até `maxDays` de distância). null quando não há registro perto. */
export function nearestValue(points: Point[], at: string, maxDays = 10): number | null {
  const day = dateKey(at); let best: Point | null = null; let gap = Infinity;
  for (const p of points) { const g = Math.abs(daysBetween(dateKey(p.at), day)); if (g <= maxDays && g < gap) { gap = g; best = p; } }
  return best ? best.value : null;
}
export type CompareRow = { label: string; unit: string; before: number | null; after: number | null };
export function compareRows(records: JournalRecord[], metrics: { id: string; label: string; unit: string }[], beforeAt: string, afterAt: string): CompareRow[] {
  const weight = bodySeries(records, 'weight').map(r => ({ at: r.at, value: r.value }));
  const rows: CompareRow[] = [{ label: 'Peso', unit: 'kg', before: nearestValue(weight, beforeAt), after: nearestValue(weight, afterAt) }];
  for (const m of metrics) {
    const pts = records.filter(r => r.kind === 'metric' && r.details === m.id && Number.isFinite(r.value)).map(r => ({ at: r.at, value: r.value }));
    const before = nearestValue(pts, beforeAt, 14); const after = nearestValue(pts, afterAt, 14);
    if (before !== null && after !== null) rows.push({ label: m.label, unit: m.unit || 'cm', before, after });
  }
  return rows;
}
export const diffText = (r: CompareRow) => {
  if (r.before === null || r.after === null) return 'sem registro perto das datas';
  const d = Math.round((r.after - r.before) * 10) / 10;
  return d === 0 ? 'igual' : `${d > 0 ? '+' : '−'}${Math.abs(d).toLocaleString('pt-BR')} ${r.unit}`;
};
