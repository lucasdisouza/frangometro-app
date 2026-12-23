// Calendário da Granja: quem fez check-in em cada dia do desafio, com a
// foto de prova quando a pessoa postou uma. Regras puras e testáveis.
//
// Privacidade: isto só organiza o que o servidor já liberou para quem é do
// grupo privado (RLS + perfil pausado/bloqueado fora, foto oculta sem URL).
// Nenhum dado novo entra: sem peso, carga, local ou horário — só o dia,
// o tipo (treino/descanso) e a foto que a própria pessoa escolheu postar.
// "Sem registro" num dia NÃO é falta: a meta é semanal e descanso conta.

export type CalendarPerson = { userId: string; displayName: string; avatarUrl?: string | null };
export type CalendarCheckin = {
  userId: string;
  localDate: string; // AAAA-MM-DD
  kind: string; // 'treino' | 'descanso'
  invalidated: boolean;
  photoUrl: string | null;
};
export type CalendarEntryState = 'treino' | 'descanso' | 'invalidado' | 'sem-registro';
export type CalendarEntry = {
  person: CalendarPerson;
  state: CalendarEntryState;
  photoUrl: string | null;
};
export type CalendarDay = {
  date: string; // AAAA-MM-DD
  dayOfMonth: number;
  when: 'passado' | 'hoje' | 'futuro';
  entries: CalendarEntry[];
  done: number; // treino + descanso válidos
  total: number;
};

const DAY_MS = 86_400_000;
const parseDay = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};
const fmtDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Dias do desafio alinhados à semana (domingo primeiro), com buracos null. */
export function buildGranjaCalendar(input: {
  startsOn: string;
  endsOn: string;
  today: string;
  people: CalendarPerson[];
  checkins: CalendarCheckin[];
}): { weeks: (CalendarDay | null)[][]; days: CalendarDay[] } {
  const start = parseDay(input.startsOn);
  const end = parseDay(input.endsOn);
  const people = [...input.people];
  const known = new Set(people.map(p => p.userId));

  // Um check-in por pessoa/dia; se houver duplicado, o válido vence o
  // invalidado e a foto visível vence a ausência de foto.
  const byKey = new Map<string, CalendarCheckin>();
  for (const k of input.checkins) {
    if (!known.has(k.userId)) continue;
    const when = parseDay(k.localDate);
    if (when < start || when > end) continue;
    const key = `${k.userId}|${k.localDate}`;
    const prev = byKey.get(key);
    if (!prev
      || (prev.invalidated && !k.invalidated)
      || (prev.invalidated === k.invalidated && !prev.photoUrl && k.photoUrl)) {
      byKey.set(key, k);
    }
  }

  const days: CalendarDay[] = [];
  for (let ms = start; ms <= end; ms += DAY_MS) {
    const date = fmtDay(ms);
    const entries = people.map(person => {
      const k = byKey.get(`${person.userId}|${date}`);
      if (!k) return { person, state: 'sem-registro' as const, photoUrl: null };
      if (k.invalidated) return { person, state: 'invalidado' as const, photoUrl: null };
      return {
        person,
        state: (k.kind === 'descanso' ? 'descanso' : 'treino') as CalendarEntryState,
        photoUrl: k.photoUrl,
      };
    });
    days.push({
      date,
      dayOfMonth: Number(date.slice(8, 10)),
      when: date < input.today ? 'passado' : date > input.today ? 'futuro' : 'hoje',
      entries,
      done: entries.filter(e => e.state === 'treino' || e.state === 'descanso').length,
      total: people.length,
    });
  }

  const lead = new Date(start).getUTCDay(); // 0 = domingo
  const cells: (CalendarDay | null)[] = [...Array<null>(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks: (CalendarDay | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return { weeks, days };
}

/** Dia que abre selecionado: hoje, preso dentro do período do desafio. */
export function initialCalendarDay(startsOn: string, endsOn: string, today: string): string {
  if (today < startsOn) return startsOn;
  if (today > endsOn) return endsOn;
  return today;
}
