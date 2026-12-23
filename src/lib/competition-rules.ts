// Competição do Frangômetro (fase 2 do social) — regras puras e testadas.
// Constância vale mais que carga: ranking é % da meta pessoal de cada um,
// iniciante compete de igual com avançado. Sem peso, carga, calorias ou
// localização: check-in é só data + tipo (treino/descanso) + origem.
// Anti-excesso: no máximo 1 check-in contado por dia e os treinos contados
// param no teto da meta do período — treinar 3x no dia não vira vantagem.

export type ChallengeMode = 'constancia' | 'cooperativo' | 'equipes';
export type CheckinKind = 'treino' | 'descanso';
export type CheckinSource = 'app' | 'manual' | 'hevy' | 'strava';

export const CHALLENGE_MODES: ChallengeMode[] = ['constancia', 'cooperativo', 'equipes'];
export const CHALLENGE_MODE_LABELS: Record<ChallengeMode, string> = {
  constancia: 'Constância',
  cooperativo: 'Cooperativo (todo mundo junto)',
  equipes: 'Equipes',
};
export const CHALLENGE_DURATIONS = [7, 21, 30] as const;
export const WEEKLY_GOAL_MIN = 1;
export const WEEKLY_GOAL_MAX = 7;
export const GROUP_NAME_MAX = 60;
export const CHALLENGE_TITLE_MAX = 80;
export const TEAM_NAME_MAX = 30;
export const POINTS = { treino: 10, descanso: 5, metaSemana: 15, foto: 2 } as const;

export type Challenge = {
  id: string; groupId: string; title: string; mode: ChallengeMode;
  startsOn: string; endsOn: string; cooperativeTargetPercent: number;
};
export type Participant = {
  challengeId: string; userId: string; weeklyGoal: number; teamName: string | null;
};
export type Checkin = {
  id: string; challengeId: string; userId: string; localDate: string;
  kind: CheckinKind; source: CheckinSource; invalidated: boolean;
  /** Foto de prova visível (denunciada/oculta não conta bônus). */
  hasPhoto?: boolean;
};

const DAY_MS = 24 * 60 * 60 * 1000;
export const dateKey = (d: Date) => d.toISOString().slice(0, 10);
const parseDay = (s: string) => Date.parse(`${s}T00:00:00Z`);

/** Fim inclusivo a partir do início + duração (7 dias = seg a dom, por ex.). */
export function challengeEnd(startsOn: string, durationDays: number): string {
  return dateKey(new Date(parseDay(startsOn) + (durationDays - 1) * DAY_MS));
}
export function challengeWeeks(c: Pick<Challenge, 'startsOn' | 'endsOn'>): number {
  const days = Math.round((parseDay(c.endsOn) - parseDay(c.startsOn)) / DAY_MS) + 1;
  return Math.max(1, Math.ceil(days / 7));
}
export function challengeStatus(c: Pick<Challenge, 'startsOn' | 'endsOn'>, today: string):
  'aguardando' | 'rolando' | 'encerrado' {
  if (today < c.startsOn) return 'aguardando';
  if (today > c.endsOn) return 'encerrado';
  return 'rolando';
}
/** Meta pessoal do período inteiro: meta semanal × semanas do desafio. */
export function challengeDays(c: Pick<Challenge, 'startsOn' | 'endsOn'>): number {
  return Math.max(1, Math.round((parseDay(c.endsOn) - parseDay(c.startsOn)) / DAY_MS) + 1);
}
/** Meta proporcional aos dias: 30 dias não é 5 semanas (meta 7 = 30, não 35). */
export function expectedWorkouts(weeklyGoal: number, c: Pick<Challenge, 'startsOn' | 'endsOn'>): number {
  return Math.max(1, Math.round((weeklyGoal * challengeDays(c)) / 7));
}
export function validWeeklyGoal(n: number): boolean {
  return Number.isInteger(n) && n >= WEEKLY_GOAL_MIN && n <= WEEKLY_GOAL_MAX;
}
export function cleanTeamName(raw: string | null | undefined): string | null {
  const t = (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, TEAM_NAME_MAX);
  return t || null;
}

export type Standing = {
  userId: string; teamName: string | null; weeklyGoal: number;
  workouts: number; countedWorkouts: number; expected: number;
  percent: number; points: number; restDays: number; lastCheckin: string | null;
  photos: number; photoBonus: number;
};

/** Classificação de um desafio: % da meta pessoal (teto 100), desempate por
 *  pontos e depois por quem fez check-in por último (constância recente). */
export function standings(challenge: Challenge, participants: Participant[], checkins: Checkin[]): Standing[] {
  const weeks = challengeWeeks(challenge);
  const rows = participants
    .filter(p => p.challengeId === challenge.id)
    .map(p => {
      const mine = checkins.filter(k => k.challengeId === challenge.id && k.userId === p.userId
        && !k.invalidated && k.localDate >= challenge.startsOn && k.localDate <= challenge.endsOn);
      // 1 por dia: se houver treino e descanso no mesmo dia, vale o treino.
      const byDay = new Map<string, Checkin>();
      for (const k of mine) {
        const cur = byDay.get(k.localDate);
        if (!cur || (cur.kind === 'descanso' && k.kind === 'treino')) byDay.set(k.localDate, k);
      }
      const days = [...byDay.values()];
      const workouts = days.filter(k => k.kind === 'treino').length;
      const restDays = days.filter(k => k.kind === 'descanso').length;
      const expected = expectedWorkouts(p.weeklyGoal, challenge);
      const countedWorkouts = Math.min(workouts, expected);
      // Bônus de meta da semana: semanas (blocos de 7 dias desde o início)
      // em que a pessoa bateu a própria meta semanal.
      let weekBonuses = 0;
      for (let w = 0; w < weeks; w++) {
        const from = dateKey(new Date(parseDay(challenge.startsOn) + w * 7 * DAY_MS));
        const to = dateKey(new Date(parseDay(challenge.startsOn) + (w * 7 + 6) * DAY_MS));
        const inWeek = days.filter(k => k.kind === 'treino' && k.localDate >= from && k.localDate <= to).length;
        const blockDays = Math.max(1, Math.min(7, challengeDays(challenge) - w * 7));
        if (inWeek >= Math.ceil((p.weeklyGoal * blockDays) / 7)) weekBonuses++;
      }
      // Bônus da foto de prova: +2 por treino contado com foto visível.
      // Treino além da meta não soma (anti-excesso vale pra foto também).
      const countedDays = days.filter(k => k.kind === 'treino')
        .sort((a, b) => a.localDate.localeCompare(b.localDate)).slice(0, expected);
      const photos = countedDays.filter(k => k.hasPhoto).length;
      const photoBonus = photos * POINTS.foto;
      // Descanso conta sem farm: teto = dias de folga da própria meta.
      const restCap = Math.max(0, challengeDays(challenge) - expected);
      const points = Math.min(workouts, expected) * POINTS.treino
        + Math.min(restDays, restCap) * POINTS.descanso
        + weekBonuses * POINTS.metaSemana + photoBonus;
      return {
        userId: p.userId, teamName: p.teamName, weeklyGoal: p.weeklyGoal,
        workouts, countedWorkouts, expected,
        percent: expected ? Math.round((countedWorkouts / expected) * 100) : 0,
        points, restDays, photos, photoBonus,
        lastCheckin: days.length ? days.map(k => k.localDate).sort().at(-1)! : null,
      };
    });
  return rows.sort((a, b) =>
    b.percent - a.percent || b.points - a.points
    || (b.lastCheckin ?? '').localeCompare(a.lastCheckin ?? '')
    || a.userId.localeCompare(b.userId));
}

/** Cooperativo: o grupo soma os % pessoais; todo mundo ganha junto. */
export function cooperativeProgress(rows: Standing[], targetPercent: number) {
  const percent = rows.length
    ? Math.round(rows.reduce((s, r) => s + r.percent, 0) / rows.length) : 0;
  return { percent, targetPercent, reached: rows.length > 0 && percent >= targetPercent };
}

export type TeamStanding = {
  teamName: string; members: number; percent: number; points: number;
};
/** Equipes: média do % pessoal dos membros (time grande não ganha por volume). */
export function teamStandings(rows: Standing[]): TeamStanding[] {
  const byTeam = new Map<string, Standing[]>();
  for (const r of rows) {
    if (!r.teamName) continue;
    // "Frangos", "frangos" e "Frangôs" são a mesma equipe.
    const key = r.teamName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    byTeam.set(key, [...(byTeam.get(key) ?? []), r]);
  }
  return [...byTeam.values()].map(members => ({
    teamName: members[0]?.teamName ?? '',
    members: members.length,
    percent: Math.round(members.reduce((s, r) => s + r.percent, 0) / members.length),
    points: members.reduce((s, r) => s + r.points, 0),
  })).sort((a, b) => b.percent - a.percent || b.points - a.points || a.teamName.localeCompare(b.teamName));
}

/** Comentário no check-in: texto curto, só de quem vê o check-in (grupo ou amigo). */
export const CHECKIN_COMMENT_MAX = 200;
export const CHECKIN_REACTION_KINDS = ['frango', 'respeito', 'sofa-chorou'] as const;
export type CheckinReactionKind = (typeof CHECKIN_REACTION_KINDS)[number];
export function cleanCheckinComment(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, CHECKIN_COMMENT_MAX);
}
export function checkinReactionSummary(
  reactions: { checkinId: string; userId: string; kind: string }[],
  checkinId: string, me: string,
) {
  const counts: Record<string, number> = {};
  let mine: string | null = null;
  for (const r of reactions) {
    if (r.checkinId !== checkinId) continue;
    counts[r.kind] = (counts[r.kind] ?? 0) + 1;
    if (r.userId === me) mine = r.kind;
  }
  return { counts, mine };
}
