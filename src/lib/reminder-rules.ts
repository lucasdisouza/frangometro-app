// Regras puras dos lembretes em segundo plano (testadas). Sem rede.
export type ReminderKind = 'agua' | 'refeicoes' | 'treino' | 'peso' | 'relatorio';
export type ReminderType = { on: boolean; time: string; days: number[] };
export type ReminderTypes = Partial<Record<ReminderKind, ReminderType>>;
export const KINDS: ReminderKind[] = ['agua', 'refeicoes', 'treino', 'peso', 'relatorio'];
export const LABELS: Record<ReminderKind, string> = { agua: 'Água', refeicoes: 'Refeições', treino: 'Treino', peso: 'Peso e medidas (semanal)', relatorio: 'Relatório do Rael (domingo)' };
export const DEFAULTS: Record<ReminderKind, ReminderType> = {
  agua: { on: false, time: '10:00', days: [0, 1, 2, 3, 4, 5, 6] },
  refeicoes: { on: false, time: '12:00', days: [0, 1, 2, 3, 4, 5, 6] },
  treino: { on: false, time: '18:00', days: [1, 2, 3, 4, 5] },
  peso: { on: false, time: '08:00', days: [1] },
  relatorio: { on: false, time: '19:00', days: [0] },
};
// Texto curto, sem culpa; peso/corpo neutro porque aparece na tela bloqueada.
export const TEXTS: Record<ReminderKind, { title: string; body: string; path: string }> = {
  agua: { title: 'Frangômetro', body: 'A garrafa mandou lembrança. Um gole conta.', path: '/' },
  refeicoes: { title: 'Frangômetro', body: 'Hora de anotar a refeição. Sem julgamento, só registro.', path: '/comer' },
  treino: { title: 'Frangômetro', body: 'O halter perguntou de você. Vale até treino curto.', path: '/treino' },
  peso: { title: 'Frangômetro', body: 'Lembrete semanal de registro.', path: '/evolucao' },
  relatorio: { title: 'Frangômetro', body: 'O Rael fechou a semana. Quer ver?', path: '/' },
};
export const MAX_PER_DAY = 4;
export const QUIET_START = 22; export const QUIET_END = 7;
export const WINDOW_MIN = 60;

/** Data/hora local no fuso informado. */
export function localParts(now: Date, timeZone = 'America/Bahia') {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false });
  const p = Object.fromEntries(f.formatToParts(now).map(x => [x.type, x.value]));
  const hour = Number(p['hour']) % 24;
  return { date: `${p['year']}-${p['month']}-${p['day']}`, minutes: hour * 60 + Number(p['minute']), hour, weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(String(p['weekday'])) };
}
export function inQuiet(hour: number) { return hour >= QUIET_START || hour < QUIET_END; }

/** Quais lembretes enviar agora. sentToday = tipos já enviados hoje (data local). */
export function dueReminders(o: { now: Date; timeZone?: string; enabled: boolean; types: ReminderTypes; pausedOn?: string | null; sentToday: string[] }): ReminderKind[] {
  if (!o.enabled) return [];
  const l = localParts(o.now, o.timeZone || 'America/Bahia');
  if (inQuiet(l.hour) || o.pausedOn === l.date) return [];
  let room = MAX_PER_DAY - o.sentToday.length; const out: ReminderKind[] = [];
  for (const k of KINDS) {
    const t = o.types[k]; if (!t?.on || room <= 0 || o.sentToday.includes(k) || !t.days.includes(l.weekday)) continue;
    const [h, m] = t.time.split(':').map(Number); const at = (h ?? 0) * 60 + (m ?? 0);
    if (l.minutes >= at && l.minutes < at + WINDOW_MIN) { out.push(k); room--; }
  }
  return out;
}
