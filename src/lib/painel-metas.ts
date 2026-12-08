// Metas do Frangômetro para o Painel (só leitura). Usa as mesmas regras da tela Objetivos.
import { addDays, daysBetween, goalSentence, goalView, normalizeGoal, type Goal, type GoalData } from '@/components/frangometro/goal-rules';

export type PainelMeta = {
  id: string; tipo: string; titulo: string; frase: string; alvo: number; unidade: string; prazo: string;
  atual: number | null; progresso: number; status: string; situacao: string; faltam: string; plano: string[];
};
/** Data de hoje no fuso do Lucas (o servidor roda em UTC). */
export const todayIn = (tz = 'America/Bahia', now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
/** Quantos dias de histórico as metas ativas precisam (desde o início da mais antiga), até 400. */
export function metasDays(goals: unknown, today: string): number {
  const list = Array.isArray(goals) ? (goals as Goal[]).filter(g => g && typeof g.start === 'string' && !(g.end && g.end < today)) : [];
  const first = list.map(g => g.start).sort()[0];
  return first ? Math.min(400, Math.max(1, daysBetween(first, today) + 1)) : 0;
}
export function buildMetas(goals: unknown, d: GoalData, today: string): PainelMeta[] {
  if (!Array.isArray(goals)) return [];
  return (goals as Goal[]).filter(g => g && typeof g.id === 'string' && Number.isFinite(g.target)).map(normalizeGoal)
    .filter(g => !(g.end && g.end < addDays(today, -1)))
    .map(g => {
      const v = goalView(g, d, today);
      return { id: g.id, tipo: g.kind ?? 'custom', titulo: v.title, frase: goalSentence({ ...g, kind: g.kind ?? 'custom' }, d) || g.name, alvo: g.target, unidade: v.unit, prazo: g.end ?? '',
        atual: v.current, progresso: Math.round(v.fraction * 1000) / 1000, status: v.status, situacao: v.statusLabel, faltam: v.leftText, plano: Array.isArray(g.plan) ? g.plan.filter(x => typeof x === 'string') : [] };
    });
}
