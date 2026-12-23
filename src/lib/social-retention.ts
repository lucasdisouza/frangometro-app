// Retenção do social sem vergonha e sem spam: próximo passo claro, ritmo
// recuperável, conquistas derivadas do que já aconteceu e avisos agrupados.
// Nada aqui lê peso, carga, dieta ou localização.

import type { ChallengeMode, Standing } from './competition-rules';

const DAY_MS = 24 * 60 * 60 * 1000;
const parseDay = (s: string) => Date.parse(`${s}T00:00:00Z`);
export const daysBetween = (a: string, b: string) =>
  Math.round((parseDay(b) - parseDay(a)) / DAY_MS);

export type ChallengeTemplate = {
  id: string; label: string; title: string; mode: ChallengeMode;
  durationDays: 7 | 21 | 30; hint: string;
};
/** Modelos prontos: criar desafio não pode travar na tela em branco. */
export const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  { id: 'semana', label: '7 dias pra engrenar', title: '7 dias pra engrenar', mode: 'constancia', durationDays: 7, hint: 'Curto, pra grupo novo pegar ritmo.' },
  { id: 'junto', label: '21 dias todo mundo junto', title: '21 dias todo mundo junto', mode: 'cooperativo', durationDays: 21, hint: 'O grupo bate a meta junto ou ninguém perde sozinho.' },
  { id: 'equipes', label: '30 dias em equipes', title: 'Frangos x Sofá · 30 dias', mode: 'equipes', durationDays: 30, hint: 'Time contra time pela média da meta pessoal.' },
];

export type ChallengePace = {
  status: 'aguardando' | 'adiantado' | 'no-ritmo' | 'recuperavel' | 'apertado' | 'meta-batida' | 'encerrado';
  daysLeft: number; remainingWorkouts: number; expectedByNow: number;
  headline: string; nextAction: string;
};

/** Ritmo do desafio na linguagem do próximo passo, nunca do fracasso. */
export function challengePace(input: {
  startsOn: string; endsOn: string; today: string;
  workouts: number; expected: number; checkedToday: boolean;
  lastCheckin: string | null;
}): ChallengePace {
  const { startsOn, endsOn, today, workouts, expected, checkedToday, lastCheckin } = input;
  const totalDays = Math.max(1, daysBetween(startsOn, endsOn) + 1);
  const elapsed = Math.min(totalDays, Math.max(0, daysBetween(startsOn, today) + 1));
  const daysLeft = Math.max(0, daysBetween(today, endsOn) + (today <= endsOn ? 1 : 0));
  const remainingWorkouts = Math.max(0, expected - workouts);
  const expectedByNow = Math.min(expected, Math.floor((elapsed / totalDays) * expected));
  const base = { daysLeft, remainingWorkouts, expectedByNow };
  if (today < startsOn) return { ...base, status: 'aguardando',
    headline: `Começa em ${daysBetween(today, startsOn)} ${daysBetween(today, startsOn) === 1 ? 'dia' : 'dias'}.`,
    nextAction: 'Deixa a meta escolhida e convida quem falta.' };
  if (remainingWorkouts === 0) return { ...base, status: 'meta-batida',
    headline: 'Meta batida. O sofá pediu arrego.',
    nextAction: checkedToday ? 'Hoje já contou. Descanso também é treino.' : 'Se treinar, conta como bônus de presença, sem excesso.' };
  if (today > endsOn) return { ...base, status: 'encerrado',
    headline: `Fechou com ${workouts} de ${expected} treinos.`,
    nextAction: 'Valeu o que deu. O próximo desafio começa do zero pra todo mundo.' };
  const away = lastCheckin ? daysBetween(lastCheckin, today) : null;
  const comeback = away !== null && away >= 3
    ? `Sumiu por ${away} dias e voltou: é exatamente assim que constância funciona. `
    : '';
  const falta = `${remainingWorkouts} ${remainingWorkouts === 1 ? 'treino' : 'treinos'} em ${daysLeft} ${daysLeft === 1 ? 'dia' : 'dias'}`;
  if (workouts > expectedByNow) return { ...base, status: 'adiantado',
    headline: `${comeback}Adiantado: faltam ${falta}.`,
    nextAction: checkedToday ? 'Hoje já contou. Não precisa compensar nada.' : 'Um check-in hoje mantém o descanso.' };
  if (workouts >= expectedByNow - 1) return { ...base, status: 'no-ritmo',
    headline: `${comeback}No ritmo: faltam ${falta}.`,
    nextAction: checkedToday ? 'Hoje já contou. Amanhã a gente conversa.' : 'Check-in de hoje e você segue no plano.' };
  if (remainingWorkouts <= daysLeft) return { ...base, status: 'recuperavel',
    headline: `${comeback}Atrás, mas recuperável: faltam ${falta}.`,
    nextAction: 'Um treino por dia resolve. Sem dobrar, sem se punir.' };
  return { ...base, status: 'apertado',
    headline: `${comeback}Meta apertada: faltam ${falta}.`,
    nextAction: 'Faz o que der e fecha forte. Percentual honesto vale mais que sumir.' };
}

export type Achievement = { id: string; label: string; hint: string };
/** Conquistas derivadas do desafio atual: presença e descanso, nunca carga. */
export function achievementsFor(row: Pick<Standing, 'workouts' | 'restDays' | 'percent' | 'points'>): Achievement[] {
  const out: Achievement[] = [];
  if (row.workouts >= 1) out.push({ id: 'primeiro', label: 'Primeiro check-in', hint: 'Apareceu. É o passo que o sofá mais teme.' });
  if (row.workouts >= 3) out.push({ id: 'tres', label: '3 treinos', hint: 'Já virou padrão, não acidente.' });
  if (row.workouts >= 7) out.push({ id: 'sete', label: '7 treinos', hint: 'Uma semana de treinos somada no desafio.' });
  if (row.workouts >= 14) out.push({ id: 'catorze', label: '14 treinos', hint: 'Constância com nome e sobrenome.' });
  if (row.restDays >= 1) out.push({ id: 'descanso', label: 'Descanso respeitado', hint: 'Pausar planejado também conta.' });
  if (row.percent >= 50 && row.percent < 100) out.push({ id: 'metade', label: 'Metade da meta', hint: 'Passou do meio do caminho.' });
  if (row.percent >= 100) out.push({ id: 'meta', label: 'Meta batida', hint: '100% da própria meta. Sem comparar com ninguém.' });
  return out;
}

/** Sequência de dias com check-in terminando hoje ou ontem (ontem não quebra). */
export function checkinStreak(dates: string[], today: string): number {
  const set = new Set(dates);
  let cursor = set.has(today) ? today : null;
  if (!cursor) {
    const yesterday = new Date(parseDay(today) - DAY_MS).toISOString().slice(0, 10);
    if (!set.has(yesterday)) return 0;
    cursor = yesterday;
  }
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = new Date(parseDay(cursor) - DAY_MS).toISOString().slice(0, 10);
  }
  return streak;
}

export type DigestItem = { id: string; priority: number; text: string };
/** Resumo agrupado: no máximo 3 avisos, os mais úteis primeiro. Anti-spam por desenho. */
export function socialDigest(items: DigestItem[], max = 3): DigestItem[] {
  const seen = new Set<string>();
  return [...items]
    .sort((a, b) => a.priority - b.priority)
    .filter(i => (seen.has(i.id) ? false : (seen.add(i.id), true)))
    .slice(0, Math.max(0, max));
}

/** Normaliza pra detectar post repetido sem punir variação honesta. */
export function normalizeForDuplicate(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function isDuplicatePost(text: string, recentTexts: string[]): boolean {
  const n = normalizeForDuplicate(text);
  if (n.length < 8) return false;
  return recentTexts.some(t => normalizeForDuplicate(t) === n);
}

/** Sinais óbvios de spam em texto livre (link já é avisado à parte). */
export function spamWarnings(text: string): string[] {
  const out: string[] = [];
  const mentions = text.match(/@[\w.]+/g)?.length ?? 0;
  if (mentions >= 5) out.push('marcações demais');
  if (/(.)\1{9,}/.test(text)) out.push('repetição exagerada');
  const words = normalizeForDuplicate(text).split(' ').filter(Boolean);
  if (words.length >= 6) {
    const counts = new Map<string, number>();
    for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1);
    if (Math.max(...counts.values()) / words.length > 0.5) out.push('texto repetido');
  }
  return out;
}
