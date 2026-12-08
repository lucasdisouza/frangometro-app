import { z } from 'zod';
import { workingVolume, type Workout } from './complete-data';
import type { Meal } from './state';
import type { JournalRecord } from './journal-data';
import { dateKey } from './training-plan';
import { sleepMinutes } from './water-sleep-rules';
import { uniqueWorkouts } from './workout-analysis';

// Resumo da semana: números calculados aqui (funcionam sem IA); o Rael só comenta e sugere um ajuste.
export type WeekStats = {
  treinos: number; treinosAntes: number; volume: number;
  diasComida: number; kcalMedia: number | null; kcalMeta: number; protMedia: number | null; protMeta: number;
  aguaMedia: number | null; aguaMeta: number; sonoMedio: number | null; pesoDelta: number | null;
};
type Goals = { calories: number; protein: number; water: number };
const DAY = 86400000;
const avg = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

export function weekStats(history: Workout[], meals: Meal[], records: JournalRecord[], goals: Goals, now = Date.now()): WeekStats {
  const start = now - 7 * DAY, before = start - 7 * DAY;
  const ws = uniqueWorkouts(history).filter(w => w.origin !== 'Painel');
  const week = ws.filter(w => w.start >= start && w.start <= now);
  const inWeek = (at?: string) => { if (!at) return false; const t = new Date(at).getTime(); return t >= start && t <= now; };
  const mealsWeek = meals.filter(m => inWeek(m.at) && !m.id?.startsWith('demo-'));
  const days = [...new Set(mealsWeek.map(m => dateKey(m.at ?? '')))];
  // Só dias com 2+ refeições contam na média, para um lanche solto não puxar tudo para baixo.
  const fullDays = days.filter(d => mealsWeek.filter(m => dateKey(m.at ?? '') === d).length >= 2);
  const perDay = (key: 'calories' | 'protein') => avg(fullDays.map(d => mealsWeek.filter(m => dateKey(m.at ?? '') === d).reduce((n, m) => n + (m[key] ?? 0), 0)));
  const recs = records.filter(r => inWeek(r.at));
  const waterDays = [...new Set(recs.filter(r => r.kind === 'water').map(r => dateKey(r.at)))];
  const sleeps = [...new Map(recs.filter(r => r.kind === 'sleep').map(r => [dateKey(r.at), sleepMinutes(r)])).values()];
  const weights = records.filter(r => r.kind === 'weight' && r.value > 0).sort((a, b) => a.at.localeCompare(b.at));
  const lastW = weights.filter(r => inWeek(r.at)).at(-1);
  const firstW = weights.filter(r => new Date(r.at).getTime() < start).at(-1) ?? weights.filter(r => inWeek(r.at))[0];
  const round = (n: number | null, k = 1) => n === null ? null : Math.round(n / k) * k;
  return {
    treinos: week.length, treinosAntes: ws.filter(w => w.start >= before && w.start < start).length,
    volume: week.reduce((n, w) => n + (w.countInVolume === false ? 0 : workingVolume(w.exercises)), 0),
    diasComida: days.length, kcalMedia: round(perDay('calories'), 10), kcalMeta: goals.calories,
    protMedia: round(perDay('protein')), protMeta: goals.protein,
    aguaMedia: round(avg(waterDays.map(d => recs.filter(r => r.kind === 'water' && dateKey(r.at) === d).reduce((n, r) => n + r.value, 0))), 50), aguaMeta: goals.water,
    sonoMedio: round(avg(sleeps), 5),
    pesoDelta: lastW && firstW && lastW !== firstW ? Math.round((lastW.value - firstW.value) * 10) / 10 : null,
  };
}

export const hasWeek = (s: WeekStats) => s.treinos > 0 || s.diasComida > 0 || s.aguaMedia !== null || s.sonoMedio !== null;

export const weekSchema = z.object({ linhas: z.array(z.string().min(1).max(220)).min(1).max(4), ajuste: z.string().min(1).max(220) });
export function weekPrompt(s: WeekStats, nome: string) {
  return `Você é Rael: frango de massinha brasileiro, inclusivo, bem-humorado com o sofá e consigo mesmo, nunca com corpo ou pessoa. Sem culpa, sem dieta, sem diagnóstico, sem prescrição médica. Português do Brasil atual e leve.
Escreva o resumo da semana de ${nome} a partir destes números (null = sem registro; não invente o que não está aqui): ${JSON.stringify(s)}.
Unidades: volume em kg, água em ml, sono em minutos, peso em kg.
Responda só JSON: {"linhas":["2 a 4 frases curtas: o que foi bem primeiro, depois o que ficou abaixo"],"ajuste":"uma única ação concreta e pequena para a próxima semana"}.`;
}
