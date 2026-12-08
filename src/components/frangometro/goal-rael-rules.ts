/** Quando o Rael fala da meta na tela Hoje. */
export const GOAL_SLOT_MS = 20 * 60 * 1000;
/** Semana (segunda) do dia, como AAAA-MM-DD. */
export function weekKey(day: string) {
  const d = new Date(`${day}T12:00:00`); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow);
  return d.toISOString().slice(0, 10);
}
/**
 * Com meta: em metade das janelas de 20 min o Rael fala dela; nas outras, segue com as falas de sempre.
 * Sem meta: sugere criar uma no máximo uma vez por semana.
 */
export function goalTurn(nowMs: number, hasFocus: boolean, hasGoals: boolean, suggestedWeek: string, thisWeek: string): 'goal' | 'suggest' | null {
  const even = Math.floor(nowMs / GOAL_SLOT_MS) % 2 === 0;
  if (hasFocus) return even ? 'goal' : null;
  if (!hasGoals && suggestedWeek !== thisWeek) return 'suggest';
  return null;
}
